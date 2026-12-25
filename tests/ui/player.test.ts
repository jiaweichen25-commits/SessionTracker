/**
 * L'audio caricato, condiviso da tutta l'app (src/ui/player.ts; spec Audio §8): da dove si parte, quando i punti raggiunti tornano
 * nelle schede, cosa succede eliminando e importando un backup, e la playlist rimandata al lettore quando cambia.
 * L'app è montata intera, con un lettore finto.
 */
import { flushPromises } from '@vue/test-utils'
import type { AudioDocument } from '../../src/core/model'
import { effectScope } from 'vue'
import type { SessionDb } from '../../src/db/schema'
import type { PlayerState, Track } from '../../src/platform/audioPlayer'
import { usePlayer } from '../../src/ui/player'
import { usePosition } from '../../src/ui/usePosition'
import { useLayers } from '../../src/ui/layers'
import { putAudioRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { mountApp, settle, stack } from './helpers'

vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
const life = vi.hoisted(() => ({ hidden: [] as Array<() => void>, visible: [] as Array<() => void> }))
vi.mock('../../src/platform/appLifecycle', () => ({
  onAppHidden: (cb: () => void) => (life.hidden.push(cb), () => {}),
  onAppVisible: (cb: () => void) => (life.visible.push(cb), () => {}),
}))

const player = usePlayer()
let app: Awaited<ReturnType<typeof mountApp>>

/** Tre audio nella categoria c1 (nell'elenco: c, b, a) e uno senza categoria. */
async function audios(db: SessionDb): Promise<void> {
  await putAudioRow(db, { id: 'a', name: 'Uno', fileName: 'a.mp3', categoryId: 'c1', createdAt: 1 })
  await putAudioRow(db, { id: 'b', name: 'Due', fileName: 'b.mp3', categoryId: 'c1', createdAt: 2, speed: 1.5 })
  await putAudioRow(db, { id: 'c', name: 'Tre', fileName: 'c.mp3', categoryId: 'c1', createdAt: 3 })
  await putAudioRow(db, { id: 'z', name: 'Vocale', fileName: 'z.mp3', categoryId: null, createdAt: 4 })
}
async function open(fill = audios): Promise<void> {
  app = await mountApp(fill)
  await settle()
}
const card = async (id: string) => (await app.db.documents.get(id)) as AudioDocument
const lastQueue = (name: 'play' | 'setQueue') => fakePlayer.sent(name).at(-1)?.[0] as Track[]

afterEach(() => {
  app.wrapper.unmount()
  useLayers().closeAll()
  fakePlayer.reset()
  life.hidden = []
  life.visible = []
})

test('toccare un audio apre il lettore e lo fa partire, con la sua categoria come playlist', async () => {
  await open()
  const started = player.play(app.repo, 'b')
  // subito, prima che il lettore risponda
  expect(player.id.value).toBe('b')
  expect(stack()).toEqual(['player'])
  await started
  const [queue, id] = fakePlayer.sent('play')[0] as [Track[], string]
  expect(id).toBe('b')
  expect(queue.map(t => t.id)).toEqual(['c', 'b', 'a'])
  expect(queue[1]).toEqual({ id: 'b', fileName: 'b.mp3', title: 'Due', reserved: false, speed: 1.5, positionMs: 0, durationMs: 60_000 })
  expect(player.playlist.value.map(d => d.id)).toEqual(['c', 'b', 'a'])
  expect(player.state.value).toMatchObject({ id: 'b', playing: true })
})

test('toccare quello che già suona apre soltanto il lettore', async () => {
  await open()
  await player.play(app.repo, 'b')
  useLayers().closeAll()
  await player.play(app.repo, 'b')
  expect(fakePlayer.sent('play')).toHaveLength(1)
  expect(stack()).toEqual(['player'])
})

test('regola 1: si parte dalle schede rilette dopo aver riportato i punti', async () => {
  await open()
  fakePlayer.saved = { a: 32_000 }
  await player.play(app.repo, 'a')
  expect(lastQueue('play').find(t => t.id === 'a')!.positionMs).toBe(32_000)
  expect((await card('a')).lastPositionMs).toBe(32_000)
})

test('regola 3: si dimentica solo il valore letto', async () => {
  await open()
  fakePlayer.saved = { a: 1000 }
  const update = app.repo.updateDocument
  app.repo.updateDocument = async (id, patch) => {
    // mentre l'app scrive la scheda, il lettore salva un punto più nuovo
    fakePlayer.saved.a = 6000
    await update(id, patch)
  }
  await player.collect(app.repo)
  expect(fakePlayer.saved).toEqual({ a: 6000 })
  app.repo.updateDocument = update
  await player.collect(app.repo)
  expect((await card('a')).lastPositionMs).toBe(6000)
  expect(fakePlayer.saved).toEqual({})
})

test('regola 4: il punto di una scheda nel Cestino si scrive, quello di una sparita si butta', async () => {
  await open()
  await app.repo.deleteDocument('a')
  fakePlayer.saved = { a: 7000, sparita: 9000 }
  await player.collect(app.repo)
  expect((await card('a')).lastPositionMs).toBe(7000)
  expect(await app.db.documents.get('sparita')).toBeUndefined()
  expect(fakePlayer.saved).toEqual({})
})

test('regola 5: letGo chiude, aspetta il punto e lo scrive prima di tornare', async () => {
  await open()
  await player.play(app.repo, 'a')
  fakePlayer.emit({ positionMs: 12_000 })
  await player.letGo(app.repo, 'a')
  expect(fakePlayer.sent('close')).toHaveLength(1)
  expect((await card('a')).lastPositionMs).toBe(12_000)
  expect(player.id.value).toBeNull()
})

test('letGo di un altro audio non ferma quello che suona', async () => {
  await open()
  await player.play(app.repo, 'a')
  fakePlayer.saved.b = 4000
  await player.letGo(app.repo, 'b')
  expect(player.id.value).toBe('a')
  expect(fakePlayer.sent('close')).toEqual([])
  expect((await card('b')).lastPositionMs).toBe(4000)
})

test('regola 6: dopo suspend gli eventi non scrivono; dopo la ripresa sì', async () => {
  await open()
  await player.play(app.repo, 'a')
  fakePlayer.emit({ positionMs: 5000 })
  const resume = await player.suspend(app.repo)
  expect(player.id.value).toBeNull()
  expect((await card('a')).lastPositionMs).toBe(5000)
  expect(fakePlayer.saved).toEqual({})

  fakePlayer.saved = { a: 9000 }
  fakePlayer.emit()
  life.hidden.forEach(cb => cb())
  await player.play(app.repo, 'b')
  await settle()
  expect((await card('a')).lastPositionMs).toBe(5000)
  expect(fakePlayer.sent('play')).toHaveLength(1)

  resume()
  await vi.waitFor(async () => expect((await card('a')).lastPositionMs).toBe(9000))
})

test('regola 7: uno stato con seq più vecchio si ignora', async () => {
  await open()
  await player.play(app.repo, 'b')
  const { seq } = player.state.value as PlayerState
  fakePlayer.emit({ seq: seq + 5, positionMs: 8000 })
  fakePlayer.emit({ seq: seq + 1, id: 'a', playing: false, positionMs: 1 })
  expect(player.id.value).toBe('b')
  expect(player.state.value).toMatchObject({ playing: true, positionMs: 8000 })
})

test('regola 8: passato da solo ad altri due, al ritorno riporta i punti di tutti', async () => {
  await open()
  await player.play(app.repo, 'c')
  // la pagina era ferma: arriva solo l'ultimo stato
  fakePlayer.saved = { c: 0, b: 0, a: 21_000 }
  fakePlayer.emit({ id: 'a', positionMs: 21_000 })
  expect(player.id.value).toBe('a')
  expect(player.doc.value?.name).toBe('Uno')
  await vi.waitFor(async () => expect((await card('a')).lastPositionMs).toBe(21_000))
  expect(fakePlayer.saved).toEqual({})
})

test('i punti tornano nelle schede a ogni pausa, uscendo dall\'app e rientrando', async () => {
  await open()
  await player.play(app.repo, 'a')
  fakePlayer.emit({ positionMs: 3000 })
  player.toggle()
  await vi.waitFor(async () => expect((await card('a')).lastPositionMs).toBe(3000))
  player.toggle()
  expect(fakePlayer.sent('resume')).toHaveLength(1)
  fakePlayer.saved.a = 4000
  life.hidden.forEach(cb => cb())
  await vi.waitFor(async () => expect((await card('a')).lastPositionMs).toBe(4000))
  fakePlayer.saved.a = 5000
  life.visible.forEach(cb => cb())
  await vi.waitFor(async () => expect((await card('a')).lastPositionMs).toBe(5000))
})

test('all\'avvio i punti rimasti nel lettore tornano nelle schede', async () => {
  fakePlayer.saved = { b: 15_000 }
  await open()
  await vi.waitFor(async () => expect((await card('b')).lastPositionMs).toBe(15_000))
})

test('regola 9: con slow la velocità della scheda non cambia', async () => {
  await open()
  await player.play(app.repo, 'b')
  player.replaySlow()
  player.toggle()
  await settle()
  expect(player.state.value).toMatchObject({ slow: true, speed: 1.5 })
  expect((await card('b')).speed).toBe(1.5)
})

test('setSpeed cambia solo il lettore, keepSpeed anche la scheda', async () => {
  await open()
  await player.play(app.repo, 'a')
  player.setSpeed(1.25)
  await settle()
  expect(player.state.value!.speed).toBe(1.25)
  expect((await card('a')).speed).toBe(1)
  await player.keepSpeed(app.repo, 1.3)
  expect(player.state.value!.speed).toBe(1.3)
  expect((await card('a')).speed).toBe(1.3)
})

test('due righe toccate in fretta: suona solo la seconda', async () => {
  await open()
  await Promise.all([player.play(app.repo, 'a'), player.play(app.repo, 'z')])
  expect(fakePlayer.sent('play').map(c => c[1])).toEqual(['z'])
  expect(player.id.value).toBe('z')
  expect(player.doc.value?.name).toBe('Vocale')
})

test('mentre se ne carica un altro, gli stati di quello di prima non lo rimettono', async () => {
  await open()
  await player.play(app.repo, 'a')
  const started = player.play(app.repo, 'z')
  fakePlayer.emit({ playing: false })
  expect(player.id.value).toBe('z')
  expect(player.state.value).toBeNull()
  await started
  expect(player.state.value).toMatchObject({ id: 'z', playing: true })
})

test('riaperta l\'app mentre suona, id e scheda ci sono subito', async () => {
  fakePlayer.emit({ id: 'b', playing: true, positionMs: 10_000, durationMs: 60_000, speed: 1.5 })
  await open()
  expect(player.id.value).toBe('b')
  expect(player.doc.value?.name).toBe('Due')
  expect(player.playlist.value.map(d => d.id)).toEqual(['c', 'b', 'a'])
  expect(stack()).toEqual([])
})

test('rinominare, cambiare categoria, eliminare, annullare o importare rimanda la coda', async () => {
  await open()
  await player.play(app.repo, 'b')
  await settle()
  expect(fakePlayer.sent('setQueue')).toEqual([])
  const ids = () => lastQueue('setQueue')?.map(t => t.id)

  await app.repo.updateDocument('b', { name: 'Due bis' })
  await vi.waitFor(() => expect(lastQueue('setQueue')?.[1].title).toBe('Due bis'))
  await app.repo.updateDocument('c', { categoryId: null })
  await vi.waitFor(() => expect(ids()).toEqual(['b', 'a']))
  const undo = await app.repo.deleteDocument('a')
  await vi.waitFor(() => expect(ids()).toEqual(['b']))
  await undo()
  await vi.waitFor(() => expect(ids()).toEqual(['b', 'a']))
  await putAudioRow(app.db, { id: 'n', name: 'Nuovo', fileName: 'n.mp3', categoryId: 'c1', createdAt: 9 })
  await vi.waitFor(() => expect(ids()).toEqual(['n', 'b', 'a']))
})

test('un punto riportato nella scheda non rimanda la coda', async () => {
  await open()
  await player.play(app.repo, 'b')
  fakePlayer.emit({ positionMs: 9000 })
  player.toggle()
  await vi.waitFor(async () => expect((await card('b')).lastPositionMs).toBe(9000))
  await settle()
  expect(fakePlayer.sent('setQueue')).toEqual([])
})

test('failed chiude il lettore e dice che l\'audio non si può riprodurre', async () => {
  await open()
  await player.play(app.repo, 'a')
  fakePlayer.emit({ id: null, playing: false, failed: true })
  await flushPromises()
  expect(player.id.value).toBeNull()
  expect(stack()).toEqual([])
  expect(app.wrapper.get('.snackbar').text()).toContain('Questo audio non si può riprodurre.')
})

test('se il lettore non risponde si torna a niente, senza restare a metà', async () => {
  await open()
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const play = fakePlayer.play
  fakePlayer.play = async () => {
    throw new Error('servizio non partito')
  }
  await player.play(app.repo, 'a')
  fakePlayer.play = play
  expect(player.id.value).toBeNull()
  expect(stack()).toEqual([])
  expect(app.wrapper.get('.snackbar').text()).toContain('Questo audio non si può riprodurre.')
  expect(error).toHaveBeenCalled()
  error.mockRestore()
})

test('chiuso, il punto resta nella scheda e non c\'è più niente di caricato', async () => {
  await open()
  await player.play(app.repo, 'a')
  fakePlayer.emit({ positionMs: 2500 })
  await player.close()
  expect(player.id.value).toBeNull()
  expect(player.playlist.value).toEqual([])
  await vi.waitFor(async () => expect((await card('a')).lastPositionMs).toBe(2500))
})

test('il punto scorre mentre suona, sta fermo in pausa, e prima della risposta è quello della scheda', async () => {
  await open(async db => {
    await putAudioRow(db, { id: 'a', lastPositionMs: 20_000 })
  })
  const scope = effectScope()
  const position = scope.run(() => usePosition())!
  expect(position.value).toBe(0)
  const started = player.play(app.repo, 'a')
  await flushPromises()
  expect(position.value).toBe(20_000)
  await started
  fakePlayer.emit({ positionMs: 21_000, at: Date.now() - 1000 })
  await flushPromises()
  expect(position.value).toBeGreaterThanOrEqual(22_000)
  const before = position.value
  await vi.waitFor(() => expect(position.value).toBeGreaterThan(before))
  fakePlayer.emit({ playing: false, positionMs: 23_000 })
  await settle(300)
  expect(position.value).toBe(23_000)
  scope.stop()
})

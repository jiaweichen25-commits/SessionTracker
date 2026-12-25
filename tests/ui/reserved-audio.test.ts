/**
 * Un audio riservato (spec Riservata nei media): fuori dall'app non se ne legge il nome, la sua playlist è fatta di soli riservati, il lettore
 * protegge lo schermo, e se non suona si chiude dopo più di un minuto fuori dall'app o riaprendola; se suona non si interrompe mai.
 * L'app è montata intera; impronta, uscita dall'app e lettore sono finti.
 */
import { enableAutoUnmount } from '@vue/test-utils'
import type { AudioDocument } from '../../src/core/model'
import type { SessionDb } from '../../src/db/schema'
import type { Track } from '../../src/platform/audioPlayer'
import { useLayers } from '../../src/ui/layers'
import { usePlayer } from '../../src/ui/player'
import { putAudioRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { mountApp, screen, settle, stack } from './helpers'

vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(async () => true), unlock: vi.fn(async () => true), setSecureScreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => lock)
const life = vi.hoisted(() => ({ hidden: [] as Array<() => void>, visible: [] as Array<() => void> }))
vi.mock('../../src/platform/appLifecycle', () => ({
  onAppHidden: (cb: () => void) => {
    life.hidden.push(cb)
    return () => (life.hidden = life.hidden.filter(f => f !== cb))
  },
  onAppVisible: (cb: () => void) => {
    life.visible.push(cb)
    return () => (life.visible = life.visible.filter(f => f !== cb))
  },
}))
/** Esce dall'app per `ms` millisecondi, durante i quali può succedere `meanwhile`, e ci torna. */
function away(ms: number, meanwhile: () => void = () => {}): void {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
  life.hidden.forEach(f => f())
  meanwhile()
  now.mockReturnValue(1000 + ms)
  life.visible.forEach(f => f())
  now.mockRestore()
}

const player = usePlayer()
enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  fakePlayer.reset()
  vi.clearAllMocks()
})

/** Nella categoria c1, dal più recente: «Diario 2» e «Diario 1» riservati, «Lezione 2» e «Lezione 1» normali. */
async function audios(db: SessionDb): Promise<void> {
  await putAudioRow(db, { id: 'n1', name: 'Lezione 1', fileName: 'n1.mp3', categoryId: 'c1', createdAt: 1 })
  await putAudioRow(db, { id: 'n2', name: 'Lezione 2', fileName: 'n2.mp3', categoryId: 'c1', createdAt: 2 })
  await putAudioRow(db, { id: 'r1', name: 'Diario 1', fileName: 'r1.mp3', categoryId: 'c1', createdAt: 3, reserved: true })
  await putAudioRow(db, { id: 'r2', name: 'Diario 2', fileName: 'r2.mp3', categoryId: 'c1', createdAt: 4, reserved: true })
}
async function open() {
  const app = await mountApp(audios)
  await settle()
  return app
}
const tracks = (name: 'play' | 'setQueue') => (fakePlayer.sent(name).at(-1)?.[0] as Track[] | undefined)?.map(t => [t.id, t.title, t.reserved])

test('fuori dall\'app il titolo è «Audio riservato», dentro il nome vero', async () => {
  const { wrapper, repo } = await open()
  await player.play(repo, 'r1')
  expect(tracks('play')).toEqual([['r2', 'Audio riservato', true], ['r1', 'Audio riservato', true]])
  await settle(20)
  expect(screen(wrapper, 'Lettore audio').text()).toContain('Diario 1')
  useLayers().closeAll()
  await vi.waitFor(() => expect(wrapper.get('.mini-title').text()).toBe('Diario 1'))
})

test('un audio normale porta il suo nome, e nella playlist solo i normali', async () => {
  const { repo } = await open()
  await player.play(repo, 'n1')
  expect(tracks('play')).toEqual([['n2', 'Lezione 2', false], ['n1', 'Lezione 1', false]])
})

test('accendere «Riservata» mentre suona: playlist e titolo cambiano, l\'audio non si interrompe', async () => {
  const { repo } = await open()
  await player.play(repo, 'n1')
  await repo.updateDocument('n1', { reserved: true })
  await vi.waitFor(() =>
    expect(tracks('setQueue')).toEqual([['r2', 'Audio riservato', true], ['r1', 'Audio riservato', true], ['n1', 'Audio riservato', true]]),
  )
  expect(fakePlayer.calls.map(c => c[0])).toEqual(['play', 'setQueue'])
  expect(player.playing.value).toBe(true)
})

test('se suona non si interrompe, nemmeno dopo ore', async () => {
  const { repo } = await open()
  await player.play(repo, 'r1')
  away(3 * 3_600_000)
  await settle(50)
  expect(player.id.value).toBe('r1')
  expect(fakePlayer.sent('close')).toEqual([])
})

test.each([
  ['in pausa', { playing: false, positionMs: 20_000 }, 20_000],
  ['finito', { playing: false, positionMs: 60_000, ended: true }, 0],
])('%s: dopo più di un minuto si chiude, con il punto nella scheda', async (_, state, saved) => {
  const { repo, db } = await open()
  await player.play(repo, 'r1')
  fakePlayer.emit(state)
  away(60_001)
  await vi.waitFor(() => expect(player.id.value).toBeNull())
  expect(stack()).toEqual([])
  await vi.waitFor(async () => expect(((await db.documents.get('r1')) as AudioDocument).lastPositionMs).toBe(saved))
  expect(fakePlayer.saved).toEqual({})
})

test('zittito un attimo da un\'altra app (un avviso, il navigatore): non si chiude, e quando torna a suonare resta', async () => {
  const { repo } = await open()
  await player.play(repo, 'r1')
  fakePlayer.emit({ playing: false, interrupted: true })
  away(90_000)
  await settle(50)
  expect(fakePlayer.sent('close')).toEqual([])
  fakePlayer.emit({ playing: true, interrupted: false })
  // una pausa fatta poi dentro l'app non lo chiude
  fakePlayer.emit({ playing: false })
  await settle(50)
  expect(player.id.value).toBe('r1')
})

test('zittito un attimo e poi rimasto fermo: allora si chiude', async () => {
  const { repo } = await open()
  await player.play(repo, 'r1')
  fakePlayer.emit({ playing: false, interrupted: true })
  away(90_000)
  await settle(50)
  expect(player.id.value).toBe('r1')
  fakePlayer.emit({ playing: false, interrupted: false })
  await vi.waitFor(() => expect(player.id.value).toBeNull())
})

test('in pausa: entro il minuto resta', async () => {
  const { repo } = await open()
  await player.play(repo, 'r1')
  fakePlayer.emit({ playing: false })
  away(60_000)
  await settle(50)
  expect(player.id.value).toBe('r1')
})

test('un audio normale in pausa resta sempre', async () => {
  const { repo } = await open()
  await player.play(repo, 'n1')
  fakePlayer.emit({ playing: false })
  away(3_600_000)
  await settle(50)
  expect(player.id.value).toBe('n1')
})

test.each([
  ['ripreso dalla schermata di blocco: resta', false, true, 'r1'],
  ['messo in pausa dalla schermata di blocco: si chiude', true, false, null],
])('conta lo stato del lettore, non quello che l\'app ricorda — %s', async (_, before, after, left) => {
  const { repo } = await open()
  await player.play(repo, 'r1')
  fakePlayer.emit({ playing: before })
  // con la pagina ferma l'evento non arriva: il lettore cambia, l'app non lo sa
  const real = fakePlayer.state
  vi.spyOn(fakePlayer, 'state').mockImplementation(async () => ({ ...(await real()), playing: after }))
  away(90_000)
  await settle(80)
  expect(player.id.value).toBe(left)
  vi.mocked(fakePlayer.state).mockRestore()
})

test.each([
  ['in pausa si chiude', 'r1', false, null],
  ['che suona resta', 'r1', true, 'r1'],
  ['normale in pausa resta', 'n1', false, 'n1'],
])('app riaperta: un audio %s', async (_, id, playing, left) => {
  fakePlayer.emit({ id, playing, durationMs: 60_000 })
  await open()
  await vi.waitFor(() => expect(player.id.value).toBe(left))
  await settle(50)
  expect(player.id.value).toBe(left)
})

test('il lettore di un audio riservato protegge lo schermo, la barretta no', async () => {
  const { wrapper, repo } = await open()
  await player.play(repo, 'r1')
  await vi.waitFor(() => expect(lock.setSecureScreen.mock.calls).toEqual([[true]]))
  useLayers().closeAll()
  await vi.waitFor(() => expect(wrapper.find('.mini-title').exists()).toBe(true))
  expect(lock.setSecureScreen.mock.calls).toEqual([[true], [false]])
})

test('il lettore di un audio normale non protegge lo schermo', async () => {
  const { repo } = await open()
  await player.play(repo, 'n1')
  await settle(50)
  expect(lock.setSecureScreen).not.toHaveBeenCalled()
})

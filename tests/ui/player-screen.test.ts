/**
 * Il lettore di un audio (src/ui/screens/PlayerScreen.vue; spec Audio §7.4, 7.5 e 7.10): quello che si legge, i tasti, la barra che si
 * trascina, la velocità che resta, un audio senza durata, e Indietro che non ferma niente. Il lettore vero è finto.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import type { AudioDocument } from '../../src/core/model'
import { useLayers } from '../../src/ui/layers'
import { usePlayer } from '../../src/ui/player'
import { useSnackbar } from '../../src/ui/snackbar'
import { putAudioRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { mountApp, openFromMenu, pressBack, screen, settle, stack } from './helpers'

vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['a.mp3', 'b.mp3', 'c.mp3']),
  deleteDocuments: vi.fn(async () => {}),
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
})

const MIN = 60_000
const lettore = (w: VueWrapper) => screen(w, 'Lettore audio')
const key = (w: VueWrapper, label: string) => lettore(w).get<HTMLButtonElement>(`button[aria-label="${label}"]`)
const bar = (w: VueWrapper) => lettore(w).get<HTMLInputElement>('input[aria-label="Punto dell\'audio"]')
const now = (w: VueWrapper) => lettore(w).get('.now').text()

/** Tre audio di Inglese (nell'elenco: Tre, Due, Uno), aperti dalla schermata «Audio»; suona `id`, dal punto `at`. */
async function listening(id = 'b', { at = 320_000, durationMs = 1_128_000 as number | null } = {}) {
  const { wrapper, db, repo } = await mountApp()
  const english = await repo.addCategory({ name: 'Inglese', kind: 'audio', colorIndex: 2, shape: 'square' })
  const common = { categoryId: english.id, durationMs }
  await putAudioRow(db, { ...common, id: 'a', name: 'Uno', fileName: 'a.mp3', createdAt: 1 })
  await putAudioRow(db, { ...common, id: 'b', name: 'Due', fileName: 'b.mp3', createdAt: 2 })
  await putAudioRow(db, { ...common, id: 'c', name: 'Tre', fileName: 'c.mp3', createdAt: 3 })
  await openFromMenu(wrapper, 'Audio')
  await settle(50)
  await usePlayer().play(repo, id)
  fakePlayer.emit({ playing: false, positionMs: at })
  await vi.waitFor(() => expect(lettore(wrapper).text()).toContain('Inglese'))
  return { wrapper, db, repo }
}

test('nome, categoria, «2 di 3», tempo e durata', async () => {
  const { wrapper } = await listening()
  expect(lettore(wrapper).get('h1').text()).toBe('Due')
  expect(lettore(wrapper).get('.cat').text()).toContain('Inglese')
  expect(lettore(wrapper).get('.cat').text()).toContain('2 di 3')
  expect(now(wrapper)).toBe('5:20')
  expect(lettore(wrapper).get('.end').text()).toBe('18:48')
})

test('un audio senza categoria non dice «1 di 1», e i tasti ai lati sono spenti', async () => {
  const { wrapper, db, repo } = await mountApp()
  await putAudioRow(db, { id: 'z', name: 'Vocale', fileName: 'a.mp3' })
  await settle(50)
  await usePlayer().play(repo, 'z')
  await nextTick()
  expect(lettore(wrapper).get('h1').text()).toBe('Vocale')
  expect(lettore(wrapper).text()).not.toContain('1 di 1')
  expect(key(wrapper, 'Audio precedente').element.disabled).toBe(true)
  expect(key(wrapper, 'Prossimo audio').element.disabled).toBe(true)
})

test('play e pausa; finito dice «Ricomincia»', async () => {
  const { wrapper } = await listening()
  await key(wrapper, 'Riproduci').trigger('click')
  expect(fakePlayer.sent('resume')).toHaveLength(1)
  await nextTick()
  await key(wrapper, 'Pausa').trigger('click')
  expect(fakePlayer.sent('pause')).toHaveLength(1)
  fakePlayer.emit({ playing: false, ended: true, positionMs: 1_128_000 })
  await nextTick()
  expect(now(wrapper)).toBe('18:48')
  await key(wrapper, 'Ricomincia').trigger('click')
  expect(fakePlayer.sent('resume')).toHaveLength(2)
})

test('trascinando la barra il tempo segue il dito, e si salta solo al rilascio', async () => {
  const { wrapper } = await listening()
  for (const v of ['400000', '600000']) {
    bar(wrapper).element.value = v
    await bar(wrapper).trigger('input')
  }
  expect(now(wrapper)).toBe('10:00')
  expect(fakePlayer.sent('seek')).toEqual([])
  await bar(wrapper).trigger('change')
  expect(fakePlayer.sent('seek')).toEqual([[600_000]])
  await nextTick()
  expect(now(wrapper)).toBe('10:00')
  // da qui in poi il tempo segue di nuovo l'audio
  fakePlayer.emit({ positionMs: 11 * MIN })
  await nextTick()
  expect(now(wrapper)).toBe('11:00')
})

test('se mentre si trascina parte un altro audio, la barra torna a seguire quello', async () => {
  const { wrapper } = await listening()
  bar(wrapper).element.value = '600000'
  await bar(wrapper).trigger('input')
  fakePlayer.emit({ id: 'a', positionMs: 3000 })
  await nextTick()
  expect(lettore(wrapper).get('h1').text()).toBe('Uno')
  expect(now(wrapper)).toBe('0:03')
})

test('precedente e prossimo, spenti sul primo e sull\'ultimo', async () => {
  const { wrapper } = await listening('b')
  await key(wrapper, 'Prossimo audio').trigger('click')
  await nextTick()
  expect(lettore(wrapper).get('h1').text()).toBe('Uno')
  expect(key(wrapper, 'Prossimo audio').element.disabled).toBe(true)
  await key(wrapper, 'Audio precedente').trigger('click')
  await nextTick()
  await key(wrapper, 'Audio precedente').trigger('click')
  await nextTick()
  expect(lettore(wrapper).get('h1').text()).toBe('Tre')
  expect(key(wrapper, 'Audio precedente').element.disabled).toBe(true)
  expect(key(wrapper, 'Prossimo audio').element.disabled).toBe(false)
  expect(fakePlayer.sent('skip')).toEqual([[1], [-1], [-1]])
})

test('riascolta piano si accende mentre va piano, e la velocità scritta non cambia', async () => {
  const { wrapper } = await listening()
  const slow = key(wrapper, 'Riascolta piano')
  expect(slow.attributes('aria-pressed')).toBe('false')
  await slow.trigger('click')
  await nextTick()
  expect(fakePlayer.sent('replaySlow')).toHaveLength(1)
  expect(slow.attributes('aria-pressed')).toBe('true')
  expect(key(wrapper, 'Velocità 1×').text()).toBe('1×')
  fakePlayer.emit({ slow: false })
  await nextTick()
  expect(slow.attributes('aria-pressed')).toBe('false')
})

test('la velocità resta nella scheda dell\'audio', async () => {
  const { wrapper, db } = await listening()
  await key(wrapper, 'Velocità 1×').trigger('click')
  await vi.waitFor(async () => expect(((await db.documents.get('b')) as AudioDocument).speed).toBe(1.5))
  expect(fakePlayer.sent('setSpeed').at(-1)).toEqual([1.5])
  expect(key(wrapper, 'Velocità 1,5×').text()).toBe('1,5×')
})

test('senza durata la barra è spenta e i tasti funzionano', async () => {
  const { wrapper } = await listening('b', { durationMs: null, at: 65_000 })
  expect(bar(wrapper).element.disabled).toBe(true)
  expect(now(wrapper)).toBe('1:05')
  expect(lettore(wrapper).get('.end').text()).toBe('')
  expect(lettore(wrapper).html()).not.toContain('NaN')
  expect(bar(wrapper).attributes('aria-valuetext')).toBe('1 minuto e 5 secondi')
  await key(wrapper, 'Riproduci').trigger('click')
  await key(wrapper, 'Riascolta piano').trigger('click')
  await key(wrapper, 'Prossimo audio').trigger('click')
  expect(fakePlayer.calls.map(c => c[0]).slice(-3)).toEqual(['resume', 'replaySlow', 'skip'])
})

test('la barra dice il punto a parole', async () => {
  const { wrapper } = await listening()
  expect(bar(wrapper).attributes('aria-valuetext')).toBe('5 minuti e 20 secondi di 18 minuti e 48 secondi')
})

test('Indietro torna alla schermata di prima e non ferma l\'audio', async () => {
  const { wrapper } = await listening()
  await key(wrapper, 'Riproduci').trigger('click')
  expect(stack()).toEqual(['audio', 'player'])
  await key(wrapper, 'Indietro').trigger('click')
  expect(stack()).toEqual(['audio'])
  usePlayer().toggle()
  await nextTick()
  fakePlayer.emit({ playing: true })
  useLayers().open('player')
  pressBack()
  expect(stack()).toEqual(['audio'])
  expect(usePlayer().state.value?.playing).toBe(true)
  expect(fakePlayer.sent('close')).toEqual([])
})

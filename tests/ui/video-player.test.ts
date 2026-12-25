/**
 * Il lettore di un video (src/ui/screens/VideoPlayerScreen.vue, spec Video §7.4, §7.6 e §7.7): quello che si legge, i comandi, il tocco sul
 * video, Indietro, un video senza durata o che non si apre, la barretta dell'audio e il video riservato. Il <video> è finto (fakeVideo.ts).
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import type { VideoDocument } from '../../src/core/model'
import { useLayers } from '../../src/ui/layers'
import { usePlayer } from '../../src/ui/player'
import { useSnackbar } from '../../src/ui/snackbar'
import { putAudioRow, putVideoRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { fakeVideo, installVideo } from './fakeVideo'
import { mountApp, openFromMenu, pressBack, screen, settle, stack } from './helpers'

const phone = vi.hoisted(() => ({ hidden: [] as (() => void)[], visible: [] as (() => void)[] }))
const listen = vi.hoisted(() => (list: (() => void)[]) => (cb: () => void) => {
  list.push(cb)
  return () => void list.splice(list.indexOf(cb), 1)
})
vi.mock('../../src/platform/appLifecycle', () => ({ onAppHidden: listen(phone.hidden), onAppVisible: listen(phone.visible) }))
vi.mock('../../src/platform/videos', async () => ({
  ...(await vi.importActual<object>('../../src/platform/videos')),
  videoSource: vi.fn(async (fileName: string) => ({ url: `/file/${fileName}`, release: () => {} })),
}))
vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
vi.mock('../../src/platform/documentFiles', () => ({ listDocumentFiles: vi.fn(async () => ['v.mp4', 'a.mp3']), deleteDocuments: vi.fn(async () => {}) }))
const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(async () => true), unlock: vi.fn(async () => true), setSecureScreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => lock)

installVideo()
enableAutoUnmount(afterEach)
afterEach(() => {
  vi.useRealTimers()
  useLayers().closeAll()
  useSnackbar().hide()
  fakeVideo.reset()
  fakePlayer.reset()
  vi.restoreAllMocks()
})

const reader = (w: VueWrapper) => screen(w, 'Lettore video')
const key = (w: VueWrapper, label: string) => reader(w).get<HTMLButtonElement>(`button[aria-label="${label}"]`)
const bar = (w: VueWrapper) => reader(w).get<HTMLInputElement>('input[aria-label="Punto del video"]')
const video = (w: VueWrapper) => reader(w).get('video').element as HTMLVideoElement
const now = (w: VueWrapper) => reader(w).get('.now').text()

/** Un video di Networking, «Lezione», aperto dall'elenco; `over` ne cambia la scheda. */
async function watching(over: Partial<VideoDocument> = {}, opens = true) {
  const { wrapper, db, repo } = await mountApp()
  const net = await repo.addCategory({ name: 'Networking', kind: 'video', colorIndex: 2, shape: 'square' })
  await putVideoRow(db, { id: 'v', categoryId: net.id, ...over })
  await openFromMenu(wrapper, 'Video')
  await vi.waitFor(() => expect(screen(wrapper, 'Video').findAll('.row')).toHaveLength(1))
  await screen(wrapper, 'Video').get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['video', 'watch']))
  if (opens) await vi.waitFor(() => key(wrapper, 'Pausa'))
  return { wrapper, db, repo }
}

test('nome, categoria, barra, tempi e comandi, e il video va', async () => {
  const { wrapper } = await watching({ lastPositionMs: 12_000 })
  expect(reader(wrapper).get('h1').text()).toBe('Lezione')
  await vi.waitFor(() => expect(reader(wrapper).get('.cat').text()).toContain('Networking'))
  expect([now(wrapper), reader(wrapper).get('.end').text(), bar(wrapper).element.max, bar(wrapper).element.value]).toEqual(['0:12', '1:00', '60000', '12000'])
  expect(video(wrapper).paused).toBe(false)
  await key(wrapper, 'Avanti di 30 secondi').trigger('click')
  expect(now(wrapper)).toBe('0:42')
  await key(wrapper, 'Indietro di 10 secondi').trigger('click')
  expect(now(wrapper)).toBe('0:32')
  await key(wrapper, 'Riascolta piano').trigger('click')
  expect([now(wrapper), key(wrapper, 'Riascolta piano').attributes('aria-pressed')]).toEqual(['0:30', 'true'])
  await key(wrapper, 'Pausa').trigger('click')
  await vi.waitFor(() => key(wrapper, 'Riproduci'))
  expect(key(wrapper, 'Schermo intero').get('.ms').text()).toBe('fullscreen')
})

test('la barra: trascinando si vede il punto, e lasciandola il video riparte da lì', async () => {
  const { wrapper } = await watching()
  bar(wrapper).element.value = '40000'
  await bar(wrapper).trigger('input')
  expect([now(wrapper), video(wrapper).currentTime, video(wrapper).paused]).toEqual(['0:40', 40, true])
  // il pulsante non cambia mentre si trascina
  key(wrapper, 'Pausa')
  await bar(wrapper).trigger('change')
  expect([video(wrapper).currentTime, video(wrapper).paused]).toEqual([40, false])
})

test('un tocco sul video lo ferma e lo fa ripartire; alla fine «Ricomincia»', async () => {
  const { wrapper } = await watching()
  await reader(wrapper).get('video').trigger('click')
  await vi.waitFor(() => key(wrapper, 'Riproduci'))
  await reader(wrapper).get('video').trigger('click')
  await vi.waitFor(() => key(wrapper, 'Pausa'))
  fakeVideo.tick(video(wrapper), 60)
  await vi.waitFor(() => key(wrapper, 'Ricomincia'))
})

test('Indietro chiude e tiene il punto', async () => {
  const { wrapper, db } = await watching()
  const el = video(wrapper)
  fakeVideo.tick(el, 21)
  pressBack()
  await vi.waitFor(() => expect(stack()).toEqual(['video']))
  await vi.waitFor(async () => expect(await db.documents.get('v')).toMatchObject({ lastPositionMs: 21_000 }))
  expect(el.paused).toBe(true)
})

test('la velocità scelta resta alla scheda', async () => {
  const { wrapper, db } = await watching()
  await key(wrapper, 'Velocità 1×').trigger('click')
  expect(video(wrapper).playbackRate).toBe(1.5)
  await vi.waitFor(async () => expect(await db.documents.get('v')).toMatchObject({ speed: 1.5 }))
})

test('senza durata la barra è spenta', async () => {
  fakeVideo.next = { duration: Infinity }
  const { wrapper } = await watching({ durationMs: null })
  expect([bar(wrapper).element.disabled, reader(wrapper).get('.end').text()]).toEqual([true, ''])
  expect(key(wrapper, 'Avanti di 30 secondi').element.disabled).toBe(false)
})

test('un video che non si apre lo dice, e i comandi sono spenti', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  fakeVideo.next = { broken: true }
  const { wrapper } = await watching({}, false)
  await vi.waitFor(() => expect(reader(wrapper).get('[role="alert"]').text()).toBe('Questo video non si può riprodurre.'))
  const off = ['Riproduci', 'Indietro di 10 secondi', 'Avanti di 30 secondi', 'Riascolta piano', 'Schermo intero'].map(l => key(wrapper, l).element.disabled)
  expect(off).toEqual([true, true, true, true, true])
  expect(bar(wrapper).element.disabled).toBe(true)
  expect(key(wrapper, 'Indietro').element.disabled).toBe(false)
})

test('la barretta dell\'audio non c\'è nel lettore, e torna uscendo', async () => {
  const { wrapper, db, repo } = await mountApp()
  await putAudioRow(db, { id: 'a', fileName: 'a.mp3' })
  await putVideoRow(db, { id: 'v' })
  await openFromMenu(wrapper, 'Video')
  await vi.waitFor(() => expect(screen(wrapper, 'Video').findAll('.row')).toHaveLength(1))
  await usePlayer().play(repo, 'a')
  pressBack()
  await vi.waitFor(() => expect(wrapper.find('.mini').exists()).toBe(true))
  await screen(wrapper, 'Video').get('.row-main').trigger('click')
  await vi.waitFor(() => key(wrapper, 'Pausa'))
  expect(wrapper.find('.mini').exists()).toBe(false)
  expect(fakePlayer.sent('pause')).toHaveLength(1)
  pressBack()
  await vi.waitFor(() => expect(wrapper.find('.mini').exists()).toBe(true))
  expect(usePlayer().playing.value).toBe(false)
})

test('riservato: schermo protetto, e dopo più di un minuto si torna all\'elenco', async () => {
  const { wrapper } = await watching({ reserved: true })
  expect(lock.setSecureScreen).toHaveBeenLastCalledWith(true)
  const leave = (ms: number) => {
    const at = Date.now()
    const clock = vi.spyOn(Date, 'now').mockReturnValue(at)
    phone.hidden.slice().forEach(f => f())
    clock.mockReturnValue(at + ms)
    phone.visible.slice().forEach(f => f())
    clock.mockRestore()
  }
  await key(wrapper, 'Schermo intero').trigger('click')
  leave(59_000)
  await nextTick()
  expect(stack()).toEqual(['video', 'watch', 'watchFull'])
  leave(61_000)
  await nextTick()
  expect(stack()).toEqual(['video'])
  await vi.waitFor(() => expect(lock.setSecureScreen).toHaveBeenLastCalledWith(false))
  await settle(20)
})

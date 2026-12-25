/**
 * Lo schermo intero dei video (spec Video §7.4 e §7.5): chi si gira e chi no, l'orientamento che torna giusto in ogni modo di uscire, il video
 * che non si interrompe, i comandi che spariscono e tornano, il 2× tenendo premuto. Il <video> è finto (fakeVideo.ts), l'orologio quando serve.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import type { VideoDocument } from '../../src/core/model'
import { enterFullscreen, exitFullscreen } from '../../src/platform/fullscreen'
import { setOrientation } from '../../src/platform/orientation'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putVideoRow } from '../db/helpers'
import { fakeVideo, installVideo } from './fakeVideo'
import { mountApp, openFromMenu, pressBack, screen, stack } from './helpers'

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
vi.mock('../../src/platform/orientation', () => ({ setOrientation: vi.fn() }))
vi.mock('../../src/platform/fullscreen', () => ({ enterFullscreen: vi.fn(async () => {}), exitFullscreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/documentFiles', () => ({ listDocumentFiles: vi.fn(async () => ['v.mp4']), deleteDocuments: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => ({ lockAvailable: vi.fn(async () => true), unlock: vi.fn(async () => true), setSecureScreen: vi.fn(async () => {}) }))

installVideo()
enableAutoUnmount(afterEach)
afterEach(() => {
  vi.useRealTimers()
  useLayers().closeAll()
  useSnackbar().hide()
  fakeVideo.reset()
  vi.clearAllMocks()
})

const reader = (w: VueWrapper) => screen(w, 'Lettore video')
const key = (w: VueWrapper, label: string) => reader(w).get<HTMLButtonElement>(`button[aria-label="${label}"]`)
const box = (w: VueWrapper) => reader(w).get('.vbox')
const over = (w: VueWrapper) => reader(w).get('.over')
const idle = (w: VueWrapper) => over(w).classes().includes('idle')
const video = (w: VueWrapper) => reader(w).get('video').element as HTMLVideoElement
const turned = () => vi.mocked(setOrientation).mock.lastCall?.[0]
/** Il tempo finto va avanti, e la pagina si ridisegna. */
async function pass(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms)
  await nextTick()
}

/** Un video aperto dall'elenco, a schermo intero se `full`; da qui in poi timeout e intervalli sono finti. */
async function watching(doc: Partial<VideoDocument> = {}, full = true) {
  const { wrapper, db } = await mountApp()
  await putVideoRow(db, { id: 'v', ...doc })
  await openFromMenu(wrapper, 'Video')
  await vi.waitFor(() => expect(screen(wrapper, 'Video').findAll('.row')).toHaveLength(1))
  await screen(wrapper, 'Video').get('.row-main').trigger('click')
  await vi.waitFor(() => key(wrapper, 'Pausa'))
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  if (full) await key(wrapper, 'Schermo intero').trigger('click')
  return { wrapper, db }
}

test('largo: si gira; verticale e quadrato: resta dritto', async () => {
  for (const [width, height, to] of [[1920, 1080, 'landscape'], [1080, 1920, 'portrait'], [800, 800, 'portrait']] as const) {
    fakeVideo.next = { width, height }
    const { wrapper } = await watching({}, false)
    expect(turned()).toBe('portrait')
    expect(enterFullscreen).not.toHaveBeenCalled()
    await key(wrapper, 'Schermo intero').trigger('click')
    expect([stack().at(-1), turned()]).toEqual(['watchFull', to])
    expect(enterFullscreen).toHaveBeenCalledTimes(1)
    wrapper.unmount()
    vi.useRealTimers()
    useLayers().closeAll()
    vi.clearAllMocks()
  }
})

test('per ogni modo di uscire l\'orientamento torna giusto', async () => {
  const { wrapper } = await watching({ reserved: true })
  await key(wrapper, 'Esci dallo schermo intero').trigger('click')
  expect([stack(), turned()]).toEqual([['video', 'watch'], 'portrait'])
  expect(exitFullscreen).toHaveBeenCalledTimes(1)
  await key(wrapper, 'Schermo intero').trigger('click')
  pressBack()
  await nextTick()
  expect([stack(), turned()]).toEqual([['video', 'watch'], 'portrait'])
  // la regola del minuto chiude tutto
  await key(wrapper, 'Schermo intero').trigger('click')
  const at = Date.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(at)
  phone.hidden.slice().forEach(f => f())
  clock.mockReturnValue(at + 61_000)
  phone.visible.slice().forEach(f => f())
  clock.mockRestore()
  await nextTick()
  expect([stack(), turned()]).toEqual([['video'], 'free'])
  expect(exitFullscreen).toHaveBeenCalledTimes(3)
})

test('un errore a schermo intero riporta al lettore, dritto', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { wrapper } = await watching()
  fakeVideo.fail(video(wrapper))
  await nextTick()
  await nextTick()
  expect([stack(), turned()]).toEqual([['video', 'watch'], 'portrait'])
  expect(reader(wrapper).get('[role="alert"]').text()).toBe('Questo video non si può riprodurre.')
})

test('passando a schermo intero e tornando il video non si interrompe', async () => {
  const { wrapper } = await watching({}, false)
  const el = video(wrapper)
  const pause = vi.spyOn(el, 'pause')
  await key(wrapper, 'Schermo intero').trigger('click')
  expect(over(wrapper).text()).toContain('Lezione')
  expect(key(wrapper, 'Esci dallo schermo intero').get('.ms').text()).toBe('fullscreen_exit')
  await key(wrapper, 'Esci dallo schermo intero').trigger('click')
  expect(video(wrapper)).toBe(el)
  expect(pause).not.toHaveBeenCalled()
  expect(fakeVideo.opened).toHaveLength(1)
})

test('i comandi spariscono dopo 2,5 secondi e un tocco li riporta', async () => {
  const { wrapper } = await watching()
  await pass(2400)
  expect(idle(wrapper)).toBe(false)
  await pass(200)
  expect(idle(wrapper)).toBe(true)
  expect(over(wrapper).attributes('inert')).toBeDefined()
  await box(wrapper).trigger('click')
  expect([idle(wrapper), video(wrapper).paused]).toEqual([false, false])
  await box(wrapper).trigger('click')
  expect([idle(wrapper), video(wrapper).paused]).toEqual([true, false])
  // un comando usato rimanda l'attesa
  await box(wrapper).trigger('click')
  await pass(2000)
  await key(wrapper, 'Avanti di 30 secondi').trigger('pointerdown')
  await key(wrapper, 'Avanti di 30 secondi').trigger('click')
  await pass(2000)
  expect(idle(wrapper)).toBe(false)
})

test('in pausa, alla fine e trascinando i comandi restano', async () => {
  const { wrapper } = await watching()
  await key(wrapper, 'Pausa').trigger('click')
  await pass(5000)
  expect(idle(wrapper)).toBe(false)
  // un tocco in pausa non li toglie, e non fa ripartire
  await box(wrapper).trigger('click')
  await pass(5000)
  expect([idle(wrapper), video(wrapper).paused]).toEqual([false, true])
  await key(wrapper, 'Riproduci').trigger('click')
  const bar = reader(wrapper).get<HTMLInputElement>('input[aria-label="Punto del video"]')
  bar.element.value = '30000'
  await bar.trigger('input')
  await pass(5000)
  expect(idle(wrapper)).toBe(false)
  await bar.trigger('change')
  await pass(2600)
  expect(idle(wrapper)).toBe(true)
  fakeVideo.tick(video(wrapper), 60)
  await pass(5000)
  expect(idle(wrapper)).toBe(false)
  key(wrapper, 'Ricomincia')
})

test('tenendo premuto: 2×, i comandi si tolgono, e alzando il dito il video non si ferma', async () => {
  for (const full of [true, false]) {
    const { wrapper } = await watching({ speed: 1.5 }, full)
    const el = video(wrapper)
    await box(wrapper).trigger('pointerdown', { button: 0, clientX: 10, clientY: 10 })
    await pass(440)
    expect(el.playbackRate).toBe(1.5)
    await pass(20)
    expect([el.playbackRate, box(wrapper).classes().includes('boost')]).toEqual([2, true])
    expect(reader(wrapper).get('.fast').text()).toContain('2×')
    await box(wrapper).trigger('pointerup')
    await box(wrapper).trigger('click')
    expect([el.playbackRate, el.paused, box(wrapper).classes().includes('boost')]).toEqual([1.5, false, false])
    if (full) expect(idle(wrapper)).toBe(false)
    // il tocco dopo conta di nuovo
    await box(wrapper).trigger('pointerdown', { button: 0, clientX: 10, clientY: 10 })
    await box(wrapper).trigger('pointerup')
    await box(wrapper).trigger('click')
    expect(full ? idle(wrapper) : el.paused).toBe(true)
    wrapper.unmount()
    vi.useRealTimers()
    useLayers().closeAll()
  }
})

test('se il dito viene interrotto la velocità torna quella di prima', async () => {
  const { wrapper } = await watching()
  await box(wrapper).trigger('pointerdown', { button: 0, clientX: 10, clientY: 10 })
  await pass(500)
  expect(video(wrapper).playbackRate).toBe(2)
  await box(wrapper).trigger('pointercancel')
  expect(video(wrapper).playbackRate).toBe(1)
})

test('muovendo il dito prima dei 450 ms non è una pressione lunga', async () => {
  const { wrapper } = await watching()
  await box(wrapper).trigger('pointerdown', { button: 0, clientX: 10, clientY: 10 })
  await box(wrapper).trigger('pointermove', { clientX: 30, clientY: 10 })
  await pass(600)
  expect(video(wrapper).playbackRate).toBe(1)
})

test('tenere premuto un comando non fa partire il 2×', async () => {
  const { wrapper } = await watching()
  await key(wrapper, 'Avanti di 30 secondi').trigger('pointerdown', { button: 0, clientX: 10, clientY: 10 })
  await pass(600)
  expect(video(wrapper).playbackRate).toBe(1)
})

test('tornando da un\'altra app si è ancora a schermo intero, girati e fermi', async () => {
  const { wrapper } = await watching()
  phone.hidden.slice().forEach(f => f())
  phone.visible.slice().forEach(f => f())
  await pass(3000)
  expect([stack().at(-1), turned(), video(wrapper).paused, idle(wrapper)]).toEqual(['watchFull', 'landscape', true, false])
})

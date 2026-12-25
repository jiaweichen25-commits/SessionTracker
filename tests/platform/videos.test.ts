/**
 * I video tra l'app e il telefono (src/platform/videos.ts): la scelta e la copia passano dal plugin Java con i nomi giusti e si possono
 * annullare, un file si controlla con un <video> (finto: tests/ui/fakeVideo.ts), e nel browser si fa tutto con i File.
 * Che un formato si veda davvero lo sa solo la WebView: si prova sull'emulatore e sul telefono.
 */
import { VideoRefusedError } from '../../src/core/video'
import { copyToPrivate, pickFiles, readDocument } from '../../src/platform/documentFiles'
import { checkVideo, freeSpace, ImportStopped, onHeadphoneButton, onHeadphonesOut, pickVideos, VideoUncheckedError, videoSource } from '../../src/platform/videos'
import { fakeVideo, installVideo } from '../ui/fakeVideo'

const env = vi.hoisted(() => ({
  native: true,
  plugin: {} as Record<string, ReturnType<typeof vi.fn>>,
  listeners: {} as Record<string, ((e?: unknown) => void)[]>,
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native },
  registerPlugin: () => env.plugin,
}))
vi.mock('../../src/platform/documentFiles', () => ({
  pickFiles: vi.fn(async () => []),
  copyToPrivate: vi.fn(),
  readDocument: vi.fn(async () => Uint8Array.of(1)),
  documentSource: vi.fn(),
}))

const emit = (event: string, data?: unknown) => (env.listeners[event] ?? []).forEach(cb => cb(data))
const drawImage = vi.fn()
let hidden = false

installVideo()
beforeEach(() => {
  fakeVideo.reset()
  env.native = true
  env.listeners = {}
  hidden = false
  for (const name of ['cancelCopy', 'releasePicked', 'watching']) env.plugin[name] = vi.fn(async () => {})
  env.plugin.pick = vi.fn(async () => ({ files: [{ token: 't1', name: 'Lezione.mp4', size: 9 }, { token: 't2', name: 'b.mkv' }] }))
  env.plugin.copy = vi.fn(async () => ({ size: 9 }))
  env.plugin.freeSpace = vi.fn(async () => ({ bytes: 5e9 }))
  env.plugin.addListener = vi.fn(async (event: string, cb: () => void) => {
    ;(env.listeners[event] ??= []).push(cb)
    return { remove: async () => void (env.listeners[event] = env.listeners[event].filter(x => x !== cb)) }
  })
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:prova')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  // un disegno fatto prima che il fotogramma ci sia resta trasparente
  let alpha = 0
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect() {},
    drawImage(...a: [HTMLVideoElement]) {
      drawImage(...a)
      alpha = fakeVideo.painted(a[0]) ? 255 : 0
    },
    getImageData: () => ({ data: [0, 0, 0, alpha] }),
  } as never)
  HTMLCanvasElement.prototype.toDataURL = function () {
    return `data:image/webp;${this.width}x${this.height}`
  }
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

const live = () => new AbortController().signal

test('scelti dal telefono: nome, grandezza e indirizzo, e la copia risponde con i byte', async () => {
  const [a, b] = await pickVideos()
  expect(a).toMatchObject({ name: 'Lezione.mp4', size: 9, url: '/_video_/picked/t1' })
  expect(b).toMatchObject({ name: 'b.mkv', size: null })
  const seen: number[] = []
  env.plugin.copy.mockImplementationOnce(async () => {
    emit('progress', { fileName: 'altro.mp4', fraction: 0.9 })
    emit('progress', { fileName: 'x.mp4', fraction: 0.4 })
    return { size: 9 }
  })
  expect(await a.copyTo('x.mp4', f => seen.push(f), live())).toBe(9)
  // la grandezza serve all'avanzamento, se l'originale non la sa dire da sé
  expect(env.plugin.copy).toHaveBeenCalledWith({ token: 't1', fileName: 'x.mp4', size: 9 })
  expect(seen).toEqual([0.4])
  await vi.waitFor(() => expect(env.listeners.progress).toEqual([]))
  a.release()
  expect(env.plugin.releasePicked).toHaveBeenCalledWith({ token: 't1' })
})

test('se un originale è un file del telefono lo dice il plugin; se non risponde si crede di sì', async () => {
  const [a] = await pickVideos()
  env.plugin.isLocal = vi.fn(async () => ({ local: false }))
  expect(await a.isLocal()).toBe(false)
  expect(env.plugin.isLocal).toHaveBeenCalledWith({ token: 't1' })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  env.plugin.isLocal.mockRejectedValueOnce(new Error('no'))
  expect(await a.isLocal()).toBe(true)
})

test('annullando la copia si ferma il plugin e arriva ImportStopped cancelled', async () => {
  const [a] = await pickVideos()
  const stop = new AbortController()
  env.plugin.copy.mockImplementationOnce(() => new Promise((_, reject) => {
    env.plugin.cancelCopy.mockImplementationOnce(async () => reject(Object.assign(new Error(), { code: 'CANCELLED' })))
  }))
  const copy = a.copyTo('x.mp4', () => {}, stop.signal)
  await vi.waitFor(() => expect(env.plugin.copy).toHaveBeenCalled())
  stop.abort()
  await expect(copy).rejects.toMatchObject({ name: 'ImportStopped', reason: 'cancelled' })
  // già annullato: la copia non parte nemmeno
  env.plugin.copy.mockClear()
  await expect(a.copyTo('x.mp4', () => {}, stop.signal)).rejects.toBeInstanceOf(ImportStopped)
  expect(env.plugin.copy).not.toHaveBeenCalled()
})

test('spazio finito a metà copia: ImportStopped space; un altro errore passa com\'è', async () => {
  const [a] = await pickVideos()
  env.plugin.copy.mockRejectedValueOnce(Object.assign(new Error(), { code: 'NO_SPACE' }))
  await expect(a.copyTo('x.mp4', () => {}, live())).rejects.toMatchObject({ reason: 'space' })
  env.plugin.copy.mockRejectedValueOnce(new Error('disco rotto'))
  await expect(a.copyTo('x.mp4', () => {}, live())).rejects.toThrow('disco rotto')
})

test('lo spazio libero lo dice il telefono; nel browser non si sa', async () => {
  expect(await freeSpace()).toBe(5e9)
  env.native = false
  expect(await freeSpace()).toBeNull()
})

test('un video che si apre dà durata e anteprima', async () => {
  expect(await checkVideo('/v', { seekHalf: false, waitMs: 5000 })).toEqual({ thumb: 'data:image/webp;160x160', durationMs: 60_000 })
  expect(fakeVideo.sought).toEqual([1])
  // il quadrato al centro di 1920×1080
  expect(drawImage.mock.calls[0].slice(1)).toEqual([420, 0, 1080, 1080, 0, 0, 160, 160])
  // il file non resta aperto
  expect(fakeVideo.last!.src).toBe('')
})

test('un fotogramma che non arriva mai: niente anteprima, invece di un quadrato vuoto', async () => {
  vi.useFakeTimers()
  fakeVideo.next = { paints: false }
  const check = checkVideo('/v', { seekHalf: false, waitMs: 5000 })
  await vi.advanceTimersByTimeAsync(1000)
  expect(await check).toEqual({ thumb: null, durationMs: 60_000 })
})

test('se il fotogramma non si disegna il video va bene lo stesso, senza anteprima', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  drawImage.mockImplementationOnce(() => {
    throw new Error('canvas')
  })
  expect(await checkVideo('/v', { seekHalf: false, waitMs: 5000 })).toEqual({ thumb: null, durationMs: 60_000 })
})

test('senza immagine, o con un errore, è rifiutato', async () => {
  fakeVideo.next = { width: 0, height: 0 }
  await expect(checkVideo('/v', { seekHalf: false, waitMs: 5000 })).rejects.toBeInstanceOf(VideoRefusedError)
  fakeVideo.next = { broken: true }
  await expect(checkVideo('/v', { seekHalf: false, waitMs: 5000 })).rejects.toBeInstanceOf(VideoRefusedError)
  expect(fakeVideo.last!.src).toBe('')
})

test('la copia deve sapersi spostare a metà', async () => {
  await checkVideo('/v', { seekHalf: true, waitMs: 15_000 })
  expect(fakeVideo.sought).toEqual([30, 1])
  vi.useFakeTimers()
  fakeVideo.next = { seeks: false }
  const check = checkVideo('/v', { seekHalf: true, waitMs: 15_000 })
  const outcome = expect(check).rejects.toBeInstanceOf(VideoUncheckedError)
  await vi.advanceTimersByTimeAsync(15_000)
  await outcome
})

test('con l\'app non in vista il tempo non scorre', async () => {
  vi.useFakeTimers()
  hidden = true
  fakeVideo.next = { silent: true }
  let outcome: unknown = null
  checkVideo('/v', { seekHalf: true, waitMs: 15_000 }).catch(err => (outcome = err))
  await vi.advanceTimersByTimeAsync(20_000)
  expect(outcome).toBeNull()
  hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(14_900)
  expect(outcome).toBeNull()
  await vi.advanceTimersByTimeAsync(100)
  expect(outcome).toBeInstanceOf(VideoUncheckedError)
})

test('annullato mentre controlla: ImportStopped cancelled', async () => {
  fakeVideo.next = { silent: true }
  const stop = new AbortController()
  const check = checkVideo('/v', { seekHalf: true, waitMs: 15_000, signal: stop.signal })
  stop.abort()
  await expect(check).rejects.toMatchObject({ reason: 'cancelled' })
  await expect(checkVideo('/v', { seekHalf: true, waitMs: 15_000, signal: stop.signal })).rejects.toMatchObject({ reason: 'cancelled' })
})

test('una durata infinita vuol dire che non si sa', async () => {
  fakeVideo.next = { duration: Infinity }
  expect((await checkVideo('/v', { seekHalf: true, waitMs: 5000 })).durationMs).toBeNull()
  // a metà di un video senza durata non ci si può spostare
  expect(fakeVideo.sought).toEqual([])
})

test('un video importato si legge dal telefono, o dai byte nel browser', async () => {
  const onPhone = await videoSource('id 1.mp4')
  expect(onPhone.url).toBe('/_video_/file/id%201.mp4')
  env.native = false
  const inBrowser = await videoSource('v.mp4')
  expect(readDocument).toHaveBeenCalledWith('v.mp4')
  expect(inBrowser.url).toBe('blob:prova')
  inBrowser.release()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prova')
})

test('nel browser si sceglie, si copia a pezzi e si annulla', async () => {
  env.native = false
  const file = new File(['abcd'], 'Lezione.mp4')
  vi.mocked(pickFiles).mockResolvedValueOnce([file])
  const [v] = await pickVideos()
  expect(pickFiles).toHaveBeenCalledWith('video/*', true)
  expect(v).toMatchObject({ name: 'Lezione.mp4', size: 4, url: 'blob:prova' })
  const stop = new AbortController()
  vi.mocked(copyToPrivate).mockImplementation(async (_file, _name, onProgress) => {
    onProgress(1, 4)
    onProgress(4, 4)
  })
  const seen: number[] = []
  expect(await v.copyTo('x.mp4', f => seen.push(f), stop.signal)).toBe(4)
  expect(copyToPrivate).toHaveBeenCalledWith(file, 'x.mp4', expect.any(Function))
  expect(seen).toEqual([0.25, 1])
  await expect(v.copyTo('x.mp4', () => stop.abort(), stop.signal)).rejects.toMatchObject({ reason: 'cancelled' })
  v.release()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prova')
})

test('le cuffie: il telefono avvisa solo finché qualcuno ascolta', async () => {
  const out = vi.fn()
  const button = vi.fn()
  const offOut = onHeadphonesOut(out)
  const offButton = onHeadphoneButton(button)
  expect(env.plugin.watching.mock.calls).toEqual([[{ on: true }]])
  emit('headphonesOut')
  emit('headphoneButton')
  expect([out.mock.calls.length, button.mock.calls.length]).toEqual([1, 1])
  offOut()
  expect(env.plugin.watching).toHaveBeenCalledTimes(1)
  offButton()
  expect(env.plugin.watching).toHaveBeenLastCalledWith({ on: false })
  await vi.waitFor(() => expect(env.listeners.headphoneButton).toEqual([]))
  // nel browser non c'è niente da ascoltare
  env.native = false
  onHeadphonesOut(out)()
  expect(env.plugin.watching).toHaveBeenCalledTimes(2)
})

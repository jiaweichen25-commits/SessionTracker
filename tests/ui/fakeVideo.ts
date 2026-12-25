/**
 * Un <video> finto per i test: happy-dom ha l'elemento ma non apre niente. `installVideo()` gli dà misure, durata, punto, velocità ed eventi come
 * nella WebView, senza immagini; ogni test decide com'è fatto il file (`fakeVideo.next`) e fa scorrere il tempo con `tick`.
 * Lo usano i test di platform/videos.ts, dell'import e del lettore.
 */

/** Com'è il file che si apre: quello che un vero <video> scoprirebbe da sé. */
export interface FakeMedia {
  width: number
  height: number
  /** In secondi; Infinity se il file non la dice. */
  duration: number
  /** Vero se il file non si apre: arriva l'evento `error`. */
  broken: boolean
  /** Vero se non arriva mai nessuna risposta. */
  silent: boolean
  /** Falso se il fotogramma non arriva mai allo schermo. */
  paints: boolean
  /** Falso se gli spostamenti restano senza risposta, finché non si chiama `land`. */
  seeks: boolean
}

interface State extends FakeMedia {
  src: string
  time: number
  rate: number
  paused: boolean
  ended: boolean
  seeking: boolean
  ready: number
  failed: boolean
  /** Vero quando il fotogramma del punto in cui si è si può disegnare: come nella WebView, un attimo dopo `seeked`. */
  painted: boolean
  onFrame: (() => void)[]
}

const WHOLE: FakeMedia = { width: 1920, height: 1080, duration: 60, broken: false, silent: false, paints: true, seeks: true }
let states = new WeakMap<HTMLMediaElement, State>()

const state = (el: HTMLMediaElement): State => {
  let s = states.get(el)
  if (!s) states.set(el, (s = { ...WHOLE, src: '', time: 0, rate: 1, paused: true, ended: false, seeking: false, ready: 0, failed: false, painted: false, onFrame: [] }))
  return s
}
/** Gli eventi veri arrivano un attimo dopo, mai durante il comando. */
const later = (el: HTMLMediaElement, ...events: string[]) => queueMicrotask(() => events.forEach(e => el.dispatchEvent(new Event(e))))

/** Il fotogramma arriva allo schermo, dopo gli eventi. */
function paint(el: HTMLMediaElement): void {
  const s = state(el)
  setTimeout(() => {
    if (!s.paints || s.seeking) return
    s.painted = true
    s.onFrame.splice(0).forEach(cb => cb())
  })
}

/** Apre un indirizzo: come il vero, ricomincia da zero e rimette la velocità normale. */
function open(el: HTMLMediaElement, src: string): void {
  const s = state(el)
  Object.assign(s, { ...WHOLE, ...(fakeVideo.files[src] ?? fakeVideo.next), src, time: 0, rate: 1, paused: true, ended: false, seeking: false, ready: 0, failed: false, painted: false, onFrame: [] })
  if (!src) return
  fakeVideo.opened.push(src)
  fakeVideo.last = el as HTMLVideoElement
  if (!s.silent) queueMicrotask(() => s.src === src && fakeVideo.load(el))
}

export const fakeVideo = {
  /** Il file di ogni prossimo indirizzo, e quello di un indirizzo preciso, che vince. */
  next: {} as Partial<FakeMedia>,
  files: {} as Record<string, Partial<FakeMedia>>,
  /** Gli indirizzi aperti e i punti chiesti (in secondi), in ordine. */
  opened: [] as string[],
  sought: [] as number[],
  /** L'ultimo <video> che ha aperto qualcosa. */
  last: null as HTMLVideoElement | null,

  reset(): void {
    Object.assign(fakeVideo, { next: {}, files: {}, opened: [], sought: [], last: null })
    states = new WeakMap()
  },
  /** Fa arrivare la risposta del file: aperto, oppure l'errore. */
  load(el: HTMLMediaElement): void {
    const s = state(el)
    if (s.broken) return fakeVideo.fail(el)
    s.ready = 1
    el.dispatchEvent(new Event('durationchange'))
    el.dispatchEvent(new Event('loadedmetadata'))
    s.ready = 4
    el.dispatchEvent(new Event('loadeddata'))
    el.dispatchEvent(new Event('canplay'))
    paint(el)
  },
  /** Vero se adesso un disegno del video avrebbe un'immagine. */
  painted: (el: HTMLMediaElement): boolean => state(el).painted,
  fail(el: HTMLMediaElement): void {
    state(el).failed = true
    el.dispatchEvent(new Event('error'))
  },
  /** Finisce lo spostamento in corso. */
  land(el: HTMLMediaElement): void {
    const s = state(el)
    if (!s.seeking) return
    s.seeking = false
    s.ended = s.time >= s.duration
    el.dispatchEvent(new Event('timeupdate'))
    el.dispatchEvent(new Event('seeked'))
    paint(el)
    if (s.ended && !s.paused) fakeVideo.finish(el)
  },
  /** Il video va avanti di `seconds` del suo tempo; in fondo si ferma. */
  tick(el: HTMLMediaElement, seconds: number): void {
    const s = state(el)
    if (s.paused) return
    s.time = Math.min(s.duration, s.time + seconds)
    el.dispatchEvent(new Event('timeupdate'))
    if (s.time >= s.duration) fakeVideo.finish(el)
  },
  /** Arrivato in fondo mentre andava: si ferma. */
  finish(el: HTMLMediaElement): void {
    Object.assign(state(el), { ended: true, paused: true })
    el.dispatchEvent(new Event('pause'))
    el.dispatchEvent(new Event('ended'))
  },
}

/** Mette il <video> finto al posto di quello di happy-dom, per tutto il file di test. */
export function installVideo(): void {
  const get = <T>(read: (s: State) => T) => ({ configurable: true, get(this: HTMLMediaElement) { return read(state(this)) } })
  Object.defineProperties(HTMLMediaElement.prototype, {
    src: { ...get(s => s.src), set(this: HTMLMediaElement, v: string) { open(this, v) } },
    videoWidth: get(s => (s.ready > 0 ? s.width : 0)),
    videoHeight: get(s => (s.ready > 0 ? s.height : 0)),
    duration: get(s => (s.ready > 0 ? s.duration : NaN)),
    paused: get(s => s.paused),
    ended: get(s => s.ended),
    seeking: get(s => s.seeking),
    readyState: get(s => s.ready),
    error: get(s => (s.failed ? { code: 4, message: 'finto' } : null)),
    currentTime: {
      ...get(s => s.time),
      set(this: HTMLMediaElement, v: number) {
        const s = state(this)
        s.time = Math.max(0, Number.isFinite(s.duration) ? Math.min(v, s.duration) : v)
        s.seeking = true
        s.painted = false
        s.ended = false
        fakeVideo.sought.push(s.time)
        if (s.seeks) queueMicrotask(() => fakeVideo.land(this))
      },
    },
    playbackRate: {
      ...get(s => s.rate),
      set(this: HTMLMediaElement, v: number) {
        state(this).rate = v
        later(this, 'ratechange')
      },
    },
    play: {
      configurable: true,
      async value(this: HTMLMediaElement) {
        const s = state(this)
        if (s.failed) throw new DOMException('non si apre', 'NotSupportedError')
        if (!s.paused) return
        if (s.ended) Object.assign(s, { time: 0, ended: false })
        s.paused = false
        later(this, 'play', 'playing')
      },
    },
    pause: {
      configurable: true,
      value(this: HTMLMediaElement) {
        const s = state(this)
        if (s.paused) return
        s.paused = true
        later(this, 'pause')
      },
    },
    requestVideoFrameCallback: {
      configurable: true,
      value(this: HTMLMediaElement, cb: () => void) {
        return state(this).onFrame.push(cb)
      },
    },
    load: { configurable: true, value(this: HTMLMediaElement) { if (!this.hasAttribute('src')) open(this, '') } },
  })
}

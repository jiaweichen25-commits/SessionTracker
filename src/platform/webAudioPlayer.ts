/**
 * Il lettore degli audio per il browser del PC (npm run dev) e per i test: un <audio> con le stesse regole del servizio Android
 * (android/.../AudioService.java), così ciò che si prova qui è ciò che succede sul telefono. I punti salvati stanno in localStorage.
 * Lo crea audioPlayer.ts, che spiega i comandi.
 */
import { AudioRefusedError, SLOW, startReplay } from '../core/audio'
import type { AudioPlayer, PlayerState, Track } from './audioPlayer'
import { documentSource } from './documentFiles'

/** Ogni quanto si salva il punto mentre suona. */
const SAVE_MS = 5000
/** Dove stanno i punti salvati. */
const STORE = 'audio-positions'

/** La durata di un <audio> pronto, in millisecondi; null se non la dice (Infinity). */
const durationOf = (el: HTMLAudioElement): number | null => (Number.isFinite(el.duration) ? Math.round(el.duration * 1000) : null)

/** L'indirizzo di un file per <audio>: quello del disco, o uno fatto con i suoi byte. */
async function sourceOf(fileName: string): Promise<string> {
  const source = await documentSource(fileName)
  return source.url ?? URL.createObjectURL(new Blob([(await source.data()) as BlobPart]))
}

/** Ferma un <audio> e gli toglie il file, così non tiene occupata la memoria. */
function dispose(el: HTMLAudioElement): void {
  const url = el.src
  el.pause()
  el.removeAttribute('src')
  el.load()
  if (url.startsWith('blob:')) URL.revokeObjectURL(url)
}

export class WebAudioPlayer implements AudioPlayer {
  private queue: Track[] = []
  /** L'audio caricato; null se non ce n'è. */
  private track: Track | null = null
  /** Quello che suona; null finché il file non arriva. Ogni audio ha il suo: gli eventi in ritardo di quello prima non contano. */
  private el: HTMLAudioElement | null = null
  /** Vero quando il file si è aperto: prima il suo punto non si salva. */
  private ready = false
  private playing = false
  private ended = false
  /** Il punto in cui la velocità torna normale; null se non si va piano. */
  private slowUntil: number | null = null
  private durationMs: number | null = null
  /** Il punto da cui partire, finché il file non è pronto. */
  private startMs = 0
  /** In che verso si sta passando a un altro audio; null se è stato chiesto proprio questo, o se si è già aperto. */
  private moving: 1 | -1 | null = null
  private seq = 0
  private timer: ReturnType<typeof setInterval> | undefined
  private readonly listeners = new Set<(s: PlayerState) => void>()

  async play(queue: Track[], id: string): Promise<void> {
    this.save()
    const track = queue.find(t => t.id === id)
    if (!track) return
    this.queue = queue.map(t => ({ ...t }))
    await this.load(this.queue.find(t => t.id === id)!, null)
  }

  async setQueue(queue: Track[]): Promise<void> {
    if (!this.track || !queue.some(t => t.id === this.track!.id)) return
    const old = new Map(this.queue.map(t => [t.id, t]))
    this.queue = queue.map(t => {
      const known = old.get(t.id)
      return { ...t, positionMs: known?.positionMs ?? t.positionMs, speed: t.id === this.track!.id ? this.track!.speed : t.speed }
    })
    this.track = this.queue.find(t => t.id === this.track!.id)!
  }

  async pause(): Promise<void> {
    if (!this.track) return
    this.playing = false
    this.el?.pause()
    this.save()
    this.emit()
  }

  async resume(): Promise<void> {
    if (!this.track) return
    if (this.ended) this.moveTo(0)
    this.start()
    this.emit()
  }

  async seek(positionMs: number): Promise<void> {
    if (!this.track) return
    this.normalSpeed()
    this.moveTo(positionMs)
    this.save()
    this.emit()
  }

  async skip(step: 1 | -1): Promise<void> {
    if (!this.track) return
    const next = this.queue[this.queue.indexOf(this.track) + step]
    if (!next) return
    this.save()
    await this.load(next, step)
  }

  async replaySlow(): Promise<void> {
    if (!this.track) return
    const { positionMs, slowUntil } = startReplay(this.position(), this.slowUntil)
    this.slowUntil = slowUntil
    this.moveTo(positionMs)
    this.applySpeed()
    this.start()
    this.save()
    this.emit()
  }

  async setSpeed(speed: number): Promise<void> {
    if (!this.track) return
    this.track.speed = speed
    this.normalSpeed()
    this.emit()
  }

  async close(): Promise<void> {
    if (!this.track) return
    this.save()
    this.stop(false)
  }

  async state(): Promise<PlayerState> {
    return this.snapshot()
  }

  async savedPositions(): Promise<Record<string, number>> {
    this.save()
    return this.stored()
  }

  async forget(positions: Record<string, number>): Promise<void> {
    const kept = Object.entries(this.stored()).filter(([id, ms]) => positions[id] !== ms)
    localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(kept)))
  }

  async duration(fileName: string): Promise<number | null> {
    const el = new Audio()
    try {
      const opened = new Promise<number | null>((resolve, reject) => {
        el.addEventListener('loadedmetadata', () => resolve(durationOf(el)), { once: true })
        el.addEventListener('error', () => reject(new AudioRefusedError()), { once: true })
      })
      el.src = await sourceOf(fileName)
      return await opened
    } finally {
      dispose(el)
    }
  }

  onState(cb: (s: PlayerState) => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  /** Carica un audio e lo fa partire dal suo punto. `moving`: in che verso ci si sta passando, null se è stato chiesto proprio lui. */
  private async load(track: Track, moving: 1 | -1 | null): Promise<void> {
    if (this.el) dispose(this.el)
    const el = new Audio()
    this.el = el
    this.track = track
    this.moving = moving
    this.ready = false
    this.playing = true
    this.ended = false
    this.slowUntil = null
    this.durationMs = track.durationMs
    this.startMs = this.stored()[track.id] ?? track.positionMs
    clearInterval(this.timer)
    this.timer = setInterval(() => {
      if (this.playing) this.save()
    }, SAVE_MS)
    el.addEventListener('loadedmetadata', () => this.el === el && this.onReady(el))
    el.addEventListener('timeupdate', () => this.el === el && this.onTime())
    el.addEventListener('ended', () => this.el === el && void this.onEnded())
    el.addEventListener('error', () => this.el === el && void this.onError())
    this.emit()
    const src = await sourceOf(track.fileName).catch(() => null)
    // Intanto se n'è chiesto un altro: questo non deve più suonare.
    if (this.el !== el) {
      if (src?.startsWith('blob:')) URL.revokeObjectURL(src)
      return
    }
    if (src === null) {
      await this.onError()
      return
    }
    el.src = src
    this.applySpeed()
    if (this.playing) this.start()
  }

  /** Il file si è aperto: si va al punto di partenza, e da qui in poi il punto si può salvare. */
  private onReady(el: HTMLAudioElement): void {
    this.durationMs = durationOf(el) ?? this.durationMs
    const start = this.durationMs !== null && this.startMs >= this.durationMs ? 0 : this.startMs
    el.currentTime = start / 1000
    this.ready = true
    this.moving = null
    this.applySpeed()
    this.emit()
  }

  /** Mentre suona: arrivati al punto in cui si era, la velocità torna normale. */
  private onTime(): void {
    if (this.slowUntil === null || this.position() < this.slowUntil) return
    this.normalSpeed()
    this.emit()
  }

  /** Finito: la prossima volta ricomincia dall'inizio, e intanto si passa al prossimo. Senza un prossimo, si resta in fondo. */
  private async onEnded(): Promise<void> {
    this.normalSpeed()
    this.ended = true
    this.save()
    const next = this.queue[this.queue.indexOf(this.track!) + 1]
    if (next) {
      await this.load(next, 1)
      return
    }
    this.playing = false
    this.emit()
  }

  /** Il file non si legge: se ci si stava solo passando si va oltre, altrimenti ci si ferma e lo si dice. */
  private async onError(): Promise<void> {
    this.save()
    const next = this.moving === null ? undefined : this.queue[this.queue.indexOf(this.track!) + this.moving]
    if (next) await this.load(next, this.moving)
    else this.stop(true)
  }

  private stop(failed: boolean): void {
    clearInterval(this.timer)
    if (this.el) dispose(this.el)
    this.el = null
    this.track = null
    this.queue = []
    this.playing = false
    this.ready = false
    this.ended = false
    this.slowUntil = null
    this.emit(failed)
  }

  private start(): void {
    this.playing = true
    // Il browser può rifiutare (serve un gesto dell'utente) o interrompere un avvio perché se n'è chiesto un altro: non c'è altro da fare.
    this.el?.play().catch(err => console.warn(err))
  }

  private position(): number {
    return this.ready ? Math.round(this.el!.currentTime * 1000) : this.startMs
  }

  /** Porta a un punto dell'audio; da finito, non è più finito. */
  private moveTo(positionMs: number): void {
    const to = Math.max(0, this.durationMs === null ? positionMs : Math.min(positionMs, this.durationMs))
    this.ended = false
    if (this.ready) this.el!.currentTime = to / 1000
    else this.startMs = to
  }

  private normalSpeed(): void {
    this.slowUntil = null
    this.applySpeed()
  }

  private applySpeed(): void {
    if (this.el) this.el.playbackRate = this.slowUntil === null ? this.track!.speed : SLOW
  }

  private stored(): Record<string, number> {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, number>
  }

  /** Salva il punto dell'audio caricato, 0 se è finito. Un file che non si è ancora aperto non salva niente: azzererebbe il punto vero. */
  private save(): void {
    if (!this.track || !this.ready) return
    this.track.positionMs = this.ended ? 0 : this.position()
    localStorage.setItem(STORE, JSON.stringify({ ...this.stored(), [this.track.id]: this.track.positionMs }))
  }

  private snapshot(failed = false): PlayerState {
    return {
      seq: ++this.seq,
      id: this.track?.id ?? null,
      playing: this.playing,
      positionMs: this.track ? this.position() : 0,
      at: Date.now(),
      durationMs: this.track ? this.durationMs : null,
      speed: this.track?.speed ?? 1,
      slow: this.slowUntil !== null,
      // Nel browser nessuno zittisce il lettore.
      interrupted: false,
      ended: this.ended,
      failed,
    }
  }

  private emit(failed = false): void {
    const state = this.snapshot(failed)
    for (const cb of this.listeners) cb(state)
  }
}

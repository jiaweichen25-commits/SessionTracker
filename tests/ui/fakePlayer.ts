/**
 * Un lettore degli audio finto, in memoria, per i test dell'interfaccia: segna i comandi ricevuti e cambia stato come quello vero,
 * senza suonare niente. Si mette al posto di quello vero così, all'inizio del file di test:
 *
 *   vi.mock('../../src/platform/audioPlayer', async () => ({
 *     ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
 *     audioPlayer: (await import('./fakePlayer')).fakePlayer,
 *   }))
 */
import type { AudioPlayer, PlayerState, Track } from '../../src/platform/audioPlayer'

const EMPTY: PlayerState = { seq: 0, id: null, playing: false, interrupted: false, positionMs: 0, at: 0, durationMs: null, speed: 1, slow: false, ended: false, failed: false }

let now: PlayerState = { ...EMPTY }
let queue: Track[] = []
const listeners = new Set<(s: PlayerState) => void>()

/** Cambia lo stato e lo manda all'app, come fa il lettore quando succede qualcosa. */
function emit(change: Partial<PlayerState> = {}): void {
  now = { ...now, failed: false, ...change, seq: change.seq ?? now.seq + 1, at: change.at ?? Date.now() }
  for (const cb of [...listeners]) cb(now)
}

/** Scrive il punto dell'audio caricato, come il lettore vero a ogni pausa, salto e cambio. */
function save(): void {
  if (now.id) fakePlayer.saved[now.id] = now.ended ? 0 : now.positionMs
}

function start(track: Track): void {
  const positionMs = fakePlayer.saved[track.id] ?? track.positionMs
  emit({ id: track.id, playing: true, interrupted: false, positionMs, durationMs: track.durationMs, speed: track.speed, slow: false, ended: false })
}

export const fakePlayer: AudioPlayer & {
  /** I comandi ricevuti, in ordine: il nome e i suoi dati. */
  calls: unknown[][]
  /** I punti salvati dal lettore e non ancora riportati nelle schede. */
  saved: Record<string, number>
  /** Quello che risponde `duration`; un errore viene lanciato. */
  durations: Record<string, number | null | Error>
  emit(change?: Partial<PlayerState>): void
  /** Lo stato di partenza: niente caricato, nessun comando, nessun punto. */
  reset(): void
  /** I dati di ogni volta che è arrivato quel comando. */
  sent(name: string): unknown[][]
} = {
  calls: [],
  saved: {},
  durations: {},
  emit,
  reset() {
    now = { ...EMPTY }
    queue = []
    listeners.clear()
    fakePlayer.calls = []
    fakePlayer.saved = {}
    fakePlayer.durations = {}
  },
  sent: name => fakePlayer.calls.filter(c => c[0] === name).map(c => c.slice(1)),

  async play(tracks, id) {
    fakePlayer.calls.push(['play', tracks, id])
    save()
    queue = tracks
    start(tracks.find(t => t.id === id)!)
  },
  async setQueue(tracks) {
    fakePlayer.calls.push(['setQueue', tracks])
    queue = tracks
  },
  async pause() {
    fakePlayer.calls.push(['pause'])
    save()
    emit({ playing: false })
  },
  async resume() {
    fakePlayer.calls.push(['resume'])
    emit({ playing: true, ended: false })
  },
  async seek(positionMs) {
    fakePlayer.calls.push(['seek', positionMs])
    emit({ positionMs, slow: false, ended: false })
    save()
  },
  async skip(step) {
    fakePlayer.calls.push(['skip', step])
    const next = queue[queue.findIndex(t => t.id === now.id) + step]
    if (!next) return
    save()
    start(next)
  },
  async replaySlow() {
    fakePlayer.calls.push(['replaySlow'])
    emit({ positionMs: Math.max(0, now.positionMs - 2000), slow: true, playing: true, ended: false })
  },
  async setSpeed(speed) {
    fakePlayer.calls.push(['setSpeed', speed])
    emit({ speed, slow: false })
  },
  async close() {
    fakePlayer.calls.push(['close'])
    if (!now.id) return
    save()
    emit({ ...EMPTY, seq: undefined, at: undefined })
  },
  state: async () => ({ ...now, seq: ++now.seq }),
  async savedPositions() {
    return { ...fakePlayer.saved }
  },
  async forget(positions) {
    for (const [id, ms] of Object.entries(positions)) if (fakePlayer.saved[id] === ms) delete fakePlayer.saved[id]
  },
  async duration(fileName) {
    const d = fakePlayer.durations[fileName] ?? null
    if (d instanceof Error) throw d
    return d
  },
  onState(cb) {
    listeners.add(cb)
    return () => listeners.delete(cb)
  },
}

/**
 * I conti sugli audio: durate scritte e lette, velocità, il punto calcolato tra un evento del lettore e l'altro, le regole di
 * «Riascolta piano», la playlist di un audio e l'estensione del file copiato. Funzioni pure, senza DOM: le usano il lettore
 * del browser (platform/webAudioPlayer.ts) e le schermate. Il servizio Android ha le stesse regole, riscritte in Java.
 */
import { startNames } from './importText'
import type { AudioDocument } from './model'

/** Di quanto torna indietro «Riascolta piano». */
export const REPLAY_MS = 2000
/** A che velocità suona «Riascolta piano». */
export const SLOW = 0.5
export const SPEED_MIN = 0.5
export const SPEED_MAX = 2
export const SPEED_STEP = 0.05
/** Il giro che si fa toccando il numero della velocità: dopo l'ultima si torna alla prima. */
const ROUND = [0.5, 1, 1.5, 2]
/** Quanto può essere lunga l'estensione di un file copiato. */
const EXTENSION_MAX = 8

/** Un tempo in ore, minuti e secondi interi. */
function parts(ms: number): { h: number; m: number; s: number } {
  const total = Math.floor(ms / 1000)
  return { h: Math.floor(total / 3600), m: Math.floor(total / 60) % 60, s: total % 60 }
}

/** Un tempo scritto: '18:48', oppure '1:02:05' oltre l'ora. */
export function clock(ms: number): string {
  const { h, m, s } = parts(ms)
  const two = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}

/** Un tempo a parole, per lo screen reader: '5 minuti e 20 secondi'. Le parti a zero non si dicono. */
export function spokenTime(ms: number): string {
  const { h, m, s } = parts(ms)
  const said: string[] = []
  if (h > 0) said.push(h === 1 ? '1 ora' : `${h} ore`)
  if (m > 0) said.push(m === 1 ? '1 minuto' : `${m} minuti`)
  if (s > 0 || said.length === 0) said.push(s === 1 ? '1 secondo' : `${s} secondi`)
  const last = said.pop()!
  return said.length === 0 ? last : `${said.join(', ')} e ${last}`
}

/** La velocità scritta: '1×', '1,25×'. */
export const speedLabel = (v: number): string => `${String(v).replace('.', ',')}×`

/** La velocità dopo nel giro; da una intermedia, la prima più alta. */
export const nextSpeed = (v: number): number => ROUND.find(r => r > v) ?? ROUND[0]

/** La velocità più vicina tra quelle che si possono scegliere. I due decimali tolgono gli avanzi della virgola mobile. */
export function clampSpeed(v: number): number {
  const step = Math.round(v / SPEED_STEP) * SPEED_STEP
  return Number(Math.min(SPEED_MAX, Math.max(SPEED_MIN, step)).toFixed(2))
}

/** Quello che serve per calcolare il punto: un pezzo dello stato del lettore. */
export interface Playhead {
  playing: boolean
  positionMs: number
  /** Quando si è letto positionMs, con l'orologio del telefono. */
  at: number
  durationMs: number | null
  speed: number
  /** Vero mentre va piano: allora il tempo scorre a SLOW, non a `speed`. */
  slow: boolean
}

/** Il punto in cui è l'audio adesso, senza chiederlo al lettore. Mai oltre la fine, mai prima dell'ultimo punto noto. */
export function positionAt(p: Playhead, now: number): number {
  if (!p.playing) return p.positionMs
  const position = p.positionMs + Math.max(0, now - p.at) * (p.slow ? SLOW : p.speed)
  return p.durationMs === null ? position : Math.min(position, p.durationMs)
}

/**
 * Dove torna «Riascolta piano» e fin dove si va piano. `slowUntil` è il punto in cui la velocità torna normale, se si sta già
 * andando piano: premendo di nuovo si torna più indietro, ma quel punto resta il primo.
 */
export function startReplay(positionMs: number, slowUntil: number | null): { positionMs: number; slowUntil: number } {
  return { positionMs: Math.max(0, positionMs - REPLAY_MS), slowUntil: slowUntil ?? positionMs }
}

/**
 * La playlist di un audio: quelli della sua stessa categoria, nell'ordine di `docs` (quello dell'elenco), senza i file mancanti.
 * Normali e riservati non si mescolano: passando al prossimo, a telefono bloccato, da un normale non si arriva mai a un riservato.
 * Senza categoria è da solo. L'audio chiesto c'è sempre; se la sua scheda non c'è, la playlist è vuota.
 * `present` sono i file che ci sono davvero, null finché non si sono letti.
 */
export function playlistOf(docs: AudioDocument[], id: string, present: ReadonlySet<string> | null): AudioDocument[] {
  const own = docs.find(d => d.id === id)
  if (!own) return []
  if (own.categoryId === null) return [own]
  return docs.filter(d => d === own || (d.categoryId === own.categoryId && d.reserved === own.reserved && (present === null || present.has(d.fileName))))
}

/** L'estensione del file copiato, presa dal nome di quello scelto: solo lettere minuscole e cifre, 'audio' se non ne resta niente. */
export function audioExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  const letters = dot < 0 ? '' : fileName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '')
  return letters.slice(0, EXTENSION_MAX) || 'audio'
}

/** I nomi di partenza degli audio scelti insieme: quelli dei file senza l'estensione, o la data dell'import se sono solo un numero (core/importText.ts). */
export const audioNames = (fileNames: string[], at: Date): string[] => startNames(fileNames, at, 'Audio', /\.[a-z0-9]{1,8}$/i)

/** Un file che il telefono non sa suonare: il messaggio è già pronto per l'utente. */
export class AudioRefusedError extends Error {
  override name = 'AudioRefusedError'
  constructor() {
    super('Questo audio non si può riprodurre.')
  }
}

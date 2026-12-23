/**
 * Le date dell'app e i loro testi in italiano: tab, titoli, scadenze, riporto, note, Archivio, backup, immagini.
 * Un giorno è una DateKey 'YYYY-MM-DD' in ora locale.
 * Lo usano il repository (db/repo.ts) e l'interfaccia.
 */
/** Un giorno del calendario locale, 'YYYY-MM-DD'. Mai ricavato con toISOString(), che è in UTC: dopo mezzanotte darebbe ancora il giorno prima. */
export type DateKey = string
/** Il tono di una scadenza: normale, vicina ('warn') o passata ('late'). */
export type DueTone = 'normal' | 'warn' | 'late'
/** Come mostrare una scadenza: testo, tono e nome dell'icona Material Symbols. */
export interface DueInfo {
  text: string
  tone: DueTone
  icon: 'event' | 'schedule' | 'error'
}

const WEEKDAY_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']
const WEEKDAY_LONG = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato']
const MONTH_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
const MONTH_LONG = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
const DAY_MS = 86_400_000
// Soglie in giorni: scadenza vicina (tono 'warn'), pallino di "Più avanti", backup da rifare.
const WARN_DAYS = 2
const SOON_DAYS = 7
const STALE_BACKUP_DAYS = 14

const pad = (n: number) => String(n).padStart(2, '0')
/** 'YYYY-MM-DD' → [anno, mese, giorno], con il mese da 1 a 12. */
const parts = (k: DateKey) => k.split('-').map(Number) as [number, number, number]
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Date → DateKey, con il giorno locale. */
export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** DateKey → Date alla mezzanotte locale di quel giorno. */
export function fromKey(k: DateKey): Date {
  const [y, m, d] = parts(k)
  return new Date(y, m - 1, d)
}

/** Il giorno n giorni dopo (prima, se n è negativo). */
export function addDays(k: DateKey, n: number): DateKey {
  const [y, m, d] = parts(k)
  return toKey(new Date(y, m - 1, d + n))
}

/** b − a in giorni interi; calcolato sulle mezzanotti UTC, così il cambio dell'ora legale non sposta mai il conto. */
export function daysBetween(a: DateKey, b: DateKey): number {
  const [ya, ma, da] = parts(a)
  const [yb, mb, db] = parts(b)
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / DAY_MS)
}

/** Il giorno di oggi; `now` arriva dall'orologio del repository. */
export function todayKey(now: Date): DateKey {
  return toKey(now)
}

/** I giorni delle tre tab: l'altro ieri, ieri e oggi. */
export function lastThreeDays(today: DateKey): [DateKey, DateKey, DateKey] {
  return [addDays(today, -2), addDays(today, -1), today]
}

/** Il testo di una tab: 'Lun 14'. Anche il giorno corrente si chiama con la sua data, non "Oggi" (scelta dell'utente). */
export function tabLabel(k: DateKey): string {
  const d = fromKey(k)
  return `${capitalize(WEEKDAY_SHORT[d.getDay()])} ${d.getDate()}`
}

/** Il titolo di una giornata: 'Lunedì 14', anche per il giorno corrente. */
export function dayTitle(k: DateKey): string {
  const d = fromKey(k)
  return `${WEEKDAY_LONG[d.getDay()]} ${d.getDate()}`
}

/** 'lun 14' entro sei giorni da oggi, prima o dopo; altrimenti '3 mar'. */
export function shortDate(k: DateKey, today: DateKey): string {
  const d = fromKey(k)
  return Math.abs(daysBetween(today, k)) <= 6
    ? `${WEEKDAY_SHORT[d.getDay()]} ${d.getDate()}`
    : `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
}

/** Testo, tono e icona della scadenza di una task ('Scade oggi', 'Entro lun 14'…); null se non ha scadenza. */
export function dueInfo(due: DateKey | null, today: DateKey): DueInfo | null {
  if (!due) return null
  const n = daysBetween(today, due)
  if (n < 0) return { text: n === -1 ? 'Scaduta ieri' : `Scaduta ${shortDate(due, today)}`, tone: 'late', icon: 'error' }
  if (n === 0) return { text: 'Scade oggi', tone: 'warn', icon: 'schedule' }
  if (n === 1) return { text: 'Entro domani', tone: 'warn', icon: 'schedule' }
  const text = `Entro ${shortDate(due, today)}`
  return n <= WARN_DAYS ? { text, tone: 'warn', icon: 'schedule' } : { text, tone: 'normal', icon: 'event' }
}

/** Scade entro sette giorni o è già scaduta: accende il pallino sul menù e su "Più avanti". */
export function isSoon(due: DateKey | null, today: DateKey): boolean {
  return due !== null && daysBetween(today, due) <= SOON_DAYS
}

/** L'etichetta del riporto, 'Da ieri' o 'Da 3 giorni'; null nel giorno in cui la task è comparsa. */
export function carriedLabel(since: DateKey, day: DateKey): string | null {
  const n = daysBetween(since, day)
  if (n <= 0) return null
  return n === 1 ? 'Da ieri' : `Da ${n} giorni`
}

/** 'sabato 7 novembre'. */
export function longDate(k: DateKey): string {
  const d = fromKey(k)
  return `${WEEKDAY_LONG[d.getDay()].toLowerCase()} ${d.getDate()} ${MONTH_LONG[d.getMonth()]}`
}

/** 'Dicembre 2026'; `month` parte da 0, come in Date. */
export function monthTitle(year: number, month: number): string {
  return `${capitalize(MONTH_LONG[month])} ${year}`
}

/** 'Ven 18 dic'. */
export function mediumDate(k: DateKey): string {
  const d = fromKey(k)
  return `${capitalize(WEEKDAY_SHORT[d.getDay()])} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
}

/** La data di una nota, 'mer 9 dic'; con l'anno se non è quello di oggi ('gio 20 nov 2025'). */
export function noteDate(at: number, today: DateKey): string {
  const d = new Date(at)
  const day = `${WEEKDAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
  return d.getFullYear() === parts(today)[0] ? day : `${day} ${d.getFullYear()}`
}

/** Un giorno dell'Archivio, 'Sabato 5 dicembre'; con l'anno se non è quello di oggi. */
export function archiveTitle(k: DateKey, today: DateKey): string {
  const d = fromKey(k)
  const day = `${WEEKDAY_LONG[d.getDay()]} ${d.getDate()} ${MONTH_LONG[d.getMonth()]}`
  return d.getFullYear() === parts(today)[0] ? day : `${day} ${d.getFullYear()}`
}

/** '9 dicembre 2026', la data di un file di backup. */
export function fullDate(at: number): string {
  const d = new Date(at)
  return `${d.getDate()} ${MONTH_LONG[d.getMonth()]} ${d.getFullYear()}`
}

/** '24 dic, 0:22', un momento preciso: il nome di un'immagine importata che non ne ha uno suo. */
export function momentLabel(at: Date): string {
  return `${at.getDate()} ${MONTH_SHORT[at.getMonth()]}, ${at.getHours()}:${pad(at.getMinutes())}`
}

/** '3 fatte, 1 non fatta'. */
export function doneCount(done: number, open: number): string {
  const word = (n: number) => (n === 1 ? 'fatta' : 'fatte')
  return [done > 0 ? `${done} ${word(done)}` : '', open > 0 ? `${open} non ${word(open)}` : ''].filter(Boolean).join(', ')
}

/** Lo stesso giorno n mesi prima, fermato alla fine di un mese più corto (31 marzo − 1 mese = 28/29 febbraio). */
export function monthsBefore(k: DateKey, n: number): DateKey {
  const [y, m, d] = parts(k)
  // Il giorno 0 di un mese è l'ultimo del mese prima: qui, l'ultimo giorno del mese di arrivo.
  const lastDay = new Date(y, m - n, 0).getDate()
  return toKey(new Date(y, m - 1 - n, Math.min(d, lastDay)))
}

/** Il primo lunedì dopo oggi; se oggi è lunedì, quello della settimana dopo. */
export function nextMonday(today: DateKey): DateKey {
  let k = addDays(today, 1)
  while (fromKey(k).getDay() !== 1) k = addDays(k, 1)
  return k
}

/** La scritta "Ultimo backup" del menù e di Esporta; `stale` (da evidenziare) se non c'è o ha più di 14 giorni. */
export function backupLabel(lastBackupAt: number | null, now: Date): { text: string; stale: boolean } {
  if (lastBackupAt === null) return { text: 'Nessun backup ancora', stale: true }
  const n = daysBetween(toKey(new Date(lastBackupAt)), toKey(now))
  const when = n <= 0 ? 'oggi' : n === 1 ? 'ieri' : `${n} giorni fa`
  return { text: `Ultimo backup: ${when}`, stale: n > STALE_BACKUP_DAYS }
}

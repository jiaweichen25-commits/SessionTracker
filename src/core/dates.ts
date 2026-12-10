/** A local calendar day, 'YYYY-MM-DD'. Never derived with toISOString(), which is UTC. */
export type DateKey = string
export type DueTone = 'normal' | 'warn' | 'late'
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
const WARN_DAYS = 2
const SOON_DAYS = 7
const STALE_BACKUP_DAYS = 14

const pad = (n: number) => String(n).padStart(2, '0')
const parts = (k: DateKey) => k.split('-').map(Number) as [number, number, number]
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromKey(k: DateKey): Date {
  const [y, m, d] = parts(k)
  return new Date(y, m - 1, d)
}

export function addDays(k: DateKey, n: number): DateKey {
  const [y, m, d] = parts(k)
  return toKey(new Date(y, m - 1, d + n))
}

/** b − a in whole days; computed on UTC midnights so a daylight-saving change never shifts the count. */
export function daysBetween(a: DateKey, b: DateKey): number {
  const [ya, ma, da] = parts(a)
  const [yb, mb, db] = parts(b)
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / DAY_MS)
}

export function todayKey(now: Date): DateKey {
  return toKey(now)
}

export function lastThreeDays(today: DateKey): [DateKey, DateKey, DateKey] {
  return [addDays(today, -2), addDays(today, -1), today]
}

export function tabLabel(k: DateKey, today: DateKey): string {
  if (k === today) return 'Oggi'
  const d = fromKey(k)
  return `${capitalize(WEEKDAY_SHORT[d.getDay()])} ${d.getDate()}`
}

export function dayTitle(k: DateKey, today: DateKey): string {
  if (k === today) return 'Oggi'
  const d = fromKey(k)
  return `${WEEKDAY_LONG[d.getDay()]} ${d.getDate()}`
}

/** 'lun 14' within six days of today, otherwise '3 mar'. */
export function shortDate(k: DateKey, today: DateKey): string {
  const d = fromKey(k)
  return Math.abs(daysBetween(today, k)) <= 6
    ? `${WEEKDAY_SHORT[d.getDay()]} ${d.getDate()}`
    : `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
}

export function dueInfo(due: DateKey | null, today: DateKey): DueInfo | null {
  if (!due) return null
  const n = daysBetween(today, due)
  if (n < 0) return { text: n === -1 ? 'Scaduta ieri' : `Scaduta ${shortDate(due, today)}`, tone: 'late', icon: 'error' }
  if (n === 0) return { text: 'Scade oggi', tone: 'warn', icon: 'schedule' }
  if (n === 1) return { text: 'Entro domani', tone: 'warn', icon: 'schedule' }
  const text = `Entro ${shortDate(due, today)}`
  return n <= WARN_DAYS ? { text, tone: 'warn', icon: 'schedule' } : { text, tone: 'normal', icon: 'event' }
}

/** Within seven days or already overdue: drives the badge dot on the menu and on "Più avanti". */
export function isSoon(due: DateKey | null, today: DateKey): boolean {
  return due !== null && daysBetween(today, due) <= SOON_DAYS
}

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

/** 'Dicembre 2026'; `month` is 0-based, as in Date. */
export function monthTitle(year: number, month: number): string {
  return `${capitalize(MONTH_LONG[month])} ${year}`
}

/** 'Ven 18 dic'. */
export function mediumDate(k: DateKey): string {
  const d = fromKey(k)
  return `${capitalize(WEEKDAY_SHORT[d.getDay()])} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
}

/** A note's date, 'mer 9 dic'; with the year when it is not today's ('gio 20 nov 2025'). */
export function noteDate(at: number, today: DateKey): string {
  const d = new Date(at)
  const day = `${WEEKDAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
  return d.getFullYear() === parts(today)[0] ? day : `${day} ${d.getFullYear()}`
}

/** An archived day, 'Sabato 5 dicembre'; with the year when it is not today's. */
export function archiveTitle(k: DateKey, today: DateKey): string {
  const d = fromKey(k)
  const day = `${WEEKDAY_LONG[d.getDay()]} ${d.getDate()} ${MONTH_LONG[d.getMonth()]}`
  return d.getFullYear() === parts(today)[0] ? day : `${day} ${d.getFullYear()}`
}

/** '9 dicembre 2026', the date of a backup file. */
export function fullDate(at: number): string {
  const d = new Date(at)
  return `${d.getDate()} ${MONTH_LONG[d.getMonth()]} ${d.getFullYear()}`
}

/** '3 fatte, 1 non fatta'. */
export function doneCount(done: number, open: number): string {
  const word = (n: number) => (n === 1 ? 'fatta' : 'fatte')
  return [done > 0 ? `${done} ${word(done)}` : '', open > 0 ? `${open} non ${word(open)}` : ''].filter(Boolean).join(', ')
}

/** The same day n months earlier, clamped to the end of a shorter month (31 March − 1 month = 28/29 February). */
export function monthsBefore(k: DateKey, n: number): DateKey {
  const [y, m, d] = parts(k)
  const lastDay = new Date(y, m - n, 0).getDate()
  return toKey(new Date(y, m - 1 - n, Math.min(d, lastDay)))
}

export function nextMonday(today: DateKey): DateKey {
  let k = addDays(today, 1)
  while (fromKey(k).getDay() !== 1) k = addDays(k, 1)
  return k
}

export function backupLabel(lastBackupAt: number | null, now: Date): { text: string; stale: boolean } {
  if (lastBackupAt === null) return { text: 'Nessun backup ancora', stale: true }
  const n = daysBetween(toKey(new Date(lastBackupAt)), toKey(now))
  const when = n <= 0 ? 'oggi' : n === 1 ? 'ieri' : `${n} giorni fa`
  return { text: `Ultimo backup: ${when}`, stale: n > STALE_BACKUP_DAYS }
}

/**
 * Il riporto: quali task non fatte passano dall'ultimo giorno registrato a oggi.
 * Solo logica, senza database: la usa runRollover() in db/repo.ts.
 */
import type { DateKey } from './dates'
import type { Entry } from './model'

/**
 * Quali task dell'ultimo giorno registrato passano a oggi, nell'ordine della lista.
 * Una task passa se è ancora da fare, sta ancora nelle liste dei giorni e non è già in oggi.
 * `lastDayOpen` riceve tutte le voci di quel giorno: le fatte le scarta il filtro qui sotto.
 */
export function planRollover(
  lastDayOpen: Entry[],
  todayEntries: Entry[],
  liveDayTaskIds: ReadonlySet<string>,
): Array<{ taskId: string; since: DateKey }> {
  const alreadyToday = new Set(todayEntries.map(e => e.taskId))
  return lastDayOpen
    .filter(e => !e.done && liveDayTaskIds.has(e.taskId) && !alreadyToday.has(e.taskId))
    .sort((a, b) => a.position - b.position)
    .map(e => ({ taskId: e.taskId, since: e.since }))
}

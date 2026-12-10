import type { DateKey } from './dates'
import type { Entry } from './model'

/**
 * Which tasks of the last recorded day are carried into today, in their list order.
 * A task is carried when it is still open, still lives in the day lists, and is not already in today.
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

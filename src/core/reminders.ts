/**
 * Il calcolo degli avvisi delle task importanti (spec 1.1 §7.4): dalle task e dall'orario scelto decide quali avvisi
 * programmare e per quali task segnare la scadenza come già avvisata. Non programma niente: lo fa
 * platform/reminders.ts, chiamato da ui/reminderSync.ts. Tutte le date sono in ora locale.
 */
import { addDays, type DateKey, fromKey, todayKey } from './dates'

/** Quello che serve di una task per decidere il suo avviso. `done`: per una task della Giornata, la sua voce più recente è fatta. */
export interface ReminderTask {
  id: string
  title: string
  due: DateKey | null
  important: boolean
  done: boolean
  remindedDue: DateKey | null
}

/** Un avviso da programmare: `at` è il momento, oppure null per «subito». `id` è numerico perché lo vuole Android. */
export interface PlannedReminder {
  id: number
  taskId: string
  at: Date | null
  title: 'Scade domani' | 'Scade oggi'
  body: string
}

/**
 * Il risultato del calcolo: gli avvisi da programmare, le task da segnare con `remindedDue = due`, e gli id degli avvisi
 * da non cancellare (`keep`): quelli già gestiti il cui momento è passato, per task ancora da fare. Uno così può essere
 * ancora in attesa (programmato «subito» un attimo prima, o spostato di qualche minuto da Android): il ricalcolo non lo deve togliere.
 */
export interface ReminderPlan {
  reminders: PlannedReminder[]
  mark: Array<{ taskId: string; due: DateKey }>
  keep: number[]
}

/**
 * Un id numerico stabile per l'avviso di una task: FNV-1a a 32 bit del suo id, tenuto positivo a 31 bit (Android vuole un int).
 * Due task diverse potrebbero avere lo stesso numero, ma con poche task importanti è improbabile; l'id 0 diventa 1.
 */
export function reminderId(taskId: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < taskId.length; i++) {
    hash ^= taskId.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash & 0x7fffffff || 1
}

/** 'HH:MM' → [ore, minuti]; un valore rotto diventa le 9:00. */
function parseTime(time: string): [number, number] {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) return [9, 0]
  return [Math.min(23, Number(match[1])), Math.min(59, Number(match[2]))]
}

/**
 * Per ogni task importante, con scadenza e non fatta: il momento dell'avviso è il giorno prima della scadenza all'orario
 * `reminderTime`. Se è nel futuro si programma (e si segna se non era già segnata); se è passato parte subito, ma solo
 * se quella scadenza non è già stata avvisata (altrimenti il suo avviso si tiene, `keep`); se la scadenza è prima di oggi
 * non succede niente.
 */
export function planReminders(tasks: ReminderTask[], reminderTime: string, now: Date): ReminderPlan {
  const today = todayKey(now)
  const [hours, minutes] = parseTime(reminderTime)
  const plan: ReminderPlan = { reminders: [], mark: [], keep: [] }
  for (const task of tasks) {
    const due = task.due
    if (!task.important || !due || task.done || due < today) continue
    const at = fromKey(addDays(due, -1))
    at.setHours(hours, minutes, 0, 0)
    const fresh = task.remindedDue !== due
    if (at.getTime() > now.getTime()) {
      plan.reminders.push({ id: reminderId(task.id), taskId: task.id, at, title: 'Scade domani', body: task.title })
    } else if (fresh) {
      plan.reminders.push({ id: reminderId(task.id), taskId: task.id, at: null, title: due === today ? 'Scade oggi' : 'Scade domani', body: task.title })
    } else {
      plan.keep.push(reminderId(task.id))
      continue
    }
    if (fresh) plan.mark.push({ taskId: task.id, due })
  }
  return plan
}

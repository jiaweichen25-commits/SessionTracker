/**
 * Il calcolo degli avvisi delle task importanti (spec 1.1 §7.4): dalle task e dall'orario scelto decide quali avvisi
 * programmare e per quali task segnare la scadenza come già avvisata. Non programma niente: lo fa
 * platform/reminders.ts, chiamato da ui/reminderSync.ts. Tutte le date sono in ora locale.
 */
import { addDays, type DateKey, fromKey, toKey, todayKey } from './dates'

/** Quello che serve di una task per decidere il suo avviso. `done`: per una task della Giornata, la sua voce più recente è fatta. */
export interface ReminderTask {
  id: string
  title: string
  due: DateKey | null
  important: boolean
  done: boolean
  remindedDue: DateKey | null
  /** Il momento (ms) dell'avviso programmato per `remindedDue`: se è passato, l'avviso è partito. */
  remindedAt: number | null
}

/** «Subito» vuol dire tra un secondo: Android vuole un momento nel futuro. */
export const REMINDER_SOON_MS = 1000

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
  /** Le task da segnare: la scadenza avvisata e il momento in cui l'avviso parte (ms). */
  mark: Array<{ taskId: string; due: DateKey; at: number }>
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

/** Il titolo dell'avviso: «Scade oggi» se parte il giorno della scadenza, altrimenti «Scade domani». */
const titleFor = (due: DateKey, when: number): PlannedReminder['title'] => (toKey(new Date(when)) === due ? 'Scade oggi' : 'Scade domani')

/**
 * Per ogni task importante, con scadenza e non fatta (spec 1.1 §7.4, con remindedAt dalla revisione finale): il momento
 * dell'avviso è il giorno prima della scadenza all'orario `reminderTime`. Se la scadenza è prima di oggi, niente.
 * - **Già partito** (`remindedDue = due` e `remindedAt` passato): non si ripete; il suo avviso si tiene (`keep`), perché
 *   Android può non averlo ancora mostrato.
 * - **Momento nel futuro:** si programma; si segna se la scadenza o il momento sono cambiati (l'orario spostato).
 * - **Momento passato, mai avvisato:** parte subito e si segna.
 * - **Momento passato, avviso ancora in attesa** (`remindedAt` futuro: un «subito» di un attimo fa, o l'orario spostato
 *   prima di adesso): si riprogramma allo stesso momento, o subito se era più tardi; così una spunta seguita da «Annulla»
 *   lo rimette senza ripeterlo.
 */
export function planReminders(tasks: ReminderTask[], reminderTime: string, now: Date): ReminderPlan {
  const today = todayKey(now)
  const nowMs = now.getTime()
  const soon = nowMs + REMINDER_SOON_MS
  const [hours, minutes] = parseTime(reminderTime)
  const plan: ReminderPlan = { reminders: [], mark: [], keep: [] }
  for (const task of tasks) {
    const due = task.due
    if (!task.important || !due || task.done || due < today) continue
    const id = reminderId(task.id)
    const handled = task.remindedDue === due
    if (handled && (task.remindedAt === null || task.remindedAt <= nowMs)) {
      plan.keep.push(id)
      continue
    }
    const moment = fromKey(addDays(due, -1))
    moment.setHours(hours, minutes, 0, 0)
    if (moment.getTime() > nowMs) {
      plan.reminders.push({ id, taskId: task.id, at: moment, title: 'Scade domani', body: task.title })
      if (!handled || task.remindedAt !== moment.getTime()) plan.mark.push({ taskId: task.id, due, at: moment.getTime() })
    } else if (!handled) {
      plan.reminders.push({ id, taskId: task.id, at: null, title: titleFor(due, soon), body: task.title })
      plan.mark.push({ taskId: task.id, due, at: soon })
    } else {
      // In attesa (remindedAt è nel futuro): resta al suo momento, ma non più tardi di «subito».
      const at = Math.min(task.remindedAt as number, soon)
      plan.reminders.push({ id, taskId: task.id, at: new Date(at), title: titleFor(due, at), body: task.title })
      if (at !== task.remindedAt) plan.mark.push({ taskId: task.id, due, at })
    }
  }
  return plan
}

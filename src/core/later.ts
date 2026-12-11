/**
 * La lista "Più avanti" divisa per categoria, con la scadenza più vicina in alto.
 * La usa la schermata Più avanti (ui/screens/LaterScreen.vue).
 */
import type { Category, Task } from './model'

/** Un gruppo di "Più avanti": la categoria (null per "Senza categoria"), il titolo da mostrare e le sue task. */
export interface LaterGroup {
  category: Category | null
  label: string
  tasks: Task[]
}

/** Prima la scadenza più vicina; le task senza scadenza in fondo; a parità, nell'ordine in cui sono state create. */
const byDue = (a: Task, b: Task) =>
  (a.due && b.due ? a.due.localeCompare(b.due) : a.due ? -1 : b.due ? 1 : 0) || a.createdAt - b.createdAt

/** "Più avanti" diviso per categoria, nell'ordine delle categorie; le task senza categoria, o con una categoria che non c'è più, vengono per ultime. */
export function groupLater(tasks: Task[], cats: Category[]): LaterGroup[] {
  const known = new Set(cats.map(c => c.id))
  const groups: LaterGroup[] = [...cats]
    .sort((a, b) => a.order - b.order)
    .map(c => ({ category: c, label: c.name, tasks: tasks.filter(t => t.categoryId === c.id).sort(byDue) }))
    .filter(g => g.tasks.length > 0)
  const loose = tasks.filter(t => !t.categoryId || !known.has(t.categoryId)).sort(byDue)
  if (loose.length > 0) groups.push({ category: null, label: 'Senza categoria', tasks: loose })
  return groups
}

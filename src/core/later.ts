import type { Category, Task } from './model'

export interface LaterGroup {
  category: Category | null
  label: string
  tasks: Task[]
}

/** Nearest deadline first; tasks without a deadline last; ties in the order they were created. */
const byDue = (a: Task, b: Task) =>
  (a.due && b.due ? a.due.localeCompare(b.due) : a.due ? -1 : b.due ? 1 : 0) || a.createdAt - b.createdAt

/** "Più avanti" grouped by category in category order; tasks whose category is gone or unset come last. */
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

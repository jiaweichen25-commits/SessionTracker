import { toKey } from '../dates'
import type { Task } from '../model'
import type { BackupData } from './backup'

/** '2026-12-09' → '09/12/2026', the form Italian spreadsheets read as a date. */
export const italianDate = (k: string | null) => (k ? k.split('-').reverse().join('/') : '')

const alive = <T extends { deletedAt: number | null }>(r: T) => r.deletedAt === null

function lookups(data: BackupData) {
  const categories = new Map(data.categories.filter(alive).map(c => [c.id, c.name]))
  const tasks = new Map(data.tasks.filter(alive).map(t => [t.id, t]))
  const categoryName = (t: Task) => (t.categoryId && categories.get(t.categoryId)) || ''
  return { tasks, categoryName }
}

/** [Giorno, Task, Categoria, Scadenza, Stato]: days most recent first, open before done, nothing deleted. */
export function dayRows(data: BackupData): string[][] {
  const { tasks, categoryName } = lookups(data)
  return data.entries
    .filter(e => alive(e) && tasks.has(e.taskId))
    .sort((a, b) => b.date.localeCompare(a.date) || Number(a.done) - Number(b.done) || a.position - b.position)
    .map(e => {
      const t = tasks.get(e.taskId) as Task
      return [italianDate(e.date), t.title, categoryName(t), italianDate(t.due), e.done ? 'fatta' : 'da fare']
    })
}

/** [Task, Categoria, Scadenza] for the tasks waiting in "Più avanti". */
export function laterRows(data: BackupData): string[][] {
  const { tasks, categoryName } = lookups(data)
  return [...tasks.values()].filter(t => t.location === 'later').map(t => [t.title, categoryName(t), italianDate(t.due)])
}

/** [Data, Nota], most recent first. */
export function noteRows(data: BackupData): string[][] {
  return data.notes
    .filter(alive)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(n => [italianDate(toKey(new Date(n.createdAt))), n.text])
}

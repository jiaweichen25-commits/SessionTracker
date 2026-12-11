/**
 * Le righe di testo comuni a CSV e PDF: giornate, "Più avanti" e note (solo nel PDF, senza le riservate), senza i dati eliminati.
 * Le usano csv.ts e pdf.ts.
 */
import { toKey } from '../dates'
import type { Task } from '../model'
import type { BackupData } from './backup'

/** '2026-12-09' → '09/12/2026', la forma che i fogli di calcolo italiani leggono come data. */
export const italianDate = (k: string | null) => (k ? k.split('-').reverse().join('/') : '')

const alive = <T extends { deletedAt: number | null }>(r: T) => r.deletedAt === null

/** Categorie e task non eliminate, da cercare per id; categoryName dà '' se la task non ha una categoria viva. */
function lookups(data: BackupData) {
  const categories = new Map(data.categories.filter(alive).map(c => [c.id, c.name]))
  const tasks = new Map(data.tasks.filter(alive).map(t => [t.id, t]))
  const categoryName = (t: Task) => (t.categoryId && categories.get(t.categoryId)) || ''
  return { tasks, categoryName }
}

/** [Giorno, Task, Categoria, Scadenza, Stato]: dal giorno più recente, le da fare prima delle fatte, niente di eliminato. */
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

/** [Task, Categoria, Scadenza] delle task che aspettano in "Più avanti". */
export function laterRows(data: BackupData): string[][] {
  const { tasks, categoryName } = lookups(data)
  return [...tasks.values()].filter(t => t.location === 'later').map(t => [t.title, categoryName(t), italianDate(t.due)])
}

/** [Data, Titolo, Categoria, Nota], dalla più recente; niente note eliminate né riservate (il loro testo non esce dall'app, se non nel backup). */
export function noteRows(data: BackupData): string[][] {
  const categories = new Map(data.categories.filter(alive).map(c => [c.id, c.name]))
  return data.notes
    .filter(n => alive(n) && !n.reserved)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(n => [italianDate(toKey(new Date(n.createdAt))), n.title, (n.categoryId && categories.get(n.categoryId)) || '', n.text])
}

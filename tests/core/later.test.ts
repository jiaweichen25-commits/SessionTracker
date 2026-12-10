import { groupLater } from '../../src/core/later'
import type { Category, Task } from '../../src/core/model'

const cat = (id: string, name: string, order: number) => ({ id, name, order, colorIndex: 1, createdAt: 0, updatedAt: 0, deletedAt: null }) as Category
const task = (title: string, categoryId: string | null, due: string | null) =>
  ({ id: title, title, categoryId, due, location: 'later', createdAt: 0, updatedAt: 0, deletedAt: null }) as Task

test('gruppi in ordine di categoria, scadenza più vicina in alto, "Senza categoria" in fondo', () => {
  const groups = groupLater(
    [task('r', 's', '2027-05-20'), task('p', 's', null), task('t', 's', '2027-03-03'), task('z', null, null), task('g', 'p', null), task('o', 'gone', null)],
    [cat('p', 'Progetti', 1), cat('s', 'Studio', 0)],
  )
  expect(groups.map(g => [g.label, g.tasks.map(t => t.title)])).toEqual([
    ['Studio', ['t', 'r', 'p']],
    ['Progetti', ['g']],
    ['Senza categoria', ['z', 'o']],
  ])
})

test('a pari scadenza, o senza, l\'ordine è quello di creazione', () => {
  const made = (title: string, createdAt: number, due: string | null = null) => ({ ...task(title, 's', due), createdAt })
  const [group] = groupLater([made('c', 3), made('a', 1), made('x', 9, '2027-01-01'), made('b', 2), made('y', 5, '2027-01-01')], [cat('s', 'Studio', 0)])
  expect(group.tasks.map(t => t.title)).toEqual(['y', 'x', 'a', 'b', 'c'])
})

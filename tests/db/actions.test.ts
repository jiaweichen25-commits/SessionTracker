import { groupLater } from '../../src/core/later'
import type { Repo } from '../../src/db/repo'
import { freshRepo, putEntry, putTask } from './helpers'

const NOW = new Date(2026, 11, 9, 10).getTime()
const titles = async (repo: Repo, date: string) => (await repo.dayEntries(date)).map(v => `${v.task.title}${v.done ? '✓' : ''}`)

test('spuntata va in cima alle fatte; annulla la rimette al suo posto', async () => {
  const { db, repo } = await freshRepo()
  const [A, B, D] = await Promise.all(['A', 'B', 'D'].map(t => putTask(db, t)))
  const a = await putEntry(db, A, '2026-12-09', { position: 0 })
  await putEntry(db, B, '2026-12-09', { position: 1 })
  await putEntry(db, D, '2026-12-09', { position: 2, done: true, doneAt: 1 })
  const undo = await repo.setDone(a.id, true)
  expect(await titles(repo, '2026-12-09')).toEqual(['B', 'A✓', 'D✓'])
  expect((await db.entries.get(a.id))?.doneAt).toBe(NOW)
  await undo()
  expect(await titles(repo, '2026-12-09')).toEqual(['A', 'B', 'D✓'])
})

test('togliere la spunta la manda in fondo alle non fatte', async () => {
  const { db, repo } = await freshRepo()
  const [A, B, D] = await Promise.all(['A', 'B', 'D'].map(t => putTask(db, t)))
  await putEntry(db, A, '2026-12-09', { position: 0 })
  await putEntry(db, B, '2026-12-09', { position: 1 })
  const d = await putEntry(db, D, '2026-12-09', { position: 0, done: true, doneAt: 1 })
  await repo.setDone(d.id, false)
  expect(await titles(repo, '2026-12-09')).toEqual(['A', 'B', 'D'])
})

test('spuntare in un giorno passato toglie le copie riportate nei giorni dopo', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  const a8 = await putEntry(db, A, '2026-12-08')
  const a9 = await putEntry(db, A, '2026-12-09', { since: '2026-12-08' })
  const undo = await repo.setDone(a8.id, true)
  expect((await db.entries.get(a9.id))?.deletedAt).toBe(NOW)
  expect(await titles(repo, '2026-12-09')).toEqual([])
  await undo()
  expect(await titles(repo, '2026-12-08')).toEqual(['A'])
  expect(await titles(repo, '2026-12-09')).toEqual(['A'])
})

test('riordino tra le non fatte', async () => {
  const { db, repo } = await freshRepo()
  const [A, B, C] = await Promise.all(['A', 'B', 'C'].map(t => putTask(db, t)))
  await putEntry(db, A, '2026-12-09', { position: 0 })
  await putEntry(db, B, '2026-12-09', { position: 1 })
  const c = await putEntry(db, C, '2026-12-09', { position: 2 })
  await repo.reorder('2026-12-09', c.id, 0)
  const view = await repo.dayEntries('2026-12-09')
  expect(view.map(v => [v.task.title, v.position])).toEqual([['C', 0], ['A', 1], ['B', 2]])
})

test('rimanda a Più avanti: via dalle giornate da oggi, la storia resta; annulla', async () => {
  const { db, repo } = await freshRepo()
  const B = await putTask(db, 'B')
  await putEntry(db, B, '2026-12-07', { done: true, doneAt: 1 })
  await putEntry(db, B, '2026-12-09')
  const undo = await repo.moveToLater(B.id, '2026-12-09')
  expect((await db.tasks.get(B.id))?.location).toBe('later')
  expect(await titles(repo, '2026-12-09')).toEqual([])
  expect(await titles(repo, '2026-12-07')).toEqual(['B✓'])
  await undo()
  expect((await db.tasks.get(B.id))?.location).toBe('day')
  expect(await titles(repo, '2026-12-09')).toEqual(['B'])
})

test('porta in oggi: in fondo alle non fatte, da oggi; annulla', async () => {
  const { db, repo } = await freshRepo()
  await putEntry(db, await putTask(db, 'A'), '2026-12-09')
  const T = await repo.addTask({ title: 'Tesina', categoryId: null, due: '2027-03-03' }, 'later')
  const undo = await repo.bringToday(T.id)
  const view = await repo.dayEntries('2026-12-09')
  expect(view.map(v => v.task.title)).toEqual(['A', 'Tesina'])
  expect(view[1]).toMatchObject({ since: '2026-12-09', done: false })
  expect((await db.tasks.get(T.id))?.location).toBe('day')
  await undo()
  expect(await titles(repo, '2026-12-09')).toEqual(['A'])
  expect((await repo.laterTasks()).map(t => t.title)).toEqual(['Tesina'])
})

test('elimina e annulla', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  await putEntry(db, A, '2026-12-09')
  const undo = await repo.deleteTask(A.id, '2026-12-09')
  expect((await db.tasks.get(A.id))?.deletedAt).toBe(NOW)
  expect(await titles(repo, '2026-12-09')).toEqual([])
  await undo()
  expect((await db.tasks.get(A.id))?.deletedAt).toBeNull()
  expect(await titles(repo, '2026-12-09')).toEqual(['A'])
})

test('nuova categoria: primo colore libero, poi a ciclo', async () => {
  const { repo } = await freshRepo()
  expect((await repo.addCategory('Sport')).colorIndex).toBe(4)
  for (const name of ['C5', 'C6', 'C7', 'C8']) await repo.addCategory(name)
  expect((await repo.addCategory('Nona')).colorIndex).toBe(1)
})

test('rinomina e cambia colore', async () => {
  const { repo } = await freshRepo()
  const [studio] = await repo.categories()
  await repo.renameCategory(studio.id, 'Scuola')
  await repo.setCategoryColor(studio.id, 5)
  expect((await repo.categories())[0]).toMatchObject({ name: 'Scuola', colorIndex: 5 })
})

test('eliminare una categoria in uso (Review Focus 5)', async () => {
  const { repo } = await freshRepo()
  const [studio] = await repo.categories()
  await repo.addTask({ title: 'Tesina', categoryId: studio.id, due: '2027-03-03' }, 'later')
  await repo.deleteCategory(studio.id)
  const t = (await repo.laterTasks()).find(x => x.title === 'Tesina')!
  expect(t.categoryId).toBeNull()
  expect((await repo.categories()).map(c => c.name)).toEqual(['Progetti', 'Distrazioni'])
  expect(groupLater(await repo.laterTasks(), await repo.categories()).at(-1)!.label).toBe('Senza categoria')
})

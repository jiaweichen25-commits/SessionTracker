import { SessionDb } from '../../src/db/schema'
import { createRepo, type Repo } from '../../src/db/repo'

let repo: Repo

beforeEach(async () => {
  repo = createRepo(new SessionDb('t-' + crypto.randomUUID()), () => new Date(2026, 11, 9, 10))
  await repo.ensureDefaults()
})

test('categorie predefinite, una volta sola', async () => {
  await repo.ensureDefaults()
  expect((await repo.categories()).map(c => [c.name, c.colorIndex])).toEqual([['Studio', 1], ['Progetti', 2], ['Distrazioni', 3]])
})

test('nuove task in fondo alle non fatte del giorno', async () => {
  const a = await repo.addTask({ title: 'A', categoryId: null, due: null }, { day: '2026-12-09' })
  await repo.addTask({ title: 'B', categoryId: null, due: null }, { day: '2026-12-09' })
  const v = await repo.dayEntries('2026-12-09')
  expect(v.map(e => e.task.title)).toEqual(['A', 'B'])
  expect(v[0]).toMatchObject({ done: false, since: '2026-12-09', carriedForward: false })
  expect(a.id).toMatch(/^[0-9a-f-]{36}$/)
})

test('Più avanti non crea voci del giorno', async () => {
  const t = await repo.addTask({ title: 'Tesina', categoryId: null, due: '2027-03-03' }, 'later')
  expect((await repo.laterTasks()).map(x => x.id)).toEqual([t.id])
  expect(await repo.dayEntries('2026-12-09')).toEqual([])
})

test('getTask legge una task, non una eliminata', async () => {
  const t = await repo.addTask({ title: 'Tesina', categoryId: null, due: null }, 'later')
  expect((await repo.getTask(t.id))?.title).toBe('Tesina')
  await repo.deleteTask(t.id, null)
  expect(await repo.getTask(t.id)).toBeUndefined()
})

/**
 * Controlla le basi del repository: categorie predefinite create una volta sola, nuove task in fondo
 * alle non fatte del giorno, task di Più avanti senza voci del giorno, e getTask che ignora le task eliminate.
 */
import { SessionDb } from '../../src/db/schema'
import { createRepo, type Repo } from '../../src/db/repo'

let repo: Repo

// Prima di ogni test, come freshRepo in helpers.ts: database nuovo e orologio fermo a mercoledì 9 dicembre 2026, ore 10.
beforeEach(async () => {
  repo = createRepo(new SessionDb('t-' + crypto.randomUUID()), () => new Date(2026, 11, 9, 10))
  await repo.ensureDefaults()
})

test('categorie predefinite, una volta sola', async () => {
  // beforeEach l'ha già chiamata: la seconda volta non deve aggiungere nulla
  await repo.ensureDefaults()
  expect((await repo.categories('task')).map(c => [c.name, c.colorIndex])).toEqual([['Studio', 1], ['Progetti', 2], ['Distrazioni', 3]])
})

test('nuove task in fondo alle non fatte del giorno', async () => {
  const a = await repo.addTask({ title: 'A', categoryId: null, due: null, important: false }, { day: '2026-12-09' })
  await repo.addTask({ title: 'B', categoryId: null, due: null, important: false }, { day: '2026-12-09' })
  const v = await repo.dayEntries('2026-12-09')
  expect(v.map(e => e.task.title)).toEqual(['A', 'B'])
  // since: il giorno in cui la task è comparsa; carriedForward: se è stata riportata a un giorno dopo
  expect(v[0]).toMatchObject({ done: false, since: '2026-12-09', carriedForward: false })
  // l'id è un UUID: 36 caratteri tra cifre esadecimali e trattini
  expect(a.id).toMatch(/^[0-9a-f-]{36}$/)
})

test('Più avanti non crea voci del giorno', async () => {
  const t = await repo.addTask({ title: 'Tesina', categoryId: null, due: '2027-03-03', important: false }, 'later')
  expect((await repo.laterTasks()).map(x => x.id)).toEqual([t.id])
  expect(await repo.dayEntries('2026-12-09')).toEqual([])
})

test('getTask legge una task, non una eliminata', async () => {
  const t = await repo.addTask({ title: 'Tesina', categoryId: null, due: null, important: false }, 'later')
  expect((await repo.getTask(t.id))?.title).toBe('Tesina')
  // null: nessun giorno da cui togliere voci, perché la task sta in Più avanti
  await repo.deleteTask(t.id, null)
  expect(await repo.getTask(t.id)).toBeUndefined()
})

import { freshRepo, putEntry, putTask } from './helpers'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 9, 10).getTime()

test('archivio: le giornate più vecchie delle tre tab, dalla più recente', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  for (const date of ['2026-12-01', '2026-12-05', '2026-12-07']) await putEntry(db, A, date, { done: true, doneAt: 1 })
  expect(await repo.archiveDays()).toEqual(['2026-12-05', '2026-12-01'])
})

test('cestino: task e note eliminate dalla più recente; il ripristino rimette anche le voci', async () => {
  const clock = { now: NOW - 2 * 3_600_000 }
  const { db, repo } = await freshRepo(() => new Date(clock.now))
  const A = await putTask(db, 'Relazione di laboratorio')
  await putEntry(db, A, '2026-12-09')
  const note = await repo.addNote('Ricordarsi di chiedere al prof la data della verifica di storia')
  await repo.deleteTask(A.id, '2026-12-09')
  clock.now = NOW - 3_600_000
  await repo.deleteNote(note.id)

  const items = await repo.trash()
  expect(items.map(i => [i.kind, i.label])).toEqual([
    ['note', 'Ricordarsi di chiedere al prof la data d…'],
    ['task', 'Relazione di laboratorio'],
  ])
  await repo.restore(items[1])
  expect((await repo.dayEntries('2026-12-09')).map(v => v.task.title)).toEqual(['Relazione di laboratorio'])
  expect((await repo.trash()).map(i => i.kind)).toEqual(['note'])
  expect(await db.tasks.get(A.id)).toMatchObject({ deletedAt: null })
})

test('dopo 30 giorni il cestino si svuota da solo', async () => {
  const clock = { now: NOW - 31 * DAY }
  const { db, repo } = await freshRepo(() => new Date(clock.now))
  const old = await repo.addTask({ title: 'Vecchia', categoryId: null, due: null }, 'later')
  await repo.deleteTask(old.id, null)
  clock.now = NOW - 29 * DAY
  const recent = await repo.addTask({ title: 'Recente', categoryId: null, due: null }, 'later')
  await repo.deleteTask(recent.id, null)
  clock.now = NOW
  expect(await repo.purgeTrash()).toBe(1)
  expect(await db.tasks.get(old.id)).toBeUndefined()
  expect((await repo.trash()).map(i => i.label)).toEqual(['Recente'])
})

test('elimina per sempre toglie la task e tutte le sue voci', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  await putEntry(db, A, '2026-12-01', { done: true, doneAt: 1 })
  await putEntry(db, A, '2026-12-09')
  await repo.deleteTask(A.id, '2026-12-09')
  await repo.deleteForever((await repo.trash())[0])
  expect(await db.tasks.get(A.id)).toBeUndefined()
  expect(await db.entries.where('taskId').equals(A.id).count()).toBe(0)
})

test("pulizia automatica dell'archivio: spenta di default, poi le giornate di oltre un mese finiscono nel cestino", async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  await putEntry(db, A, '2026-11-07', { done: true, doneAt: 1 })
  await putEntry(db, A, '2026-11-09', { done: true, doneAt: 1 })
  expect(await repo.applyArchiveAutoClean()).toBe(0)
  await repo.setSetting('archiveAutoClean', '1m')
  expect(await repo.applyArchiveAutoClean()).toBe(1)
  expect(await repo.archiveDays()).toEqual(['2026-11-09'])
  expect(await repo.trash()).toEqual([{ kind: 'day', id: '2026-11-07', label: 'Giornata di sabato 7 novembre', deletedAt: NOW }])
  await repo.restore((await repo.trash())[0])
  expect(await repo.archiveDays()).toEqual(['2026-11-09', '2026-11-07'])
})

test('note: dalla più recente, modifica, elimina con annulla', async () => {
  const clock = { now: NOW - 60_000 }
  const { repo } = await freshRepo(() => new Date(clock.now))
  const first = await repo.addNote('Prima')
  clock.now = NOW
  await repo.addNote('Seconda')
  await repo.updateNote(first.id, 'Prima, corretta')
  expect((await repo.notes()).map(n => n.text)).toEqual(['Seconda', 'Prima, corretta'])
  const undo = await repo.deleteNote(first.id)
  expect((await repo.notes()).map(n => n.text)).toEqual(['Seconda'])
  await undo()
  expect((await repo.notes()).map(n => n.text)).toEqual(['Seconda', 'Prima, corretta'])
})

test('archivio: riepilogo dei giorni con fatte e non fatte, in una sola lettura', async () => {
  const { db, repo } = await freshRepo()
  const [A, B, C, D] = await Promise.all(['A', 'B', 'C', 'D'].map(t => putTask(db, t)))
  const gone = await putTask(db, 'Eliminata', { deletedAt: 5 })
  for (const t of [A, B, C]) await putEntry(db, t, '2026-12-05', { done: true, doneAt: 1 })
  await putEntry(db, D, '2026-12-05')
  await putEntry(db, gone, '2026-12-05')
  await putEntry(db, A, '2026-12-01', { done: true, doneAt: 1 })
  await putEntry(db, A, '2026-12-07')
  expect(await repo.archiveSummary()).toEqual([
    { date: '2026-12-05', done: 3, open: 1 },
    { date: '2026-12-01', done: 1, open: 0 },
  ])
  expect((await repo.archiveSummary()).map(d => d.date)).toEqual(await repo.archiveDays())
})

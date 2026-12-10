import { carriedLabel } from '../../src/core/dates'
import { freshRepo, putEntry, putTask } from './helpers'

test('riporta da ieri, prima delle task già create oggi, e non lo rifà', async () => {
  const { db, repo } = await freshRepo()
  const [A, B, C, D, N] = await Promise.all(['A', 'B', 'C', 'D', 'N'].map(t => putTask(db, t, t === 'D' ? { location: 'later' } : {})))
  await putEntry(db, A, '2026-12-08', { position: 0 })
  await putEntry(db, B, '2026-12-08', { position: 1, done: true, doneAt: 1 })
  await putEntry(db, C, '2026-12-08', { position: 2, since: '2026-12-06' })
  await putEntry(db, D, '2026-12-08', { position: 3 })
  await putEntry(db, N, '2026-12-09', { position: 0 })

  expect(await repo.runRollover()).toBe(2)
  const today = await repo.dayEntries('2026-12-09')
  expect(today.map(v => v.task.title)).toEqual(['A', 'C', 'N'])
  expect(today.find(v => v.task.title === 'C')?.since).toBe('2026-12-06')
  expect(await repo.runRollover()).toBe(0)
  expect((await repo.dayEntries('2026-12-08')).find(v => v.task.title === 'A')?.carriedForward).toBe(true)
})

test('dopo settimane di assenza arriva dritto a oggi (Review Focus 2)', async () => {
  const { db, repo } = await freshRepo()
  await putEntry(db, await putTask(db, 'X'), '2026-10-30')
  await repo.runRollover()
  const [v] = await repo.dayEntries('2026-12-09')
  expect(v.task.title).toBe('X')
  expect(carriedLabel(v.since, '2026-12-09')).toBe('Da 40 giorni')
  expect(await repo.dayEntries('2026-11-15')).toEqual([])
})

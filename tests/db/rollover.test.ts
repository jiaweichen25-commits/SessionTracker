/**
 * Controlla il riporto sul database (runRollover): le task non fatte dell'ultimo giorno passano a oggi,
 * prima di quelle già create oggi, e una seconda chiamata nello stesso giorno non fa nulla.
 * Dopo settimane di assenza arrivano dritte a oggi, senza creare i giorni in mezzo (Review Focus 2).
 */
import { carriedLabel } from '../../src/core/dates'
import { freshRepo, putEntry, putTask } from './helpers'

test('riporta da ieri, prima delle task già create oggi, e non lo rifà', async () => {
  const { db, repo } = await freshRepo()
  // D è stata rimandata a Più avanti: la sua voce di ieri resta, ma non va riportata
  const [A, B, C, D, N] = await Promise.all(['A', 'B', 'C', 'D', 'N'].map(t => putTask(db, t, t === 'D' ? { location: 'later' } : {})))
  // ieri (8): A e D da fare, B fatta, C da fare e in lista dal 6; oggi (9): N, creata prima del riporto
  await putEntry(db, A, '2026-12-08', { position: 0 })
  await putEntry(db, B, '2026-12-08', { position: 1, done: true, doneAt: 1 })
  await putEntry(db, C, '2026-12-08', { position: 2, since: '2026-12-06' })
  await putEntry(db, D, '2026-12-08', { position: 3 })
  await putEntry(db, N, '2026-12-09', { position: 0 })

  // riporta A e C e le mette prima di N
  expect(await repo.runRollover()).toBe(2)
  const today = await repo.dayEntries('2026-12-09')
  expect(today.map(v => v.task.title)).toEqual(['A', 'C', 'N'])
  // C tiene il since del 6, quindi mostrerà "Da 3 giorni"
  expect(today.find(v => v.task.title === 'C')?.since).toBe('2026-12-06')
  // seconda chiamata nello stesso giorno: niente da riportare
  expect(await repo.runRollover()).toBe(0)
  // nel giorno di ieri A risulta riportata, perché ha una copia in un giorno dopo
  expect((await repo.dayEntries('2026-12-08')).find(v => v.task.title === 'A')?.carriedForward).toBe(true)
})

test('dopo settimane di assenza arriva dritto a oggi (Review Focus 2)', async () => {
  const { db, repo } = await freshRepo()
  // l'ultima voce è del 30 ottobre, da fare: poi l'app non è più stata aperta fino a oggi
  await putEntry(db, await putTask(db, 'X'), '2026-10-30')
  await repo.runRollover()
  const [v] = await repo.dayEntries('2026-12-09')
  expect(v.task.title).toBe('X')
  // since resta il 30 ottobre: fino al 9 dicembre sono 40 giorni
  expect(carriedLabel(v.since, '2026-12-09')).toBe('Da 40 giorni')
  // nessuna giornata creata in mezzo (qui si guarda il 15 novembre)
  expect(await repo.dayEntries('2026-11-15')).toEqual([])
})

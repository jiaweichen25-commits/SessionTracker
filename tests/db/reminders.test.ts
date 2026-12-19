/**
 * Controlla le letture e le scritture del repository per gli avvisi (spec 1.1 §7.4): reminderTasks dà una riga per
 * task, con «fatta» ricavata dalla voce più recente, e markReminded segna la scadenza avvisata senza contare come
 * una modifica dell'utente.
 */
import { freshRepo, putEntry, putTask } from './helpers'

test('Review Focus 4: una task riportata su tre giorni dà una sola ReminderTask, da fare', async () => {
  const { db, repo } = await freshRepo()
  const t = await putTask(db, 'Tesina', { important: true, due: '2026-12-11' })
  await putEntry(db, t, '2026-12-07')
  await putEntry(db, t, '2026-12-08', { since: '2026-12-07' })
  await putEntry(db, t, '2026-12-09', { since: '2026-12-07' })
  expect(await repo.reminderTasks()).toEqual([{ id: t.id, title: 'Tesina', due: '2026-12-11', important: true, done: false, remindedDue: null, remindedAt: null }])
})

test('fatta nel giorno più recente → done: true; in Più avanti → done: false', async () => {
  const { db, repo } = await freshRepo()
  const done = await putTask(db, 'Fatta')
  await putEntry(db, done, '2026-12-08')
  await putEntry(db, done, '2026-12-09', { done: true, doneAt: 1 })
  const later = await putTask(db, 'Più avanti', { location: 'later' })
  const byTitle = Object.fromEntries((await repo.reminderTasks()).map(r => [r.title, r.done]))
  expect(byTitle).toEqual({ Fatta: true, 'Più avanti': false })
  expect(later.location).toBe('later')
})

test('la voce eliminata non conta, e le task eliminate non ci sono', async () => {
  const { db, repo } = await freshRepo()
  // spuntata ieri: la copia di oggi è stata tolta (eliminata) dalla spunta
  const t = await putTask(db, 'Fatta ieri')
  await putEntry(db, t, '2026-12-08', { done: true, doneAt: 1 })
  await putEntry(db, t, '2026-12-09', { deletedAt: 1 })
  await putTask(db, 'Nel Cestino', { deletedAt: 1, location: 'later' })
  expect((await repo.reminderTasks()).map(r => [r.title, r.done])).toEqual([['Fatta ieri', true]])
})

test('markReminded scrive remindedDue e remindedAt e non cambia updatedAt', async () => {
  const { db, repo } = await freshRepo()
  const t = await putTask(db, 'Tesina', { important: true, due: '2026-12-11', updatedAt: 5 })
  await repo.markReminded([{ taskId: t.id, due: '2026-12-11', at: 1234 }])
  expect(await db.tasks.get(t.id)).toMatchObject({ remindedDue: '2026-12-11', remindedAt: 1234, updatedAt: 5 })
  expect((await repo.reminderTasks())[0]).toMatchObject({ remindedDue: '2026-12-11', remindedAt: 1234 })
})

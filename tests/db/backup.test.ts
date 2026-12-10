import { parseBackup, toJson } from '../../src/core/export/backup'
import { freshRepo, putEntry, putTask } from './helpers'

const NOW = new Date(2026, 11, 9, 10).getTime()

test('backup: andata e ritorno, sostituendo i dati che c\'erano', async () => {
  const { db, repo: repoA } = await freshRepo()
  await putEntry(db, await putTask(db, 'A'), '2026-12-08', { done: true, doneAt: 5 })
  await repoA.addTask({ title: 'Tesina', categoryId: null, due: '2027-03-03' }, 'later')
  await repoA.addNote('Una nota')
  await repoA.setSetting('archiveAutoClean', '3m')
  const { repo: repoB } = await freshRepo()
  await repoB.addTask({ title: 'Da sostituire', categoryId: null, due: null }, 'later')

  const data = await repoA.exportData()
  await repoB.importData(parseBackup(toJson(data)))
  expect({ ...(await repoB.exportData()), exportedAt: 0 }).toEqual({ ...data, exportedAt: 0 })
})

test('file sbagliati rifiutati, dati intatti (Review Focus 3)', async () => {
  const { repo } = await freshRepo()
  await repo.addTask({ title: 'Tesina', categoryId: null, due: null }, 'later')
  const before = (await repo.exportData()).tasks.length
  expect(() => parseBackup('{')).toThrow('Il file è danneggiato.')
  expect(() => parseBackup('{"app":"Altro"}')).toThrow('Questo file non è un backup di SessionTracker.')
  expect(() => parseBackup('42')).toThrow('Questo file non è un backup di SessionTracker.')
  expect(() => parseBackup(JSON.stringify({ app: 'SessionTracker', schemaVersion: 2 }))).toThrow('più nuova')
  expect(() => parseBackup(JSON.stringify({ app: 'SessionTracker', schemaVersion: 1, tasks: [] }))).toThrow('Il file è danneggiato.')
  expect((await repo.exportData()).tasks.length).toBe(before)
})

test('segna la data dell\'ultimo backup', async () => {
  const { repo } = await freshRepo()
  expect(await repo.getSetting<number | null>('lastBackupAt', null)).toBeNull()
  await repo.markBackup()
  expect(await repo.getSetting<number | null>('lastBackupAt', null)).toBe(NOW)
})

/**
 * Controlla il backup in JSON: esportato da un database e importato in un altro, sostituisce
 * tutti i dati, che arrivano identici. Un file sbagliato (JSON rotto, di un'altra app, di una versione
 * più nuova o con tabelle mancanti) è rifiutato con un messaggio chiaro e i dati restano intatti (Review Focus 3).
 */
import { type BackupData, parseBackup, SCHEMA_VERSION, toJson } from '../../src/core/export/backup'
import { audioRow, docRow, freshRepo, imageRow, putEntry, putImageRow, putTask, videoRow } from './helpers'

// l'ora dell'orologio di freshRepo (9 dicembre 2026, 10:00) in millisecondi
const NOW = new Date(2026, 11, 9, 10).getTime()

test('backup: andata e ritorno, sostituendo i dati che c\'erano', async () => {
  // database A con un po' di tutto: una task fatta ieri, una in Più avanti, una nota, un'impostazione
  const { db, repo: repoA } = await freshRepo()
  await putEntry(db, await putTask(db, 'A'), '2026-12-08', { done: true, doneAt: 5 })
  await repoA.addTask({ title: 'Tesina', categoryId: null, due: '2027-03-03', important: false }, 'later')
  await repoA.addNote({ title: '', text: 'Una nota', categoryId: null, reserved: false })
  await repoA.setSetting('archiveAutoClean', '3m')
  // database B con una task che l'import deve cancellare
  const { repo: repoB } = await freshRepo()
  await repoB.addTask({ title: 'Da sostituire', categoryId: null, due: null, important: false }, 'later')

  const data = await repoA.exportData()
  // da A a B passando per il testo JSON, come con un file vero
  await repoB.importData(parseBackup(toJson(data)))
  // exportedAt dice solo quando è stato fatto l'export: nel confronto si azzera
  expect({ ...(await repoB.exportData()), exportedAt: 0 }).toEqual({ ...data, exportedAt: 0 })
})

test('file sbagliati rifiutati, dati intatti (Review Focus 3)', async () => {
  const { repo } = await freshRepo()
  await repo.addTask({ title: 'Tesina', categoryId: null, due: null, important: false }, 'later')
  const before = (await repo.exportData()).tasks.length
  // nell'ordine: JSON rotto, un'altra app, un numero invece di un oggetto, una versione più nuova, tabelle mancanti
  expect(() => parseBackup('{')).toThrow('Il file è danneggiato.')
  expect(() => parseBackup('{"app":"Altro"}')).toThrow('Questo file non è un backup di SessionTracker.')
  expect(() => parseBackup('42')).toThrow('Questo file non è un backup di SessionTracker.')
  expect(() => parseBackup(JSON.stringify({ app: 'SessionTracker', schemaVersion: 10 }))).toThrow("Questo backup viene da una versione più nuova dell'app.")
  expect(() => parseBackup(JSON.stringify({ app: 'SessionTracker', schemaVersion: 1, tasks: [] }))).toThrow('Il file è danneggiato.')
  // il database non è cambiato
  expect((await repo.exportData()).tasks.length).toBe(before)
})

test('segna la data dell\'ultimo backup', async () => {
  const { repo } = await freshRepo()
  expect(await repo.getSetting<number | null>('lastBackupAt', null)).toBeNull()
  await repo.markBackup()
  expect(await repo.getSetting<number | null>('lastBackupAt', null)).toBe(NOW)
})

test('un backup che passa i controlli ma non si può scrivere non cambia nulla', async () => {
  const { repo } = await freshRepo()
  await repo.addTask({ title: 'Tesina', categoryId: null, due: null, important: false }, 'later')
  const before = await repo.exportData()
  // due task con lo stesso id: parseBackup non guarda i record, la scrittura invece fallisce
  const broken = { ...before, tasks: [...before.tasks, ...before.tasks] }
  await expect(repo.importData(parseBackup(toJson(broken)))).rejects.toThrow()
  expect({ ...(await repo.exportData()), exportedAt: 0 }).toEqual({ ...before, exportedAt: 0 })
})

test('un backup della v1 si importa: note e categorie, anche nel Cestino, prendono i valori nuovi (Review Focus 4)', async () => {
  const { repo } = await freshRepo()
  const v1 = {
    app: 'SessionTracker', schemaVersion: 1, exportedAt: 1,
    categories: [
      { id: 'c1', name: 'Studio', colorIndex: 1, order: 0, createdAt: 1, updatedAt: 1, deletedAt: null },
      { id: 'c2', name: 'Vecchia', colorIndex: 4, order: 1, createdAt: 1, updatedAt: 2, deletedAt: 2 },
    ],
    tasks: [], entries: [], settings: [],
    notes: [{ id: 'n1', text: 'Nel Cestino', createdAt: 1, updatedAt: 2, deletedAt: new Date(2026, 11, 8).getTime() }],
  }
  const data = parseBackup(JSON.stringify(v1))
  expect(data.schemaVersion).toBe(9)
  expect(data.categories[1]).toMatchObject({ kind: 'task', shape: 'star', deletedAt: 2 })
  await repo.importData(data)
  expect((await repo.categories('task')).map(c => [c.name, c.kind, c.shape])).toEqual([['Studio', 'task', 'star']])
  const [item] = await repo.trash()
  expect(item).toMatchObject({ kind: 'note', label: 'Nel Cestino' })
  await repo.restore(item)
  expect((await repo.notes())[0]).toMatchObject({ title: '', categoryId: null, reserved: false, preview: 'Nel Cestino' })
})

test('Review Focus 5: un backup della 1.0 (schema 2) si importa con important false, senza dndPromptShown', async () => {
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  const v2 = {
    app: 'SessionTracker', schemaVersion: 2, exportedAt: 1,
    categories: [], entries: [], notes: [],
    tasks: [{ id: 't1', title: 'Slide', categoryId: null, due: '2026-12-11', location: 'day', ...stamp }],
    settings: [{ key: 'reminderTime', value: '08:00' }, { key: 'dndPromptShown', value: true }],
  }
  const data = parseBackup(JSON.stringify(v2))
  expect(data.schemaVersion).toBe(9)
  expect(data.tasks[0]).toEqual({ ...v2.tasks[0], important: false, remindedDue: null, remindedAt: null })
  // reminderTime viaggia con il backup, dndPromptShown no: su un altro telefono il dialog deve ricomparire
  expect(data.settings).toEqual([{ key: 'reminderTime', value: '08:00' }])
})

test('Review Focus 5: anche un backup 3 non porta dndPromptShown all\'import', async () => {
  const data = parseBackup(JSON.stringify({
    app: 'SessionTracker', schemaVersion: 3, exportedAt: 1, categories: [], tasks: [], entries: [], notes: [],
    settings: [{ key: 'dndPromptShown', value: true }],
  }))
  expect(data.settings).toEqual([])
})

test('Review Focus 5: l\'export non porta dndPromptShown', async () => {
  const { repo } = await freshRepo()
  await repo.setSetting('dndPromptShown', true)
  await repo.setSetting('reminderTime', '08:00')
  const keys = (await repo.exportData()).settings.map(s => s.key)
  expect(keys).toContain('reminderTime')
  expect(keys).not.toContain('dndPromptShown')
})

test('una task importante va e torna con il backup', async () => {
  const { repo: a } = await freshRepo()
  await a.addTask({ title: 'Tesina', categoryId: null, due: '2026-12-11', important: true }, 'later')
  const { repo: b } = await freshRepo()
  await b.importData(parseBackup(toJson(await a.exportData())))
  expect((await b.laterTasks())[0]).toMatchObject({ important: true, remindedDue: null, remindedAt: null })
})

// un backup vuoto della versione corrente, da cui partono i test dell'import
const emptyBackup: BackupData = { app: 'SessionTracker', schemaVersion: SCHEMA_VERSION, exportedAt: 1, categories: [], tasks: [], entries: [], notes: [], documents: [], settings: [] }

test('un backup 3 si importa con documents vuoto', () => {
  const parsed = parseBackup(JSON.stringify({ app: 'SessionTracker', schemaVersion: 3, exportedAt: 1, categories: [], tasks: [], entries: [], notes: [], settings: [] }))
  expect(parsed.schemaVersion).toBe(9)
  expect(parsed.documents).toEqual([])
})

test('un backup conserva le schede dei PDF', () => {
  const doc = docRow({ id: 'd1', name: 'Reti — lezione 4', fileName: 'd1.pdf' })
  const parsed = parseBackup(JSON.stringify({ ...emptyBackup, documents: [doc] }))
  expect(parsed.documents).toHaveLength(1)
  expect(parsed.documents[0]).toMatchObject({ id: 'd1', name: 'Reti — lezione 4', fileName: 'd1.pdf' })
})

test('un backup senza la tabella documents è danneggiato', () => {
  const { documents: _, ...senzaDocuments } = emptyBackup
  expect(() => parseBackup(JSON.stringify(senzaDocuments))).toThrow('Il file è danneggiato.')
})

test('importData restituisce i file rimasti senza scheda', async () => {
  const { repo, db } = await freshRepo()
  await db.documents.add(docRow({ id: 'vecchio', fileName: 'vecchio.pdf' }))
  const orfani = await repo.importData({ ...emptyBackup, documents: [docRow({ id: 'nuovo', fileName: 'nuovo.pdf' })] })
  expect(orfani).toEqual(['vecchio.pdf'])
})

test('importData non segnala come orfano un file che il backup nomina ancora', async () => {
  const { repo, db } = await freshRepo()
  await db.documents.add(docRow({ id: 'a', fileName: 'a.pdf' }))
  const orfani = await repo.importData({ ...emptyBackup, documents: [docRow({ id: 'a', fileName: 'a.pdf' })] })
  expect(orfani).toEqual([])
})

test('una scheda di PDF va e torna con il backup', async () => {
  const { repo: a, db: dbA } = await freshRepo()
  await dbA.documents.add(docRow({ id: 'd1', name: 'Reti — lezione 4', fileName: 'd1.pdf', lastPage: 7 }))
  const { repo: b } = await freshRepo()
  await b.importData(parseBackup(toJson(await a.exportData())))
  expect((await b.exportData()).documents[0]).toMatchObject({ id: 'd1', name: 'Reti — lezione 4', fileName: 'd1.pdf', lastPage: 7 })
})

test('un backup 4 si importa con i suoi PDF', () => {
  const parsed = parseBackup(JSON.stringify({ ...emptyBackup, schemaVersion: 4, documents: [docRow({ id: 'd1' })] }))
  expect(parsed.schemaVersion).toBe(9)
  expect(parsed.documents[0]).toMatchObject({ id: 'd1', kind: 'pdf', pageCount: 32 })
})

test('un\'immagine va e torna con la sua anteprima', async () => {
  const { repo: a, db } = await freshRepo()
  const img = await putImageRow(db, { id: 'i1' })
  const { repo: b } = await freshRepo()
  await b.importData(parseBackup(toJson(await a.exportData())))
  expect((await b.exportData()).documents).toEqual([img])
})

test('filesLostBy dice i file che il backup non conosce, senza toccare niente', async () => {
  const { repo, db } = await freshRepo()
  await putImageRow(db, { id: 'vecchia', fileName: 'vecchia.png' })
  await putImageRow(db, { id: 'nuova', fileName: 'nuova.png' })
  expect(await repo.filesLostBy({ ...emptyBackup, documents: [imageRow({ id: 'vecchia', fileName: 'vecchia.png' })] })).toEqual(['nuova.png'])
  expect(await repo.documents('image')).toHaveLength(2)
})

test('un documento nel Cestino del backup riparte da 30 giorni interi', async () => {
  // eliminato, messo nel backup, ripristinato: reimportando quel backup dopo più di un mese, la pulizia subito dopo
  // l'import ne cancellerebbe il file (spec §8)
  const { repo } = await freshRepo()
  const vecchio = NOW - 40 * 86_400_000
  await repo.importData({ ...emptyBackup, documents: [imageRow({ id: 'i1', fileName: 'i1.png', deletedAt: vecchio }), docRow({ id: 'd1', fileName: 'd1.pdf', deletedAt: vecchio })] })
  expect((await repo.purgeTrash()).fileNames).toEqual([])
  expect((await repo.trash()).map(i => i.deletedAt)).toEqual([NOW, NOW])
})

test('un audio va e torna con il suo punto e la sua velocità', async () => {
  const { repo: a, db } = await freshRepo()
  const doc = audioRow({ id: 'a1', durationMs: 1_128_000, lastPositionMs: 320_000, speed: 1.25 })
  await db.documents.add(doc)
  const { repo: b } = await freshRepo()
  await b.importData(parseBackup(toJson(await a.exportData())))
  expect((await b.exportData()).documents).toEqual([doc])
})

test('le immagini di un backup 5 non prendono i campi dei PDF', () => {
  const img = imageRow({ id: 'i1' })
  const parsed = parseBackup(JSON.stringify({ ...emptyBackup, schemaVersion: 5, documents: [img, docRow({ id: 'd1', lastPage: 7 })] }))
  expect(parsed.schemaVersion).toBe(9)
  expect(parsed.documents[0]).toEqual(img)
  expect(parsed.documents[1]).toMatchObject({ kind: 'pdf', lastPage: 7 })
})

test('un backup 6 si importa con le categorie dei media divise per sezione', async () => {
  const { repo } = await freshRepo()
  const old = {
    ...emptyBackup,
    schemaVersion: 6,
    categories: [{ id: 'reti', name: 'Reti', kind: 'media', colorIndex: 2, shape: 'square', order: 0, createdAt: 1, updatedAt: 1, deletedAt: null }],
    documents: [docRow({ id: 'p', categoryId: 'reti' }), audioRow({ id: 'a', categoryId: 'reti' })],
  }
  await repo.importData(parseBackup(JSON.stringify(old)))
  for (const kind of ['pdf', 'audio'] as const) {
    const [category] = await repo.categories(kind)
    expect(category.name).toBe('Reti')
    expect(await repo.documents(kind, category.id)).toHaveLength(1)
  }
  expect(await repo.categories('image')).toEqual([])
})

test('un backup 7 si legge: i file non sono riservati', () => {
  const { reserved: _, ...old } = docRow({ id: 'd1', lastPage: 7 })
  const parsed = parseBackup(JSON.stringify({ ...emptyBackup, schemaVersion: 7, documents: [old] }))
  expect(parsed.schemaVersion).toBe(9)
  expect(parsed.documents).toEqual([{ ...old, reserved: false }])
})

test('il backup 8 porta «Riservata»', async () => {
  const { repo: a, db } = await freshRepo()
  const img = await putImageRow(db, { id: 'i1', reserved: true })
  const { repo: b } = await freshRepo()
  await b.importData(parseBackup(toJson(await a.exportData())))
  expect((await b.exportData()).documents).toEqual([img])
})

test('importare un backup vecchio non toglie la protezione ai file che sul telefono sono riservati', async () => {
  const { repo, db } = await freshRepo()
  await db.documents.bulkAdd([
    docRow({ id: 'd1', fileName: 'd1.pdf', reserved: true }),
    docRow({ id: 'd2', fileName: 'd2.pdf', reserved: true, deletedAt: 5 }),
    docRow({ id: 'd3', fileName: 'd3.pdf' }),
  ])
  await repo.importData({ ...emptyBackup, documents: ['d1', 'd2', 'd3'].map(id => docRow({ id, fileName: `${id}.pdf` })) })
  expect((await db.documents.toArray()).map(d => [d.id, d.reserved])).toEqual([['d1', true], ['d2', true], ['d3', false]])
})

test('il backup 9 porta un video con anteprima, punto e velocità', async () => {
  const { repo: a, db } = await freshRepo()
  const doc = videoRow({ id: 'v1', lastPositionMs: 320_000, speed: 1.5, reserved: true })
  await db.documents.add(doc)
  const { repo: b } = await freshRepo()
  await b.importData(parseBackup(toJson(await a.exportData())))
  expect((await b.exportData()).documents).toEqual([doc])
})

test('un backup 8 si legge uguale: file riservati e categorie non cambiano', () => {
  const documents = [docRow({ id: 'd1', categoryId: 'c' }), audioRow({ id: 'a1', reserved: true })]
  const categories = [{ id: 'c', name: 'Reti', kind: 'pdf', colorIndex: 2, shape: 'square', order: 0, createdAt: 1, updatedAt: 1, deletedAt: null }]
  const parsed = parseBackup(JSON.stringify({ ...emptyBackup, schemaVersion: 8, categories, documents }))
  expect(parsed.schemaVersion).toBe(9)
  expect(parsed.documents).toEqual(documents)
  expect(parsed.categories).toEqual(categories)
})

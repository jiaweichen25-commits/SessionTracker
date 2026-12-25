/**
 * L'aggiornamento del database dalla versione 1 alla 2 (spec note-categorie-icone §8).
 * Un database scritto dalla v1 dell'app, già sul telefono, si apre con lo schema nuovo: categorie e note prendono
 * i valori nuovi (tipo, forma, titolo, categoria, riservata) e il resto non cambia.
 */
import Dexie from 'dexie'
import { SessionDb } from '../../src/db/schema'
import { createRepo } from '../../src/db/repo'
import { audioRow, docRow, freshRepo, imageRow } from './helpers'

test('aggiornare dalla v1: categorie e note prendono i valori nuovi, il resto non cambia', async () => {
  const name = 't-' + crypto.randomUUID()
  // Lo schema della v1, come è sul telefono prima dell'aggiornamento.
  const old = new Dexie(name)
  old.version(1).stores({ categories: 'id, order', tasks: 'id, location, categoryId', entries: 'id, date, taskId', notes: 'id, createdAt', settings: 'key' })
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  await old.table('categories').add({ id: 'c1', name: 'Studio', colorIndex: 1, order: 0, ...stamp })
  await old.table('notes').bulkAdd([
    { id: 'n1', text: 'Idea per la tesina', ...stamp },
    { id: 'n2', text: 'Nel Cestino', createdAt: 2, updatedAt: 3, deletedAt: 3 },
  ])
  await old.table('tasks').add({ id: 't1', title: 'Slide', categoryId: 'c1', due: null, location: 'day', ...stamp })
  old.close()

  const db = new SessionDb(name)
  expect(await db.categories.get('c1')).toEqual({ id: 'c1', name: 'Studio', colorIndex: 1, order: 0, kind: 'task', shape: 'star', ...stamp })
  expect(await db.notes.get('n1')).toEqual({ id: 'n1', text: 'Idea per la tesina', title: '', categoryId: null, reserved: false, ...stamp })
  // anche le note nel Cestino si aggiornano, e restano nel Cestino
  expect(await db.notes.get('n2')).toMatchObject({ deletedAt: 3, title: '', reserved: false })
  expect(await db.tasks.get('t1')).toMatchObject({ categoryId: 'c1' })
  // il nuovo indice sul tipo funziona
  expect(await db.categories.where('kind').equals('task').count()).toBe(1)
})

test('aggiornare dalla 2 alla 3: le task prendono important false e remindedDue null', async () => {
  const name = 't-' + crypto.randomUUID()
  // Lo schema della versione 2 (note, categorie e icone), come è sul telefono con la 1.0.
  const old = new Dexie(name)
  old.version(2).stores({ categories: 'id, order, kind', tasks: 'id, location, categoryId', entries: 'id, date, taskId', notes: 'id, createdAt, categoryId', settings: 'key' })
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  await old.table('tasks').bulkAdd([
    { id: 't1', title: 'Slide', categoryId: null, due: '2026-12-11', location: 'day', ...stamp },
    { id: 't2', title: 'Nel Cestino', categoryId: null, due: null, location: 'later', createdAt: 1, updatedAt: 2, deletedAt: 2 },
  ])
  old.close()

  const db = new SessionDb(name)
  expect(await db.tasks.get('t1')).toEqual({ id: 't1', title: 'Slide', categoryId: null, due: '2026-12-11', location: 'day', important: false, remindedDue: null, remindedAt: null, ...stamp })
  expect(await db.tasks.get('t2')).toMatchObject({ important: false, remindedDue: null, remindedAt: null, deletedAt: 2 })
})

test('un database nuovo crea le predefinite come categorie delle task, con la stella', async () => {
  const { db } = await freshRepo()
  expect((await db.categories.orderBy('order').toArray()).map(c => [c.name, c.kind, c.shape])).toEqual([
    ['Studio', 'task', 'star'],
    ['Progetti', 'task', 'star'],
    ['Distrazioni', 'task', 'star'],
  ])
})

test('aggiornare dalla 3: nasce la tabella documents, vuota, e le categorie non cambiano', async () => {
  const name = 't-' + crypto.randomUUID()
  // Lo schema della versione 3 (categorie speciali e avvisi), come è sul telefono con la 1.1 prima parte.
  const old = new Dexie(name)
  old.version(3).stores({ categories: 'id, order, kind', tasks: 'id, location, categoryId', entries: 'id, date, taskId', notes: 'id, createdAt, categoryId', settings: 'key' })
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  await old.table('categories').add({ id: 'c1', name: 'Appunti', colorIndex: 4, order: 0, kind: 'note', shape: 'circle', ...stamp })
  old.close()

  const db = new SessionDb(name)
  expect(db.verno).toBe(6)
  expect(await db.documents.count()).toBe(0)
  // le categorie hanno già il loro kind: l'aggiornamento non le tocca
  expect(await db.categories.get('c1')).toEqual({ id: 'c1', name: 'Appunti', colorIndex: 4, order: 0, kind: 'note', shape: 'circle', ...stamp })
})

test('un database nuovo ha la tabella documents, vuota', async () => {
  const { db } = await freshRepo()
  expect(db.verno).toBe(6)
  expect(await db.documents.count()).toBe(0)
})

test('aggiornare dalla 4: le categorie dei media si dividono tra Leggere, Immagini e Audio', async () => {
  const name = 't-' + crypto.randomUUID()
  // Lo schema della versione 4 (Leggere, Immagini e la prima prova di Audio), con un elenco solo per i media.
  const old = new Dexie(name)
  old.version(4).stores({ categories: 'id, order, kind', tasks: 'id, location, categoryId', entries: 'id, date, taskId', notes: 'id, createdAt, categoryId', documents: 'id, createdAt, categoryId, kind', settings: 'key' })
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  await old.table('categories').bulkAdd([
    { id: 'studio', name: 'Studio', colorIndex: 1, order: 0, kind: 'task', shape: 'star', ...stamp },
    { id: 'reti', name: 'Reti', colorIndex: 2, order: 0, kind: 'media', shape: 'square', ...stamp },
  ])
  const pdf = docRow({ id: 'p', categoryId: 'reti' })
  const audio = audioRow({ id: 'a', categoryId: 'reti', lastPositionMs: 5000 })
  await old.table('documents').bulkAdd([pdf, audio])
  old.close()

  const db = new SessionDb(name)
  const repo = createRepo(db, () => new Date(2026, 11, 9, 10))
  expect((await repo.categories('task')).map(c => c.id)).toEqual(['studio'])
  expect(await repo.categories('pdf')).toMatchObject([{ id: 'reti', name: 'Reti', colorIndex: 2, shape: 'square' }])
  expect(await repo.categories('image')).toEqual([])
  const [forAudio] = await repo.categories('audio')
  expect(forAudio).toMatchObject({ name: 'Reti', colorIndex: 2, shape: 'square' })
  expect(await db.documents.get('p')).toEqual(pdf)
  expect(await db.documents.get('a')).toEqual({ ...audio, categoryId: forAudio.id })
})

test('aggiornare dalla 5: i file già presenti non sono riservati, il resto non cambia', async () => {
  const name = 't-' + crypto.randomUUID()
  // Lo schema della versione 5 (Audio), come è sul telefono prima di «Riservata» nei file.
  const old = new Dexie(name)
  old.version(5).stores({ categories: 'id, order, kind', tasks: 'id, location, categoryId', entries: 'id, date, taskId', notes: 'id, createdAt, categoryId', documents: 'id, createdAt, categoryId, kind', settings: 'key' })
  const present = [docRow({ id: 'p', lastPage: 7 }), imageRow({ id: 'i' }), audioRow({ id: 'a', lastPositionMs: 5000, deletedAt: 9 })]
  await old.table('documents').bulkAdd(present.map(({ reserved: _, ...before }) => before))
  old.close()

  const db = new SessionDb(name)
  for (const doc of present) expect(await db.documents.get(doc.id)).toEqual({ ...doc, reserved: false })
})

test('un database 6 con dati, com\'è sul telefono prima di «Video», resta identico', async () => {
  const name = 't-' + crypto.randomUUID()
  const old = new Dexie(name)
  old.version(6).stores({ categories: 'id, order, kind', tasks: 'id, location, categoryId', entries: 'id, date, taskId', notes: 'id, createdAt, categoryId', documents: 'id, createdAt, categoryId, kind', settings: 'key' })
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  const categories = [{ id: 'c', name: 'Podcast', colorIndex: 2, order: 0, kind: 'audio', shape: 'star', ...stamp }]
  const documents = [docRow({ id: 'p', lastPage: 7 }), imageRow({ id: 'i', reserved: true }), audioRow({ id: 'a', categoryId: 'c', lastPositionMs: 5000 })]
  await old.table('categories').bulkAdd(categories)
  await old.table('documents').bulkAdd(documents)
  old.close()

  const db = new SessionDb(name)
  expect(await db.categories.toArray()).toEqual(categories)
  expect(db.verno).toBe(6)
  for (const doc of documents) expect(await db.documents.get(doc.id)).toEqual(doc)
})

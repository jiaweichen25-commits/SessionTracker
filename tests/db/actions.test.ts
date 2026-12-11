/**
 * Controlla le azioni sulle task, ognuna con il suo Annulla: spunta e tolta spunta, riordino,
 * Rimanda a Più avanti, Porta in oggi ed Elimina. Poi le categorie: colore di una categoria nuova, rinomina e cambio colore,
 * ed eliminazione di una categoria in uso, le cui task restano senza categoria (Review Focus 5).
 */
import { groupLater } from '../../src/core/later'
import type { Repo } from '../../src/db/repo'
import { freshRepo, putEntry, putTask } from './helpers'

// l'ora dell'orologio di freshRepo (9 dicembre 2026, 10:00) in millisecondi: le azioni la scrivono in doneAt e deletedAt
const NOW = new Date(2026, 11, 9, 10).getTime()
// la lista di un giorno come la vede l'utente, in ordine: il titolo, con ✓ se la task è fatta
const titles = async (repo: Repo, date: string) => (await repo.dayEntries(date)).map(v => `${v.task.title}${v.done ? '✓' : ''}`)

test('spuntata va in cima alle fatte; annulla la rimette al suo posto', async () => {
  const { db, repo } = await freshRepo()
  const [A, B, D] = await Promise.all(['A', 'B', 'D'].map(t => putTask(db, t)))
  // oggi: A e B da fare, D già fatta (doneAt 1, molto prima di adesso)
  const a = await putEntry(db, A, '2026-12-09', { position: 0 })
  await putEntry(db, B, '2026-12-09', { position: 1 })
  await putEntry(db, D, '2026-12-09', { position: 2, done: true, doneAt: 1 })
  const undo = await repo.setDone(a.id, true)
  // A, appena spuntata, sta sopra D, spuntata prima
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
  // D è fatta e ha ancora position 0, come A: togliendo la spunta non deve tornare lì
  const d = await putEntry(db, D, '2026-12-09', { position: 0, done: true, doneAt: 1 })
  await repo.setDone(d.id, false)
  expect(await titles(repo, '2026-12-09')).toEqual(['A', 'B', 'D'])
})

test('spuntare in un giorno passato toglie le copie riportate nei giorni dopo', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  // A da fare ieri (8) e riportata a oggi (9): la copia di oggi tiene since all'8
  const a8 = await putEntry(db, A, '2026-12-08')
  const a9 = await putEntry(db, A, '2026-12-09', { since: '2026-12-08' })
  // spuntata ieri: la copia di oggi viene eliminata (deletedAt = adesso)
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
  // C, terza, passa in cima; le posizioni tornano 0, 1, 2
  await repo.reorder('2026-12-09', c.id, 0)
  const view = await repo.dayEntries('2026-12-09')
  expect(view.map(v => [v.task.title, v.position])).toEqual([['C', 0], ['A', 1], ['B', 2]])
})

test('rimanda a Più avanti: via dalle giornate da oggi, la storia resta; annulla', async () => {
  const { db, repo } = await freshRepo()
  const B = await putTask(db, 'B')
  // B fatta lunedì 7 e da fare oggi
  await putEntry(db, B, '2026-12-07', { done: true, doneAt: 1 })
  await putEntry(db, B, '2026-12-09')
  const undo = await repo.moveToLater(B.id, '2026-12-09')
  expect((await db.tasks.get(B.id))?.location).toBe('later')
  expect(await titles(repo, '2026-12-09')).toEqual([])
  // la voce fatta del 7 resta come storia
  expect(await titles(repo, '2026-12-07')).toEqual(['B✓'])
  await undo()
  expect((await db.tasks.get(B.id))?.location).toBe('day')
  expect(await titles(repo, '2026-12-09')).toEqual(['B'])
})

test('porta in oggi: in fondo alle non fatte, da oggi; annulla', async () => {
  const { db, repo } = await freshRepo()
  // A è già in oggi; Tesina sta in Più avanti
  await putEntry(db, await putTask(db, 'A'), '2026-12-09')
  const T = await repo.addTask({ title: 'Tesina', categoryId: null, due: '2027-03-03' }, 'later')
  const undo = await repo.bringToday(T.id)
  const view = await repo.dayEntries('2026-12-09')
  expect(view.map(v => v.task.title)).toEqual(['A', 'Tesina'])
  // since è oggi: per il riporto la task comincia adesso
  expect(view[1]).toMatchObject({ since: '2026-12-09', done: false })
  expect((await db.tasks.get(T.id))?.location).toBe('day')
  await undo()
  expect(await titles(repo, '2026-12-09')).toEqual(['A'])
  expect((await repo.laterTasks()).map(t => t.title)).toEqual(['Tesina'])
})

test('Porta in oggi toccato due volte (doppio tocco) mette la task in oggi una volta sola', async () => {
  const { repo } = await freshRepo()
  const T = await repo.addTask({ title: 'Tesina', categoryId: null, due: null }, 'later')
  const undoFirst = await repo.bringToday(T.id)
  const undoSecond = await repo.bringToday(T.id)
  expect(await titles(repo, '2026-12-09')).toEqual(['Tesina'])
  // il secondo tocco non ha fatto niente, quindi neanche il suo Annulla
  await undoSecond()
  expect(await titles(repo, '2026-12-09')).toEqual(['Tesina'])
  await undoFirst()
  expect(await titles(repo, '2026-12-09')).toEqual([])
  expect((await repo.laterTasks()).map(t => t.title)).toEqual(['Tesina'])
})

test('togliere la spunta in un giorno passato riporta la task anche in oggi; annulla la toglie', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  // ieri A era da fare e il riporto l'ha già portata in oggi
  const a8 = await putEntry(db, A, '2026-12-08')
  await putEntry(db, A, '2026-12-09', { since: '2026-12-08' })
  // spuntata ieri: la copia di oggi sparisce
  await repo.setDone(a8.id, true)
  expect(await titles(repo, '2026-12-09')).toEqual([])
  // poi l'utente si accorge che non era fatta davvero
  const undo = await repo.setDone(a8.id, false)
  expect(await titles(repo, '2026-12-08')).toEqual(['A'])
  const today = await repo.dayEntries('2026-12-09')
  expect(today.map(v => v.task.title)).toEqual(['A'])
  // l'etichetta del riporto conta da quando la task è comparsa
  expect(today[0]).toMatchObject({ since: '2026-12-08', done: false })
  await undo()
  expect(await titles(repo, '2026-12-08')).toEqual(['A✓'])
  expect(await titles(repo, '2026-12-09')).toEqual([])
})

test('togliere la spunta in un giorno passato a una task ora in Più avanti la lascia in Più avanti', async () => {
  const { db, repo } = await freshRepo()
  const L = await putTask(db, 'L', { location: 'later' })
  const l8 = await putEntry(db, L, '2026-12-08', { done: true, doneAt: 1 })
  await repo.setDone(l8.id, false)
  expect(await titles(repo, '2026-12-09')).toEqual([])
  expect((await repo.laterTasks()).map(t => t.title)).toEqual(['L'])
})

test('una task da fare aggiunta in un giorno passato arriva anche in oggi', async () => {
  const { repo } = await freshRepo()
  await repo.addTask({ title: 'Dimenticata', categoryId: null, due: null }, { day: '2026-12-08' })
  expect(await titles(repo, '2026-12-08')).toEqual(['Dimenticata'])
  const today = await repo.dayEntries('2026-12-09')
  expect(today.map(v => v.task.title)).toEqual(['Dimenticata'])
  expect(today[0]).toMatchObject({ since: '2026-12-08', done: false })
})

test('elimina e annulla', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  await putEntry(db, A, '2026-12-09')
  // la task va nel Cestino (deletedAt = adesso) e sparisce da oggi; Annulla la rimette
  const undo = await repo.deleteTask(A.id, '2026-12-09')
  expect((await db.tasks.get(A.id))?.deletedAt).toBe(NOW)
  expect(await titles(repo, '2026-12-09')).toEqual([])
  await undo()
  expect((await db.tasks.get(A.id))?.deletedAt).toBeNull()
  expect(await titles(repo, '2026-12-09')).toEqual(['A'])
})

test('nuova categoria: primo colore libero, poi a ciclo', async () => {
  const { repo } = await freshRepo()
  // le predefinite usano i colori 1, 2 e 3: il primo libero è il 4
  expect((await repo.addCategory('Sport')).colorIndex).toBe(4)
  // con C5…C8 tutti gli 8 colori sono usati: la nona categoria riparte dal ciclo, con il colore 1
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
  // la task resta, senza categoria
  const t = (await repo.laterTasks()).find(x => x.title === 'Tesina')!
  expect(t.categoryId).toBeNull()
  expect((await repo.categories()).map(c => c.name)).toEqual(['Progetti', 'Distrazioni'])
  // in Più avanti finisce nell'ultimo gruppo, "Senza categoria"
  expect(groupLater(await repo.laterTasks(), await repo.categories()).at(-1)!.label).toBe('Senza categoria')
})

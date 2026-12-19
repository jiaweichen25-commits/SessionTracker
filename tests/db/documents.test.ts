/**
 * Le schede dei PDF di «Leggere» sul database: l'elenco (dal più recente, filtrato per categoria),
 * l'aggiunta con il nome tagliato, la rinomina, il Cestino con «Annulla» e il ripristino,
 * e i `fileName` che il repository restituisce perché chi chiama cancelli i file veri.
 */
import { docRow, freshRepo, putDocumentRow } from './helpers'

// un giorno in millisecondi
const DAY = 86_400_000
// l'ora fissa dei test (9 dicembre 2026, 10:00) in millisecondi
const NOW = new Date(2026, 11, 9, 10).getTime()

const nuovo = { name: 'Reti — lezione 4', fileName: 'd1.pdf', size: 1024, pageCount: 32, categoryId: null }

test('documents elenca dal più recente e salta gli eliminati', async () => {
  const { db, repo } = await freshRepo()
  await putDocumentRow(db, { id: 'a', name: 'Vecchio', createdAt: 1 })
  await putDocumentRow(db, { id: 'b', name: 'Nuovo', createdAt: 3 })
  await putDocumentRow(db, { id: 'c', name: 'Nel Cestino', createdAt: 2, deletedAt: 9 })
  expect((await repo.documents()).map(d => d.name)).toEqual(['Nuovo', 'Vecchio'])
})

test('documents filtra per categoria, e con null dà quelli senza categoria', async () => {
  const { db, repo } = await freshRepo()
  const media = await repo.addCategory({ name: 'Networking', kind: 'media', colorIndex: 2, shape: 'square' })
  await putDocumentRow(db, { id: 'a', name: 'Con', categoryId: media.id })
  await putDocumentRow(db, { id: 'b', name: 'Senza', categoryId: null })
  expect((await repo.documents(media.id)).map(d => d.name)).toEqual(['Con'])
  expect((await repo.documents(null)).map(d => d.name)).toEqual(['Senza'])
  expect((await repo.documents()).map(d => d.name).sort()).toEqual(['Con', 'Senza'])
})

test('addDocument taglia il nome a 80 caratteri', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument({ ...nuovo, name: 'x'.repeat(200) })
  expect(d.name).toHaveLength(80)
})

test('addDocument tiene il resto com\'è e parte da pagina 1', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(nuovo)
  expect(d).toMatchObject({ kind: 'pdf', name: 'Reti — lezione 4', fileName: 'd1.pdf', size: 1024, pageCount: 32, lastPage: 1, categoryId: null })
})

test('updateDocument cambia nome, categoria e pagina raggiunta', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(nuovo)
  const media = await repo.addCategory({ name: 'Networking', kind: 'media', colorIndex: 2, shape: 'square' })
  await repo.updateDocument(d.id, { name: 'Reti 4', categoryId: media.id, lastPage: 7 })
  expect((await repo.documents())[0]).toMatchObject({ name: 'Reti 4', categoryId: media.id, lastPage: 7 })
})

test('deleteDocument manda nel Cestino e Annulla lo rimette', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(nuovo)
  const undo = await repo.deleteDocument(d.id)
  expect(await repo.documents()).toHaveLength(0)
  await undo()
  expect((await repo.documents()).map(x => x.id)).toEqual([d.id])
})

test('il Cestino mostra il PDF con il suo nome, e restore lo rimette nell\'elenco', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(nuovo)
  await repo.deleteDocument(d.id)
  const [item] = await repo.trash()
  expect(item).toMatchObject({ kind: 'document', id: d.id, label: 'Reti — lezione 4' })
  await repo.restore(item)
  expect((await repo.documents()).map(x => x.id)).toEqual([d.id])
})

test('deleteForever di un PDF restituisce il suo fileName e toglie la scheda', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(nuovo)
  await repo.deleteDocument(d.id)
  expect(await repo.deleteForever((await repo.trash())[0])).toEqual(['d1.pdf'])
  expect(await repo.trash()).toHaveLength(0)
})

test('deleteForever di una task non restituisce nessun file', async () => {
  const { repo } = await freshRepo()
  const t = await repo.addTask({ title: 'Slide', categoryId: null, due: null, important: false }, 'later')
  await repo.deleteTask(t.id, null)
  expect(await repo.deleteForever((await repo.trash())[0])).toEqual([])
})

test('purgeTrash restituisce i fileName dei PDF scaduti, e non quelli ancora nel Cestino', async () => {
  const clock = { now: NOW }
  const { db, repo } = await freshRepo(() => new Date(clock.now))
  // uno eliminato 40 giorni fa (scaduto) e uno eliminato ieri (resta)
  await putDocumentRow(db, { id: 'vecchio', fileName: 'vecchio.pdf', deletedAt: NOW - 40 * DAY })
  await putDocumentRow(db, { id: 'recente', fileName: 'recente.pdf', deletedAt: NOW - DAY })
  const { count, fileNames } = await repo.purgeTrash()
  expect(count).toBe(1)
  expect(fileNames).toEqual(['vecchio.pdf'])
  expect((await repo.trash()).map(i => i.id)).toEqual(['recente'])
})

test('eliminando una categoria dei media i PDF restano, senza categoria', async () => {
  const { repo } = await freshRepo()
  const media = await repo.addCategory({ name: 'Networking', kind: 'media', colorIndex: 2, shape: 'square' })
  await repo.addDocument({ ...nuovo, categoryId: media.id })
  await repo.deleteCategory(media.id)
  expect(await repo.categories('media')).toHaveLength(0)
  expect((await repo.documents())[0]).toMatchObject({ categoryId: null })
})

test('le categorie dei media sono un elenco a parte', async () => {
  const { repo } = await freshRepo()
  await repo.addCategory({ name: 'Networking', kind: 'media', colorIndex: 2, shape: 'square' })
  expect((await repo.categories('media')).map(c => c.name)).toEqual(['Networking'])
  expect((await repo.categories('task')).map(c => c.name)).toEqual(['Studio', 'Progetti', 'Distrazioni'])
  expect(await repo.categories('note')).toHaveLength(0)
})

test('docRow serve anche a controllare che una scheda scritta a mano si legga', async () => {
  const { db, repo } = await freshRepo()
  await db.documents.add(docRow({ id: 'd9', name: 'A mano' }))
  expect((await repo.documents()).map(d => d.name)).toEqual(['A mano'])
})

test('addDocument può prendere l\'id già deciso, così la scheda e il suo file si chiamano uguale', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument({ ...nuovo, id: 'd-scelto', fileName: 'd-scelto.pdf' })
  expect(d.id).toBe('d-scelto')
  expect((await repo.documents())[0].id).toBe('d-scelto')
})

test('documentFileNames elenca i file di tutte le schede, anche quelle nel Cestino', async () => {
  const { db, repo } = await freshRepo()
  await putDocumentRow(db, { id: 'a', fileName: 'a.pdf' })
  await putDocumentRow(db, { id: 'b', fileName: 'b.pdf', deletedAt: 9 })
  // serve a riconoscere i file orfani: un file nel Cestino non è orfano, si riapre ancora
  expect((await repo.documentFileNames()).sort()).toEqual(['a.pdf', 'b.pdf'])
})

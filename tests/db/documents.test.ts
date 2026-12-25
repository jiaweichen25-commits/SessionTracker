/**
 * Le schede dei PDF di «Leggere», delle immagini, degli audio e dei video sul database: ogni tipo per conto suo, l'elenco (dal più recente, filtrato per categoria),
 * l'aggiunta con il nome tagliato, la rinomina, il Cestino con «Annulla» e il ripristino,
 * e i `fileName` che il repository restituisce perché chi chiama cancelli i file veri.
 */
import { docRow, freshRepo, putAudioRow, putDocumentRow, putImageRow, putVideoRow } from './helpers'

// un giorno in millisecondi
const DAY = 86_400_000
// l'ora fissa dei test (9 dicembre 2026, 10:00) in millisecondi
const NOW = new Date(2026, 11, 9, 10).getTime()

const nuovo = { kind: 'pdf' as const, name: 'Reti — lezione 4', fileName: 'd1.pdf', size: 1024, pageCount: 32, categoryId: null, reserved: false }
const immagine = { kind: 'image' as const, name: 'Porte TCP', fileName: 'i1.png', size: 9, categoryId: null, reserved: false, thumb: 'data:x' }

test('documents elenca dal più recente e salta gli eliminati', async () => {
  const { db, repo } = await freshRepo()
  await putDocumentRow(db, { id: 'a', name: 'Vecchio', createdAt: 1 })
  await putDocumentRow(db, { id: 'b', name: 'Nuovo', createdAt: 3 })
  await putDocumentRow(db, { id: 'c', name: 'Nel Cestino', createdAt: 2, deletedAt: 9 })
  expect((await repo.documents('pdf')).map(d => d.name)).toEqual(['Nuovo', 'Vecchio'])
})

test('documents filtra per categoria, e con null dà quelli senza categoria', async () => {
  const { db, repo } = await freshRepo()
  const media = await repo.addCategory({ name: 'Networking', kind: 'pdf', colorIndex: 2, shape: 'square' })
  await putDocumentRow(db, { id: 'a', name: 'Con', categoryId: media.id })
  await putDocumentRow(db, { id: 'b', name: 'Senza', categoryId: null })
  expect((await repo.documents('pdf', media.id)).map(d => d.name)).toEqual(['Con'])
  expect((await repo.documents('pdf', null)).map(d => d.name)).toEqual(['Senza'])
  expect((await repo.documents('pdf')).map(d => d.name).sort()).toEqual(['Con', 'Senza'])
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
  const media = await repo.addCategory({ name: 'Networking', kind: 'pdf', colorIndex: 2, shape: 'square' })
  await repo.updateDocument(d.id, { name: 'Reti 4', categoryId: media.id, lastPage: 7 })
  expect((await repo.documents('pdf'))[0]).toMatchObject({ name: 'Reti 4', categoryId: media.id, lastPage: 7 })
})

test('deleteDocument manda nel Cestino e Annulla lo rimette', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(nuovo)
  const undo = await repo.deleteDocument(d.id)
  expect(await repo.documents('pdf')).toHaveLength(0)
  await undo()
  expect((await repo.documents('pdf')).map(x => x.id)).toEqual([d.id])
})

test('il Cestino mostra il PDF con il suo nome, e restore lo rimette nell\'elenco', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(nuovo)
  await repo.deleteDocument(d.id)
  const [item] = await repo.trash()
  expect(item).toMatchObject({ kind: 'document', id: d.id, label: 'Reti — lezione 4' })
  await repo.restore(item)
  expect((await repo.documents('pdf')).map(x => x.id)).toEqual([d.id])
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

test('eliminando una categoria di Leggere i PDF restano, senza categoria', async () => {
  const { repo } = await freshRepo()
  const media = await repo.addCategory({ name: 'Networking', kind: 'pdf', colorIndex: 2, shape: 'square' })
  await repo.addDocument({ ...nuovo, categoryId: media.id })
  await repo.deleteCategory(media.id)
  expect(await repo.categories('pdf')).toHaveLength(0)
  expect((await repo.documents('pdf'))[0]).toMatchObject({ categoryId: null })
})

test('ogni sezione ha le sue categorie', async () => {
  const { repo } = await freshRepo()
  await repo.addCategory({ name: 'Networking', kind: 'pdf', colorIndex: 2, shape: 'square' })
  await repo.addCategory({ name: 'Podcast', kind: 'audio', colorIndex: 2, shape: 'square' })
  expect((await repo.categories('pdf')).map(c => c.name)).toEqual(['Networking'])
  expect((await repo.categories('audio')).map(c => c.name)).toEqual(['Podcast'])
  expect(await repo.categories('image')).toHaveLength(0)
  expect((await repo.categories('task')).map(c => c.name)).toEqual(['Studio', 'Progetti', 'Distrazioni'])
  expect(await repo.categories('note')).toHaveLength(0)
})

test('docRow serve anche a controllare che una scheda scritta a mano si legga', async () => {
  const { db, repo } = await freshRepo()
  await db.documents.add(docRow({ id: 'd9', name: 'A mano' }))
  expect((await repo.documents('pdf')).map(d => d.name)).toEqual(['A mano'])
})

test('addDocument può prendere l\'id già deciso, così la scheda e il suo file si chiamano uguale', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument({ ...nuovo, id: 'd-scelto', fileName: 'd-scelto.pdf' })
  expect(d.id).toBe('d-scelto')
  expect((await repo.documents('pdf'))[0].id).toBe('d-scelto')
})

test('documentFileNames elenca i file di tutte le schede, anche quelle nel Cestino', async () => {
  const { db, repo } = await freshRepo()
  await putDocumentRow(db, { id: 'a', fileName: 'a.pdf' })
  await putDocumentRow(db, { id: 'b', fileName: 'b.pdf', deletedAt: 9 })
  // serve a riconoscere i file orfani: un file nel Cestino non è orfano, si riapre ancora
  expect((await repo.documentFileNames()).sort()).toEqual(['a.pdf', 'b.pdf'])
})

test('documents dà solo il tipo chiesto', async () => {
  const { db, repo } = await freshRepo()
  await putDocumentRow(db, { id: 'p', name: 'Reti' })
  await putImageRow(db, { id: 'i', name: 'Porte TCP' })
  expect((await repo.documents('pdf')).map(d => d.id)).toEqual(['p'])
  expect((await repo.documents('image')).map(d => d.id)).toEqual(['i'])
})

test('addDocument crea la scheda di un\'immagine, senza i campi dei PDF', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(immagine)
  expect(d).toMatchObject({ kind: 'image', name: 'Porte TCP', thumb: 'data:x' })
  expect(d).not.toHaveProperty('lastPage')
})

test('con `after` la scheda nuova sta sopra anche nello stesso istante', async () => {
  // l'orologio dei test è fermo: senza `after` due schede avrebbero la stessa ora, e l'ordine sarebbe a caso
  const { repo } = await freshRepo()
  const uno = await repo.addDocument({ ...immagine, name: 'Uno' })
  const due = await repo.addDocument({ ...immagine, name: 'Due' }, uno.createdAt)
  expect(due.createdAt).toBe(uno.createdAt + 1)
  expect((await repo.documents('image')).map(d => d.name)).toEqual(['Due', 'Uno'])
})

test('documentFileNames nomina PDF e immagini', async () => {
  const { db, repo } = await freshRepo()
  await putDocumentRow(db)
  await putImageRow(db)
  expect((await repo.documentFileNames()).sort()).toEqual(['d.pdf', 'i.png'])
})

test('nel Cestino un\'immagine dice il suo tipo, e si ripristina', async () => {
  const { db, repo } = await freshRepo()
  await putImageRow(db, { id: 'i' })
  await repo.deleteDocument('i')
  const [item] = await repo.trash()
  expect(item).toMatchObject({ kind: 'document', documentKind: 'image', id: 'i', label: 'Schema' })
  await repo.restore(item)
  expect((await repo.documents('image')).map(d => d.id)).toEqual(['i'])
})

test('un\'immagine eliminata per sempre, o scaduta, restituisce il suo file', async () => {
  const { db, repo } = await freshRepo()
  await putImageRow(db, { id: 'a', fileName: 'a.png', deletedAt: NOW - DAY })
  await putImageRow(db, { id: 'b', fileName: 'b.png', deletedAt: NOW - 40 * DAY })
  expect((await repo.purgeTrash()).fileNames).toEqual(['b.png'])
  expect(await repo.deleteForever((await repo.trash())[0])).toEqual(['a.png'])
})

test('un audio nasce dall\'inizio, a velocità normale', async () => {
  const { repo } = await freshRepo()
  const doc = await repo.addDocument({ kind: 'audio', name: 'Podcast', fileName: 'a.mp3', size: 9, durationMs: 60_000, categoryId: null, reserved: false })
  expect(doc).toMatchObject({ kind: 'audio', durationMs: 60_000, lastPositionMs: 0, speed: 1 })
  expect(doc).not.toHaveProperty('lastPage')
})

test('i tre elenchi non si mescolano', async () => {
  const { db, repo } = await freshRepo()
  await putDocumentRow(db, { id: 'p' })
  await putImageRow(db, { id: 'i' })
  await putAudioRow(db, { id: 'a' })
  expect((await repo.documents('audio')).map(d => d.id)).toEqual(['a'])
  expect((await repo.documents('pdf')).map(d => d.id)).toEqual(['p'])
  expect((await repo.documents('image')).map(d => d.id)).toEqual(['i'])
})

test('un audio nel Cestino tiene il suo file, che si restituisce eliminandolo per sempre', async () => {
  const { db, repo } = await freshRepo()
  await putAudioRow(db, { id: 'a', fileName: 'a.m4a' })
  await repo.deleteDocument('a')
  expect(await repo.documentFileNames()).toEqual(['a.m4a'])
  const [item] = await repo.trash()
  expect(item).toMatchObject({ kind: 'document', documentKind: 'audio', label: 'Podcast' })
  expect(await repo.deleteForever(item)).toEqual(['a.m4a'])
})

test('il punto e la velocità si scrivono anche nella scheda nel Cestino', async () => {
  const { db, repo } = await freshRepo()
  await putAudioRow(db, { id: 'a' })
  await repo.deleteDocument('a')
  await repo.updateDocument('a', { lastPositionMs: 5000, speed: 1.5 })
  await repo.restore((await repo.trash())[0])
  expect(await repo.getDocument('a')).toMatchObject({ lastPositionMs: 5000, speed: 1.5 })
})

test('un punto per una scheda che non esiste non fa niente', async () => {
  const { db, repo } = await freshRepo()
  await repo.updateDocument('x', { lastPositionMs: 5000 })
  expect(await db.documents.count()).toBe(0)
})

test('l\'anteprima di un\'immagine riservata non esce con l\'elenco', async () => {
  const { db, repo } = await freshRepo()
  await putImageRow(db, { id: 'r', reserved: true, thumb: 'data:segreta', createdAt: 2 })
  await putImageRow(db, { id: 'n', thumb: 'data:normale', createdAt: 1 })
  expect((await repo.documents('image')).map(d => [d.id, d.reserved, d.thumb])).toEqual([['r', true, null], ['n', false, 'data:normale']])
  // la scheda intera, che l'interfaccia chiede solo dopo impronta o PIN, ce l'ha
  expect(await repo.getDocument('r')).toMatchObject({ thumb: 'data:segreta' })
})

test('«Riservata» si accende e si spegne', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument(nuovo)
  await repo.updateDocument(d.id, { reserved: true })
  expect(await repo.getDocument(d.id)).toMatchObject({ reserved: true, name: nuovo.name })
  await repo.updateDocument(d.id, { reserved: false })
  expect(await repo.getDocument(d.id)).toMatchObject({ reserved: false })
})

test('un file riservato nel Cestino torna riservato', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument({ ...nuovo, reserved: true })
  await repo.deleteDocument(d.id)
  await repo.restore((await repo.trash())[0])
  expect(await repo.getDocument(d.id)).toMatchObject({ reserved: true })
})

test('un video nasce al punto 0 e a velocità 1, e sta solo nel suo elenco', async () => {
  const { repo } = await freshRepo()
  const doc = await repo.addDocument({ kind: 'video', name: 'Lezione', fileName: 'v.mp4', size: 9, thumb: 'data:y', durationMs: 60_000, categoryId: null, reserved: false })
  expect(doc).toMatchObject({ kind: 'video', thumb: 'data:y', durationMs: 60_000, lastPositionMs: 0, speed: 1 })
  expect((await repo.documents('video')).map(d => d.id)).toEqual([doc.id])
  for (const kind of ['pdf', 'image', 'audio'] as const) expect(await repo.documents(kind)).toEqual([])
})

test('l\'anteprima di un video riservato non esce con l\'elenco', async () => {
  const { db, repo } = await freshRepo()
  await putVideoRow(db, { id: 'r', reserved: true, thumb: 'data:segreta' })
  await putVideoRow(db, { id: 'n', thumb: 'data:normale' })
  expect(Object.fromEntries((await repo.documents('video')).map(d => [d.id, d.thumb]))).toEqual({ r: null, n: 'data:normale' })
  expect(await repo.getDocument('r')).toMatchObject({ thumb: 'data:segreta' })
})

test('le categorie di Video sono solo sue', async () => {
  const { repo } = await freshRepo()
  await repo.addCategory({ name: 'Lezioni', kind: 'video', colorIndex: 2, shape: 'star' })
  expect((await repo.categories('video')).map(c => c.name)).toEqual(['Lezioni'])
  expect(await repo.categories('audio')).toEqual([])
})

test('un video nel Cestino dice il suo tipo e torna, e il suo file non è orfano', async () => {
  const { db, repo } = await freshRepo()
  await putVideoRow(db, { id: 'v' })
  await repo.deleteDocument('v')
  expect(await repo.documentFileNames()).toEqual(['v.mp4'])
  const [item] = await repo.trash()
  expect(item).toMatchObject({ kind: 'document', documentKind: 'video', label: 'Lezione' })
  await repo.restore(item)
  expect((await repo.documents('video')).map(d => d.id)).toEqual(['v'])
})

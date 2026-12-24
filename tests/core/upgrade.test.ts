/**
 * I valori di partenza dei dati scritti da una versione più vecchia dell'app (src/core/upgrade.ts).
 * Qui si controllano upgradeDocument, che serve ai backup fatti prima che esistessero i PDF, e splitMediaCategories, che divide
 * le categorie condivise dei media tra Leggere, Immagini e Audio.
 */
import { splitMediaCategories, upgradeDocument } from '../../src/core/upgrade'

test('upgradeDocument mette i valori di partenza che mancano', () => {
  expect(upgradeDocument({ id: 'd1', name: 'Reti', fileName: 'd1.pdf' })).toMatchObject({
    kind: 'pdf',
    size: 0,
    pageCount: 0,
    lastPage: 1,
    categoryId: null,
  })
})

test('upgradeDocument non tocca i campi già presenti', () => {
  expect(upgradeDocument({ id: 'd1', lastPage: 7, pageCount: 32 })).toMatchObject({ lastPage: 7, pageCount: 32 })
})

/** Una categoria condivisa dei media, com'era fino alla versione 6 del backup. */
const shared = (id: string, over: Record<string, unknown> = {}) => ({ id, name: id, kind: 'media', colorIndex: 2, shape: 'square', order: 3, createdAt: 1, updatedAt: 1, deletedAt: null, ...over })
/** La divisione, con gli id nuovi n1, n2… al posto di quelli casuali. */
function split(categories: Record<string, unknown>[], documents: Record<string, unknown>[]) {
  let n = 0
  return splitMediaCategories(categories, documents, () => `n${++n}`)
}

test('una categoria usata in una sezione sola passa a quella, con lo stesso id', () => {
  const r = split([shared('reti')], [{ id: 'a', kind: 'audio', categoryId: 'reti' }])
  expect(r.categories).toEqual([shared('reti', { kind: 'audio' })])
  expect(r.documents).toEqual([{ id: 'a', kind: 'audio', categoryId: 'reti' }])
})

test('una usata in più sezioni si sdoppia, e ogni file trova la sua', () => {
  const r = split([shared('reti')], [
    { id: 'a', kind: 'audio', categoryId: 'reti' },
    { id: 'p', kind: 'pdf', categoryId: 'reti' },
    // anche un file nel Cestino conta: ripristinato, deve ritrovare la sua categoria
    { id: 'i', kind: 'image', categoryId: 'reti', deletedAt: 5 },
    { id: 'x', kind: 'audio', categoryId: null },
  ])
  expect(r.categories).toEqual([shared('reti', { kind: 'pdf' }), shared('n1', { name: 'reti', kind: 'image' }), shared('n2', { name: 'reti', kind: 'audio' })])
  expect(r.documents.map(d => [d.id, d.categoryId])).toEqual([['a', 'n2'], ['p', 'reti'], ['i', 'n1'], ['x', null]])
})

test('una mai usata compare in tutte e tre le sezioni; una eliminata non si moltiplica', () => {
  const r = split([shared('nuova'), shared('via', { deletedAt: 5 })], [])
  expect(r.categories.map(c => [c.id, c.name, c.kind])).toEqual([['nuova', 'nuova', 'pdf'], ['n1', 'nuova', 'image'], ['n2', 'nuova', 'audio'], ['via', 'via', 'pdf']])
})

test('le categorie delle task e delle note, e quelle già divise, non cambiano', () => {
  const already = [shared('t', { kind: 'task' }), shared('n', { kind: 'note' }), shared('a', { kind: 'audio' })]
  const docs = [{ id: 'a', kind: 'audio', categoryId: 'a' }]
  expect(split(already, docs)).toEqual({ categories: already, documents: docs })
})

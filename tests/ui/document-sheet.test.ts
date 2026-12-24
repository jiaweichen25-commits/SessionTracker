/**
 * Il pannello di un PDF (spec §7.2 e §7.7): si apre tenendo premuta la riga, rinomina, cambia categoria
 * — anche creandone una nuova tra le categorie di Leggere — ed elimina mandando nel Cestino, con «Annulla».
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putDocumentRow } from '../db/helpers'
import { button, categorySheet, chip, dialog, longPress, mountApp, openFromMenu, screen, sheet, stack } from './helpers'

// La cartella privata è finta: `files` dice quali file ci sono davvero.
const env = vi.hoisted(() => ({ files: ['d1.pdf', 'd2.pdf'] as string[] }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => env.files),
  pickPdf: vi.fn(async () => null),
  copyToPrivate: vi.fn(async () => {}),
  readDocument: vi.fn(async () => new Uint8Array()),
  documentSource: vi.fn(async (fileName: string) => ({ url: `https://localhost/_capacitor_file_/${fileName}`, data: async () => new Uint8Array() })),
  deleteDocuments: vi.fn(async () => {}),
  DOCUMENTS_DIR: 'documents',
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  env.files = ['d1.pdf', 'd2.pdf']
  vi.useRealTimers()
  useLayers().closeAll()
  useSnackbar().hide()
})

const readScreen = (w: VueWrapper) => screen(w, 'Leggere')
const rows = (w: VueWrapper) => readScreen(w).findAll('.row')

/** Due PDF, «Reti — lezione 4» e «Dispensa di Analisi». */
async function withDocs() {
  const { wrapper, db, repo } = await mountApp()
  await putDocumentRow(db, { id: 'a', fileName: 'd1.pdf', name: 'Reti — lezione 4', pageCount: 32, createdAt: 1 })
  await putDocumentRow(db, { id: 'b', fileName: 'd2.pdf', name: 'Dispensa di Analisi', pageCount: 18, createdAt: 2 })
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(rows(wrapper).length).toBe(2))
  return { wrapper, db, repo }
}

/** La riga con quel nome. */
const rowOf = (w: VueWrapper, name: string) => rows(w).find(r => r.get('.headline').text() === name)!

test('la pressione lunga su una riga apre il pannello', async () => {
  const { wrapper } = await withDocs()
  await longPress(rowOf(wrapper, 'Reti — lezione 4').get('.row-main'))
  expect(stack()).toContain('sheet')
  expect(sheet(wrapper).get('h2').text()).toBe('Modifica PDF')
  // il nome arriva dal database, quindi un attimo dopo l'apertura
  await vi.waitFor(() => expect((sheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Reti — lezione 4'))
})

test('un tocco breve apre il lettore, non il pannello', async () => {
  const { wrapper } = await withDocs()
  await rowOf(wrapper, 'Reti — lezione 4').get('.row-main').trigger('click')
  expect(stack()).toContain('reader')
  expect(stack()).not.toContain('sheet')
})

test('Rinomina cambia il nome nell\'elenco', async () => {
  const { wrapper, repo } = await withDocs()
  await longPress(rowOf(wrapper, 'Reti — lezione 4').get('.row-main'))
  await vi.waitFor(() => expect((sheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Reti — lezione 4'))
  await sheet(wrapper).get('.field input').setValue('Reti 4')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.documents('pdf')).map(d => d.name)).toContain('Reti 4'))
  await vi.waitFor(() => expect(readScreen(wrapper).text()).toContain('Reti 4'))
})

test('Categoria → Nuova crea una categoria di Leggere e la assegna', async () => {
  const { wrapper, repo } = await withDocs()
  await longPress(rowOf(wrapper, 'Reti — lezione 4').get('.row-main'))
  // il pannello accetta tocchi solo quando la scheda è arrivata dal database
  await vi.waitFor(() => expect((sheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Reti — lezione 4'))
  await vi.waitFor(() => expect(chip(wrapper, 'Nuova')).toBeTruthy())
  await chip(wrapper, 'Nuova').trigger('click')
  const cat = categorySheet(wrapper)
  await cat.get('.field input').setValue('Networking')
  await cat.get('.swatch[data-color="2"]').trigger('click')
  await button(cat, 'Salva').trigger('click')
  await vi.waitFor(async () => expect(await repo.categories('pdf')).toHaveLength(1))
  // la categoria nuova è già scelta nel pannello
  await vi.waitFor(() => expect(chip(wrapper, 'Networking')?.attributes('aria-pressed')).toBe('true'))
  await button(sheet(wrapper), 'Salva').trigger('click')
  const media = (await repo.categories('pdf'))[0]
  await vi.waitFor(async () => expect((await repo.documents('pdf')).find(d => d.id === 'a')?.categoryId).toBe(media.id))
  // e non è finita tra le categorie delle task
  expect((await repo.categories('task')).map(c => c.name)).not.toContain('Networking')
  // né in quelle di Immagini o Audio
  expect([...(await repo.categories('image')), ...(await repo.categories('audio'))]).toEqual([])
})

test('Elimina manda nel Cestino, e Annulla lo rimette', async () => {
  const { wrapper, repo } = await withDocs()
  await longPress(rowOf(wrapper, 'Reti — lezione 4').get('.row-main'))
  await sheet(wrapper).get('.act.danger').trigger('click')
  await vi.waitFor(async () => expect(await repo.documents('pdf')).toHaveLength(1))
  expect((await repo.trash()).map(i => [i.kind, i.label])).toEqual([['document', 'Reti — lezione 4']])
  // Annulla dalla snackbar
  await wrapper.get('.snackbar .snack-action').trigger('click')
  await vi.waitFor(async () => expect(await repo.documents('pdf')).toHaveLength(2))
})

test('una riga «File mancante» si può comunque eliminare', async () => {
  env.files = ['d1.pdf']
  const { wrapper, repo } = await withDocs()
  const riga = () => rowOf(wrapper, 'Dispensa di Analisi')
  await vi.waitFor(() => expect(riga().text()).toContain('File mancante'))
  await longPress(riga().get('.row-main'))
  expect(stack()).toContain('sheet')
  await sheet(wrapper).get('.act.danger').trigger('click')
  await vi.waitFor(async () => expect((await repo.documents('pdf')).map(d => d.name)).toEqual(['Reti — lezione 4']))
})

test('tenendo premuta una categoria di Leggere si modifica, ed eliminarla dice che i PDF restano', async () => {
  const { wrapper, repo } = await withDocs()
  const net = await repo.addCategory({ name: 'Networking', kind: 'pdf', colorIndex: 2, shape: 'square' })
  await longPress(rowOf(wrapper, 'Reti — lezione 4').get('.row-main'))
  await vi.waitFor(() => expect(chip(wrapper, 'Networking')).toBeTruthy())
  await longPress(chip(wrapper, 'Networking'))
  const cat = categorySheet(wrapper)
  await vi.waitFor(() => expect((cat.get('.field input').element as HTMLInputElement).value).toBe('Networking'))
  await cat.get('.act.danger').trigger('click')
  await vi.waitFor(() => expect(dialog(wrapper).text()).toContain('I suoi PDF restano, senza categoria.'))
  await button(dialog(wrapper), 'Elimina').trigger('click')
  await vi.waitFor(async () => expect((await repo.categories('pdf')).some(c => c.id === net.id)).toBe(false))
})

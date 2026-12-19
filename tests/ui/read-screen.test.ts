/**
 * L'elenco dei PDF della schermata «Leggere» (spec §7.2): le righe con categoria, pagine e data,
 * i chip che filtrano, gli stati vuoti, e la riga «File mancante» che non si apre.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { deleteDocuments, listDocumentFiles } from '../../src/platform/documentFiles'
import { docRow, putDocumentRow } from '../db/helpers'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { mountApp, openFromMenu, screen, settle, stack } from './helpers'

// La cartella privata è finta: di base contiene tutti i file che le schede nominano.
const env = vi.hoisted(() => ({ files: null as string[] | null }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => env.files ?? ['d1.pdf', 'd2.pdf', 'd3.pdf']),
  pickPdf: vi.fn(async () => null),
  copyToPrivate: vi.fn(async () => {}),
  deleteDocuments: vi.fn(async () => {}),
  readDocument: vi.fn(async () => new Uint8Array()),
  documentSource: vi.fn(async (fileName: string) => ({ url: `https://localhost/_capacitor_file_/${fileName}`, data: async () => new Uint8Array() })),
  DOCUMENTS_DIR: 'documents',
}))

// Senza smontare l'app, i livelli (che sono condivisi da tutta l'app) aprirebbero la schermata anche in quelle rimaste montate.
enableAutoUnmount(afterEach)
afterEach(() => {
  env.files = null
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

const readScreen = (w: VueWrapper) => screen(w, 'Leggere')
const rows = (w: VueWrapper) => readScreen(w).findAll('.row')
/** Aspetta che il database risponda e compaia almeno una riga. */
const loaded = (w: VueWrapper) => vi.waitFor(() => expect(rows(w).length).toBeGreaterThan(0))

/** Tre PDF e due categorie dei media, dal più recente: Reti (Networking), Analisi (senza categoria), Appunti. */
async function withDocs() {
  const { wrapper, db, repo } = await mountApp()
  const net = await repo.addCategory({ name: 'Networking', kind: 'media', colorIndex: 2, shape: 'square' })
  await putDocumentRow(db, { id: 'a', fileName: 'd1.pdf', name: 'Reti — lezione 4', pageCount: 32, categoryId: net.id, createdAt: new Date(2026, 11, 7).getTime() })
  await putDocumentRow(db, { id: 'b', fileName: 'd2.pdf', name: 'Dispensa di Analisi', pageCount: 18, categoryId: null, createdAt: new Date(2026, 11, 8).getTime() })
  await putDocumentRow(db, { id: 'c', fileName: 'd3.pdf', name: 'Appunti sparsi', pageCount: 5, categoryId: null, createdAt: new Date(2026, 11, 9).getTime() })
  await openFromMenu(wrapper, 'Leggere')
  await loaded(wrapper)
  return { wrapper, db, repo, net }
}

test('mostra i PDF dal più recente, con categoria, pagine e data', async () => {
  const { wrapper } = await withDocs()
  expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Appunti sparsi', 'Dispensa di Analisi', 'Reti — lezione 4'])
  const reti = rows(wrapper)[2]
  expect(reti.get('.supporting').text()).toContain('Networking')
  expect(reti.get('.supporting').text()).toContain('32 pagine')
  expect(reti.get('.supporting').text()).toContain('lun 7 dic')
})

test('un PDF di una pagina sola lo dice al singolare', async () => {
  const { wrapper, db } = await mountApp()
  await db.documents.add(docRow({ id: 'uno', fileName: 'd1.pdf', name: 'Volantino', pageCount: 1 }))
  await openFromMenu(wrapper, 'Leggere')
  await loaded(wrapper)
  expect(rows(wrapper)[0].get('.supporting').text()).toContain('1 pagina')
})

test('i chip filtrano per categoria', async () => {
  const { wrapper } = await withDocs()
  const chips = () => readScreen(wrapper).findAll('.chip')
  // nel testo del chip ci sono anche i glifi nascosti della spunta e del segno della categoria
  expect(chips().map(c => c.text())).toEqual(['checkTutti', 'checksquareNetworking'])
  await chips()[1].trigger('click')
  await nextTick()
  expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Reti — lezione 4'])
  await chips()[0].trigger('click')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(3))
})

test('senza PDF mostra lo stato vuoto', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(readScreen(wrapper).text()).toContain('Nessun PDF'))
  expect(readScreen(wrapper).text()).toContain('Importa una dispensa o delle slide: restano solo sul telefono.')
})

test('con un filtro e nessun PDF dentro, lo dice', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addCategory({ name: 'Networking', kind: 'media', colorIndex: 2, shape: 'square' })
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(readScreen(wrapper).findAll('.chip')).toHaveLength(2))
  await readScreen(wrapper).findAll('.chip')[1].trigger('click')
  await nextTick()
  expect(readScreen(wrapper).text()).toContain('Nessun PDF in questa categoria')
})

test('una scheda senza file dice «File mancante» e non si apre', async () => {
  env.files = ['d1.pdf', 'd3.pdf']
  const { wrapper } = await withDocs()
  const analisi = () => rows(wrapper).find(r => r.get('.headline').text() === 'Dispensa di Analisi')!
  // la lettura della cartella è asincrona: la riga diventa «File mancante» appena arriva
  await vi.waitFor(() => expect(analisi().text()).toContain('File mancante'))
  const analisiRow = analisi()
  // la riga non mostra più pagine e data: non c'è niente da aprire
  expect(analisiRow.text()).not.toContain('18 pagine')
  await analisiRow.get('.row-main').trigger('click')
  await nextTick()
  expect(stack()).not.toContain('reader')
})

test('un tocco su una riga con il suo file apre il lettore', async () => {
  const { wrapper } = await withDocs()
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await nextTick()
  expect(stack()).toContain('reader')
})

test('i file si controllano una volta sola all\'apertura, non a ogni ridisegno', async () => {
  const { wrapper } = await withDocs()
  // un ridisegno: cambiare filtro rilegge le schede, ma non il filesystem
  await readScreen(wrapper).findAll('.chip')[1].trigger('click')
  await nextTick()
  expect(listDocumentFiles).toHaveBeenCalledTimes(1)
})

test("all'apertura cancella i file che nessuna scheda nomina più", async () => {
  // Review Focus 3: un import ucciso da Android lascia una copia senza scheda, invisibile e pesante
  env.files = ['d1.pdf', 'd2.pdf', 'd3.pdf', 'orfano.pdf']
  await withDocs()
  await vi.waitFor(() => expect(deleteDocuments).toHaveBeenCalledWith(['orfano.pdf']))
})

test('un file di una scheda nel Cestino non è orfano', async () => {
  env.files = ['d1.pdf', 'd2.pdf', 'd3.pdf', 'cestino.pdf']
  const { wrapper, db } = await mountApp()
  await putDocumentRow(db, { id: 'z', fileName: 'cestino.pdf', name: 'Nel Cestino', deletedAt: 9 })
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(listDocumentFiles).toHaveBeenCalled())
  await settle(50)
  expect(deleteDocuments).not.toHaveBeenCalledWith(['cestino.pdf'])
})

test('senza file orfani non cancella niente', async () => {
  await withDocs()
  await settle(50)
  expect(deleteDocuments).not.toHaveBeenCalled()
})

test('il FAB dice cosa fa', async () => {
  const { wrapper } = await withDocs()
  expect(readScreen(wrapper).get('.fab').attributes('aria-label')).toBe('Importa un PDF')
})

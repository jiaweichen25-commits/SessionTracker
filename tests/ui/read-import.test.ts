/**
 * L'import di un PDF dalla schermata «Leggere» (spec §7.3): il «+» sceglie il file, lo copia mostrando
 * l'avanzamento, conta le pagine e solo allora crea la scheda. Qui si controllano anche i casi storti:
 * PDF protetto da password, PDF illeggibile, PDF senza pagine (Review Focus 1), copia interrotta (Review Focus 3),
 * doppio tocco sul «+» (Review Focus 4) e il nome del file ricavato dall'id (Review Focus 5).
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { copyToPrivate, deleteDocuments, pickPdf } from '../../src/platform/documentFiles'
import { openPdf, PdfPasswordError } from '../../src/platform/pdf'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { mountApp, openFromMenu, screen, stack } from './helpers'

// Senza smontare l'app, i livelli (condivisi) aprirebbero la schermata anche in quelle rimaste montate.
enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => [] as string[]),
  pickPdf: vi.fn(async () => new File(['%PDF-1.4'], 'Reti — lezione 4.pdf', { type: 'application/pdf' })),
  copyToPrivate: vi.fn(async (_f: File, _n: string, onProgress: (d: number, t: number) => void) => {
    onProgress(50, 100)
    onProgress(100, 100)
  }),
  readDocument: vi.fn(async () => new Uint8Array([1, 2, 3])),
  documentSource: vi.fn(async (fileName: string) => ({ url: `https://localhost/_capacitor_file_/${fileName}`, data: async () => new Uint8Array([1, 2, 3]) })),
  deleteDocuments: vi.fn(async () => {}),
  DOCUMENTS_DIR: 'documents',
}))

vi.mock('../../src/platform/pdf', () => {
  class PdfPasswordError extends Error {
    override name = 'PdfPasswordError'
  }
  return {
    PdfPasswordError,
    openPdf: vi.fn(async () => ({
      pageCount: 32,
      pageSize: vi.fn(async () => ({ width: 595, height: 842 })),
      renderPage: vi.fn(async () => {}),
      close: vi.fn(),
    })),
  }
})

const readScreen = (w: VueWrapper) => screen(w, 'Leggere')
const fab = (w: VueWrapper) => readScreen(w).get('.fab')
const snack = (w: VueWrapper) => w.find('.snackbar').text()

/** Apre «Leggere» su un database vuoto. */
async function openRead() {
  const { wrapper, repo, db } = await mountApp()
  await openFromMenu(wrapper, 'Leggere')
  return { wrapper, repo, db }
}

test('il «+» importa e il PDF compare nell\'elenco', async () => {
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(async () => expect(await repo.documents()).toHaveLength(1))
  const [doc] = await repo.documents()
  // il nome è quello del file senza .pdf; il file si chiama come l'id, mai come il nome scelto (Review Focus 5)
  expect(doc).toMatchObject({ name: 'Reti — lezione 4', pageCount: 32, size: 8, categoryId: null, lastPage: 1 })
  expect(doc.fileName).toBe(`${doc.id}.pdf`)
  await vi.waitFor(() => expect(readScreen(wrapper).text()).toContain('Reti — lezione 4'))
})

test('il PDF appena importato non dice «File mancante» e si apre', async () => {
  // la cartella privata parte vuota: il file lo crea la copia, e l'elenco deve accorgersene subito
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(async () => expect(await repo.documents()).toHaveLength(1))
  await vi.waitFor(() => expect(readScreen(wrapper).findAll('.row')).toHaveLength(1))
  const riga = readScreen(wrapper).get('.row')
  expect(riga.text()).not.toContain('File mancante')
  expect(riga.text()).toContain('32 pagine')
  await riga.get('.row-main').trigger('click')
  expect(stack()).toContain('reader')
  // aspetta che il lettore abbia finito di aprire il PDF, per non lasciarsi dietro una promessa in volo
  await vi.waitFor(() => expect(openPdf).toHaveBeenCalledTimes(2))
})

test('se l\'import fallisce, la riga non resta nell\'elenco e il file non risulta presente', async () => {
  vi.mocked(openPdf).mockRejectedValueOnce(new Error('Invalid PDF structure'))
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Importazione non riuscita.'))
  expect(await repo.documents()).toHaveLength(0)
  expect(readScreen(wrapper).findAll('.row')).toHaveLength(0)
})

test('con un filtro attivo il PDF importato entra in quella categoria', async () => {
  const { wrapper, repo } = await openRead()
  const net = await repo.addCategory({ name: 'Networking', kind: 'media', colorIndex: 2, shape: 'square' })
  await vi.waitFor(() => expect(readScreen(wrapper).findAll('.chip')).toHaveLength(2))
  await readScreen(wrapper).findAll('.chip')[1].trigger('click')
  await fab(wrapper).trigger('click')
  await vi.waitFor(async () => expect(await repo.documents()).toHaveLength(1))
  expect((await repo.documents())[0].categoryId).toBe(net.id)
})

test('mostra «Importazione in corso…» con l\'avanzamento', async () => {
  let release = () => {}
  vi.mocked(copyToPrivate).mockImplementationOnce(async (_f, _n, onProgress) => {
    onProgress(40, 100)
    await new Promise<void>(r => {
      release = r
    })
  })
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(() => expect(readScreen(wrapper).text()).toContain('Importazione in corso…'))
  expect(readScreen(wrapper).text()).toContain('40%')
  release()
  await vi.waitFor(async () => expect(await repo.documents()).toHaveLength(1))
  // finita la copia la scritta se ne va
  await vi.waitFor(() => expect(readScreen(wrapper).text()).not.toContain('Importazione in corso…'))
})

test('un PDF protetto da password dice che è protetto', async () => {
  vi.mocked(openPdf).mockRejectedValueOnce(new PdfPasswordError('PDF protetto da password'))
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Questo PDF è protetto da password.'))
  expect(await repo.documents()).toHaveLength(0)
})

test('un PDF illeggibile dice «Importazione non riuscita»', async () => {
  vi.mocked(openPdf).mockRejectedValueOnce(new Error('Invalid PDF structure'))
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Importazione non riuscita.'))
  expect(await repo.documents()).toHaveLength(0)
})

test('un PDF senza pagine non crea nessuna scheda', async () => {
  // Review Focus 1: openPdf rifiuta già un PDF senza pagine, e l'import non deve lasciare niente dietro
  vi.mocked(openPdf).mockRejectedValueOnce(new Error('PDF senza pagine'))
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Importazione non riuscita.'))
  expect(await repo.documents()).toHaveLength(0)
  // e il file copiato viene tolto
  expect(deleteDocuments).toHaveBeenCalledWith([expect.stringMatching(/\.pdf$/)])
})

test('se la copia fallisce, il file copiato a metà viene cancellato', async () => {
  // Review Focus 3: niente copie parziali che occupano spazio senza comparire in nessun elenco
  vi.mocked(copyToPrivate).mockRejectedValueOnce(new Error('disco pieno'))
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Importazione non riuscita.'))
  expect(deleteDocuments).toHaveBeenCalledWith([expect.stringMatching(/\.pdf$/)])
  expect(await repo.documents()).toHaveLength(0)
})

test('se l\'utente annulla la scelta del file non succede niente', async () => {
  vi.mocked(pickPdf).mockResolvedValueOnce(null)
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(() => expect(pickPdf).toHaveBeenCalled())
  expect(copyToPrivate).not.toHaveBeenCalled()
  expect(deleteDocuments).not.toHaveBeenCalled()
  expect(await repo.documents()).toHaveLength(0)
})

test('due tocchi sul «+» non creano due schede', async () => {
  // Review Focus 4: il secondo tocco arriva mentre il primo import è ancora in corso
  let release: (f: File | null) => void = () => {}
  vi.mocked(pickPdf).mockImplementationOnce(() => new Promise(r => {
    release = r
  }))
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await fab(wrapper).trigger('click')
  expect(pickPdf).toHaveBeenCalledTimes(1)
  release(new File(['%PDF-1.4'], 'Reti.pdf', { type: 'application/pdf' }))
  await vi.waitFor(async () => expect(await repo.documents()).toHaveLength(1))
})

test('due PDF con lo stesso nome convivono, con file diversi', async () => {
  const { wrapper, repo } = await openRead()
  await fab(wrapper).trigger('click')
  await vi.waitFor(async () => expect(await repo.documents()).toHaveLength(1))
  await fab(wrapper).trigger('click')
  await vi.waitFor(async () => expect(await repo.documents()).toHaveLength(2))
  const [a, b] = await repo.documents()
  expect(a.name).toBe(b.name)
  expect(a.fileName).not.toBe(b.fileName)
})

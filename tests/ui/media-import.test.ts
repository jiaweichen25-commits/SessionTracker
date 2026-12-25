/**
 * L'import e l'elenco dei file presenti, fuori dalle schermate (src/ui/mediaImport.ts, spec Immagini §7.4 e §8):
 * una copia in corso sopravvive all'uscita da «Leggere», il suo file non viene preso per un avanzo da cancellare,
 * e una scheda nata mentre si leggono i file non perde il suo.
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { copyToPrivate, deleteDocuments, listDocumentFiles, pickPdf } from '../../src/platform/documentFiles'
import { useLayers } from '../../src/ui/layers'
import { useMediaImport } from '../../src/ui/mediaImport'
import { useSnackbar } from '../../src/ui/snackbar'
import { freshRepo, putDocumentRow } from '../db/helpers'
import { mountApp, openFromMenu, pressBack, screen, settle, stack } from './helpers'

/** La cartella privata finta: `presenti` è ciò che c'è davvero, comprese le copie cominciate. */
const env = vi.hoisted(() => ({ presenti: [] as string[] }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => [...env.presenti]),
  pickPdf: vi.fn(async () => new File(['%PDF-1.4'], 'Reti.pdf', { type: 'application/pdf' })),
  copyToPrivate: vi.fn(async (_f: File, name: string) => {
    env.presenti.push(name)
  }),
  documentSource: vi.fn(async () => ({ data: async () => new Uint8Array() })),
  deleteDocuments: vi.fn(async (names: string[]) => {
    env.presenti = env.presenti.filter(f => !names.includes(f))
  }),
}))
vi.mock('../../src/platform/pdf', () => ({
  PdfPasswordError: class extends Error {},
  openPdf: vi.fn(async () => ({ pageCount: 32, pageSize: async () => ({ width: 595, height: 842 }), renderPage: async () => {}, close: () => {} })),
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  env.presenti = []
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

const readScreen = (w: VueWrapper) => screen(w, 'Leggere')

/** Fa partire una copia che si ferma a metà; `finisci` la completa. */
function copiaInSospeso() {
  let finisci = () => {}
  vi.mocked(copyToPrivate).mockImplementationOnce(async (_f, name, onProgress) => {
    env.presenti.push(name)
    onProgress(40, 100)
    await new Promise<void>(r => {
      finisci = r
    })
  })
  return { finisci: () => finisci() }
}

test('riaprire Leggere durante una copia non ne cancella il file', async () => {
  const copia = copiaInSospeso()
  const { wrapper, repo } = await mountApp()
  await openFromMenu(wrapper, 'Leggere')
  await readScreen(wrapper).get('.fab').trigger('click')
  await vi.waitFor(() => expect(copyToPrivate).toHaveBeenCalled())
  const [nome] = env.presenti
  pressBack()
  await vi.waitFor(() => expect(stack()).toEqual([]))
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(listDocumentFiles).toHaveBeenCalledTimes(2))
  await settle(50)
  // rientrando si vede l'avanzamento, e il «+» non ne fa partire un'altra
  expect(readScreen(wrapper).text()).toContain('Importazione in corso…')
  expect(readScreen(wrapper).text()).toContain('40%')
  await readScreen(wrapper).get('.fab').trigger('click')
  expect(pickPdf).toHaveBeenCalledTimes(1)

  copia.finisci()
  await vi.waitFor(async () => expect(await repo.documents('pdf')).toHaveLength(1))
  expect(env.presenti).toEqual([nome])
  await vi.waitFor(() => expect(readScreen(wrapper).findAll('.row')).toHaveLength(1))
  expect(readScreen(wrapper).get('.row').text()).not.toContain('File mancante')
  await vi.waitFor(() => expect(readScreen(wrapper).text()).not.toContain('Importazione in corso…'))
})

test('una scheda nata mentre si leggono i file non perde il suo file', async () => {
  // l'ordine conta (spec §8): prima i file, poi i nomi nelle schede; al contrario questo file sembrerebbe un avanzo
  const { db, repo } = await freshRepo()
  vi.mocked(listDocumentFiles).mockImplementationOnce(async () => {
    await putDocumentRow(db, { id: 'x', fileName: 'x.pdf' })
    return ['x.pdf']
  })
  await useMediaImport().refresh(repo)
  expect(deleteDocuments).not.toHaveBeenCalled()
})

test('un file arrivato mentre si legge la cartella risulta presente', async () => {
  const { repo } = await freshRepo()
  const media = useMediaImport()
  let rispondi: (f: string[]) => void = () => {}
  vi.mocked(listDocumentFiles).mockImplementationOnce(() => new Promise(r => {
    rispondi = r
  }))
  const lettura = media.refresh(repo)
  await media.importPdf(repo, new File(['%PDF-1.4'], 'Reti.pdf'), { categoryId: null, reserved: false })
  // la risposta di Android è di prima della copia
  rispondi([])
  await lettura
  const [doc] = await repo.documents('pdf')
  expect(media.files.value?.has(doc.fileName)).toBe(true)
})

test('se la copia fallisce il suo file si cancella, e non resta segnato', async () => {
  const { repo } = await freshRepo()
  const media = useMediaImport()
  vi.mocked(copyToPrivate).mockImplementationOnce(async (_f, name) => {
    env.presenti.push(name)
    throw new Error('disco pieno')
  })
  await media.importPdf(repo, new File(['%PDF-1.4'], 'Reti.pdf'), { categoryId: null, reserved: false })
  const [[[nome]]] = vi.mocked(deleteDocuments).mock.calls
  expect(env.presenti).toEqual([])
  expect(media.busy.value).toBe(false)
  // se quel file ricomparisse, sarebbe di nuovo un avanzo da togliere
  env.presenti = [nome]
  await media.refresh(repo)
  expect(env.presenti).toEqual([])
})

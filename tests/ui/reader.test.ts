/**
 * Il lettore fuori dallo schermo intero (spec §7.4): le pagine una sotto l'altra, la pagina ricordata
 * (anche quando la scheda ne indica una che non esiste, Review Focus 2), il salvataggio mentre si scorre,
 * il pulsante dello schermo intero con l'icona a quattro angoli e Indietro che torna all'elenco.
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { readDocument } from '../../src/platform/documentFiles'
import { openPdf } from '../../src/platform/pdf'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putDocumentRow } from '../db/helpers'
import { mountApp, openFromMenu, pressBack, screen, stack } from './helpers'

const env = vi.hoisted(() => ({ pageCount: 18 }))

vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['d1.pdf']),
  pickPdf: vi.fn(async () => null),
  copyToPrivate: vi.fn(async () => {}),
  readDocument: vi.fn(async () => new Uint8Array([1, 2, 3])),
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
      pageCount: env.pageCount,
      pageSize: vi.fn(async () => ({ width: 595, height: 842 })),
      renderPage: vi.fn(async () => {}),
      close: vi.fn(),
    })),
  }
})

enableAutoUnmount(afterEach)
afterEach(() => {
  env.pageCount = 18
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

const readScreen = (w: VueWrapper) => screen(w, 'Leggere')
const reader = (w: VueWrapper) => screen(w, 'Lettore')
/** Il numero della pagina in vista, che il lettore scrive su `data-page`. */
const paginaInVista = (w: VueWrapper) => Number(reader(w).get('.reader').attributes('data-page'))

/** Apre «Leggere» con un PDF e tocca la sua riga. */
async function openReader(over: Parameters<typeof putDocumentRow>[1] = {}) {
  const { wrapper, db, repo } = await mountApp()
  await putDocumentRow(db, { id: 'a', fileName: 'd1.pdf', name: 'Dispensa di Analisi', pageCount: 18, ...over })
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(readScreen(wrapper).findAll('.row').length).toBe(1))
  await readScreen(wrapper).get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toContain('reader'))
  return { wrapper, db, repo }
}

test('un tocco su un PDF apre il lettore con il suo nome', async () => {
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(reader(wrapper).get('.title').text()).toBe('Dispensa di Analisi'))
  // il file viene letto dalla cartella privata e dato a PDF.js
  expect(readDocument).toHaveBeenCalledWith('d1.pdf')
  expect(openPdf).toHaveBeenCalled()
})

test('disegna una pagina per ogni pagina del PDF', async () => {
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page')).toHaveLength(18))
})

test('riapre il PDF alla pagina in cui eri', async () => {
  const { wrapper } = await openReader({ lastPage: 7 })
  await vi.waitFor(() => expect(paginaInVista(wrapper)).toBe(7))
})

test('se lastPage è fuori dall\'intervallo riparte da 1', async () => {
  // Review Focus 2: scheda da un backup, o file reimportato più corto
  const { wrapper } = await openReader({ lastPage: 99, pageCount: 18 })
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page')).toHaveLength(18))
  expect(paginaInVista(wrapper)).toBe(1)
})

test('lastPage a zero o negativa riparte da 1', async () => {
  const { wrapper } = await openReader({ lastPage: 0 })
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page')).toHaveLength(18))
  expect(paginaInVista(wrapper)).toBe(1)
})

test('scorrendo salva la pagina raggiunta', async () => {
  const { wrapper, repo } = await openReader()
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page')).toHaveLength(18))
  const box = reader(wrapper).get('.reader').element as HTMLElement
  // happy-dom non impagina: si finge che ogni pagina sia alta 100px
  reader(wrapper).findAll('.page').forEach((p, i) => {
    Object.defineProperty(p.element, 'offsetTop', { value: i * 100, configurable: true })
  })
  box.scrollTop = 200
  box.dispatchEvent(new Event('scroll'))
  await vi.waitFor(() => expect(paginaInVista(wrapper)).toBe(3))
  await vi.waitFor(async () => expect((await repo.documents())[0].lastPage).toBe(3))
})

test('il pulsante in alto a destra ha l\'icona a quattro angoli', async () => {
  const { wrapper } = await openReader()
  const bottone = reader(wrapper).get('[aria-label="Schermo intero"]')
  expect(bottone.text()).toBe('fullscreen')
})

test('Indietro torna all\'elenco', async () => {
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page')).toHaveLength(18))
  pressBack()
  await vi.waitFor(() => expect(stack()).not.toContain('reader'))
  expect(stack()).toContain('read')
})

test('un PDF che non si apre torna all\'elenco e lo dice', async () => {
  vi.mocked(openPdf).mockRejectedValueOnce(new Error('Invalid PDF structure'))
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(wrapper.find('.snackbar').text()).toContain('Questo PDF non si apre.'))
  expect(stack()).not.toContain('reader')
})

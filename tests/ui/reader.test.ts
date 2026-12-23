/**
 * Il lettore fuori dallo schermo intero (spec §7.4): le pagine una sotto l'altra, la pagina ricordata
 * (anche quando la scheda ne indica una che non esiste, Review Focus 2), il salvataggio mentre si scorre,
 * il pulsante dello schermo intero con l'icona a quattro angoli e Indietro che torna all'elenco.
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { documentSource } from '../../src/platform/documentFiles'
import { openPdf } from '../../src/platform/pdf'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putDocumentRow } from '../db/helpers'
import { mountApp, openFromMenu, pressBack, screen, stack } from './helpers'

const env = vi.hoisted(() => ({
  pageCount: 18,
  // la misura di una pagina: di base un A4, ma la 3 può essere una tavola orizzontale
  sizes: {} as Record<number, { width: number; height: number }>,
  chieste: [] as number[],
}))

vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['d1.pdf']),
  pickPdf: vi.fn(async () => null),
  copyToPrivate: vi.fn(async () => {}),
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
      pageCount: env.pageCount,
      pageSize: vi.fn(async (n: number) => {
        env.chieste.push(n)
        return env.sizes[n] ?? { width: 595, height: 842 }
      }),
      renderPage: vi.fn(async () => {}),
      close: vi.fn(),
    })),
  }
})

enableAutoUnmount(afterEach)
afterEach(() => {
  env.pageCount = 18
  env.sizes = {}
  env.chieste = []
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
  // il file della cartella privata viene dato a PDF.js come sorgente (un indirizzo su Android, i byte nel browser)
  expect(documentSource).toHaveBeenCalledWith('d1.pdf')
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
  await vi.waitFor(async () => expect((await repo.documents('pdf'))[0].lastPage).toBe(3))
})

test('la pagina in vista si conta rispetto al lettore, non alla barra in alto', async () => {
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page')).toHaveLength(18))
  const box = reader(wrapper).get('.reader').element as HTMLElement
  // la barra in alto sposta tutto di 100px: le pagine cominciano da lì, ma lo scorrimento parte da zero
  Object.defineProperty(box, 'offsetTop', { value: 100, configurable: true })
  reader(wrapper).findAll('.page').forEach((pagina, i) => {
    Object.defineProperty(pagina.element, 'offsetTop', { value: 100 + i * 100, configurable: true })
  })
  box.scrollTop = 200
  box.dispatchEvent(new Event('scroll'))
  await vi.waitFor(() => expect(paginaInVista(wrapper)).toBe(3))
})

test('si preparano tutte le pagine che si vedono, e una in più: nessuna resta bianca', async () => {
  // le slide sono basse e in verticale se ne vedono quattro: la quarta restava bianca
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page')).toHaveLength(18))
  const box = reader(wrapper).get('.reader').element as HTMLElement
  Object.defineProperty(box, 'clientHeight', { value: 450, configurable: true })
  reader(wrapper).findAll('.page').forEach((pagina, i) => {
    Object.defineProperty(pagina.element, 'offsetTop', { value: i * 100, configurable: true })
  })
  env.chieste = []
  box.scrollTop = 300
  box.dispatchEvent(new Event('scroll'))
  // in cima la 4, in fondo si vede un pezzo della 8, più la 9 di scorta; la 10 no
  await vi.waitFor(() => expect(env.chieste).toContain(9))
  expect(env.chieste).toContain(8)
  expect(env.chieste).not.toContain(10)
})

test('una pagina di cui non si sa ancora la forma prende quella già letta, non un A4', async () => {
  // in un mazzo di slide le pagine non ancora lette erano alte il doppio, e accorciandosi scoprivano pagine bianche
  for (let n = 1; n <= 18; n++) env.sizes[n] = { width: 1600, height: 900 }
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(env.chieste).toContain(3))
  expect(env.chieste).not.toContain(18)
  expect(reader(wrapper).findAll('.page')[17].attributes('style')).toContain('1 / 0.5625')
})

test('se leggendo le forme entra in vista un\'altra pagina, si prepara anche quella', async () => {
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page')).toHaveLength(18))
  const box = reader(wrapper).get('.reader').element as HTMLElement
  Object.defineProperty(box, 'clientHeight', { value: 450, configurable: true })
  // le pagine sono alte 200 finché non si legge la 6, poi 100: se ne vedono di più
  reader(wrapper).findAll('.page').forEach((pagina, i) => {
    Object.defineProperty(pagina.element, 'offsetTop', { get: () => (i <= 3 ? i * 100 : 300 + (i - 3) * (env.chieste.includes(6) ? 100 : 200)), configurable: true })
  })
  env.chieste = []
  box.scrollTop = 300
  box.dispatchEvent(new Event('scroll'))
  await vi.waitFor(() => expect(env.chieste).toContain(9))
})

test('ogni pagina prende la sua forma, non quella della prima', async () => {
  // una dispensa con una tavola orizzontale in mezzo: quella pagina non deve uscire schiacciata
  env.sizes = { 3: { width: 842, height: 595 } }
  const { wrapper } = await openReader()
  await vi.waitFor(() => expect(env.chieste).toContain(3))
  const forme = reader(wrapper).findAll('.page').map(pagina => pagina.attributes('style') ?? '')
  // la 1 è alta (A4), la 3 è larga
  expect(forme[0]).toContain('1 / 1.41')
  expect(forme[2]).toContain('1 / 0.70')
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

test('se il PDF non si apre quando si è già usciti, non si chiude la schermata di nessun altro', async () => {
  let fallisci = () => {}
  vi.mocked(openPdf).mockImplementationOnce(() => new Promise((_, no) => {
    fallisci = () => no(new Error('Invalid PDF structure'))
  }))
  const { wrapper, db } = await mountApp()
  await putDocumentRow(db, { id: 'a', fileName: 'd1.pdf', name: 'Reti' })
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(screen(wrapper, 'Leggere').findAll('.row')).toHaveLength(1))
  vi.mocked(openPdf).mockClear()
  await screen(wrapper, 'Leggere').get('.row-main').trigger('click')
  await vi.waitFor(() => expect(openPdf).toHaveBeenCalled())
  // Indietro prima che l'apertura fallisca: si è di nuovo sull'elenco, e lì si deve restare
  pressBack()
  await vi.waitFor(() => expect(stack()).toEqual(['read']))
  fallisci()
  await new Promise(r => setTimeout(r, 30))
  expect(stack()).toEqual(['read'])
  expect(useSnackbar().state.visible).toBe(false)
})

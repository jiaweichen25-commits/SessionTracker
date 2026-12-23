/**
 * Lo schermo intero del lettore (spec §7.5 e §7.6): una pagina alla volta, il gesto che la gira,
 * i comandi che spariscono da soli e che, spariti, non ricevono tocchi, «Riduci» che resta sempre visibile
 * con la pagina ingrandita, e l'uscita che resta sulla stessa pagina senza portare via la barra in alto.
 */
import { SystemBars } from '@capacitor/core'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putDocumentRow } from '../db/helpers'
import { mountApp, openFromMenu, screen } from './helpers'

const env = vi.hoisted(() => ({ native: true, chieste: [] as number[] }))

vi.mock('@capacitor/core', async importOriginal => {
  const actual = await importOriginal<typeof import('@capacitor/core')>()
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => env.native },
    SystemBars: { ...actual.SystemBars, hide: vi.fn(async () => {}), show: vi.fn(async () => {}), setStyle: vi.fn(async () => {}) },
  }
})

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
      pageCount: 32,
      pageSize: vi.fn(async (n: number) => {
        env.chieste.push(n)
        return { width: 595, height: 842 }
      }),
      renderPage: vi.fn(async () => {}),
      close: vi.fn(),
    })),
  }
})

enableAutoUnmount(afterEach)
afterEach(() => {
  env.native = true
  env.chieste = []
  vi.useRealTimers()
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

// la larghezza finta dello schermo intero: la soglia del gesto è un quinto, cioè 80px
const W = 400
const reader = (w: VueWrapper) => screen(w, 'Lettore')
const full = (w: VueWrapper) => reader(w).get('.full')
const wrap = (w: VueWrapper) => reader(w).get('.sheetWrap')
const bar = (w: VueWrapper) => reader(w).get('.fullBar')
const esci = (w: VueWrapper) => reader(w).get('[aria-label="Torna allo schermo normale"]')
const riduci = (w: VueWrapper) => reader(w).find('.zoomTag')

/** Apre «Leggere», tocca il PDF, entra a schermo intero e dà misure finte alla pagina. */
async function enterFullscreen(over: Parameters<typeof putDocumentRow>[1] = {}) {
  const { wrapper, db, repo } = await mountApp()
  await putDocumentRow(db, { id: 'a', fileName: 'd1.pdf', name: 'Reti — lezione 4', pageCount: 32, ...over })
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(screen(wrapper, 'Leggere').findAll('.row').length).toBe(1))
  await screen(wrapper, 'Leggere').get('.row-main').trigger('click')
  await vi.waitFor(() => expect(reader(wrapper).findAll('.page').length).toBe(32))
  await reader(wrapper).get('[aria-label="Schermo intero"]').trigger('click')
  await vi.waitFor(() => expect(reader(wrapper).find('.full').exists()).toBe(true))
  // il dito tocca la pagina, ma ad ascoltarlo e a dare la larghezza è tutto lo schermo intero
  const el = wrap(wrapper).element as HTMLElement
  const strato = full(wrapper).element as HTMLElement
  strato.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: 600, right: W, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  strato.setPointerCapture = vi.fn()
  return { wrapper, db, repo, el }
}

/** Manda un evento pointer alla pagina, come farebbe il dito. */
const fire = (el: HTMLElement, type: string, x: number, over: Record<string, unknown> = {}) =>
  el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 300, pointerId: 1, isPrimary: true, button: 0, bubbles: true, ...over }))

/** Un trascinamento completo, da `da` a `a`. */
function drag(el: HTMLElement, da: number, a: number) {
  fire(el, 'pointerdown', da)
  fire(el, 'pointermove', a)
  fire(el, 'pointerup', a)
}

test('entrando nasconde le barre di sistema, uscendo le rimette', async () => {
  const { wrapper } = await enterFullscreen()
  expect(SystemBars.hide).toHaveBeenCalled()
  await esci(wrapper).trigger('click')
  await vi.waitFor(() => expect(SystemBars.show).toHaveBeenCalled())
  expect(reader(wrapper).find('.full').exists()).toBe(false)
})

test('mostra una pagina sola, con il numero di pagina', async () => {
  const { wrapper } = await enterFullscreen({ lastPage: 4 })
  expect(full(wrapper).findAll('.page')).toHaveLength(1)
  expect(reader(wrapper).get('.pgCount').text()).toBe('4 / 32')
})

test('il gesto gira pagina', async () => {
  const { wrapper, el } = await enterFullscreen({ lastPage: 4 })
  // dalla metà destra verso sinistra: pagina dopo
  drag(el, 300, 100)
  await vi.waitFor(() => expect(reader(wrapper).get('.pgCount').text()).toBe('5 / 32'))
  // verso destra: pagina prima
  drag(el, 100, 300)
  await vi.waitFor(() => expect(reader(wrapper).get('.pgCount').text()).toBe('4 / 32'))
})

test('i comandi spariscono da soli e tornano a un tocco', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { wrapper, el } = await enterFullscreen()
  expect(bar(wrapper).classes()).not.toContain('idle')
  vi.advanceTimersByTime(4000)
  await wrapper.vm.$nextTick()
  expect(bar(wrapper).classes()).toContain('idle')
  fire(el, 'pointerdown', 200)
  fire(el, 'pointerup', 200)
  await wrapper.vm.$nextTick()
  expect(bar(wrapper).classes()).not.toContain('idle')
})

test('i comandi spariti non ricevono tocchi', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { wrapper } = await enterFullscreen()
  vi.advanceTimersByTime(4000)
  await wrapper.vm.$nextTick()
  expect(bar(wrapper).classes()).toContain('idle')
  // un tocco dove sta il pulsantino invisibile non deve far uscire dallo schermo intero
  await esci(wrapper).trigger('click')
  expect(reader(wrapper).find('.full').exists()).toBe(true)
  // e quel tocco riaccende i comandi
  expect(bar(wrapper).classes()).not.toContain('idle')
})

test('«Riduci» compare solo con la pagina ingrandita, e non sparisce mai', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { wrapper, el } = await enterFullscreen()
  expect(riduci(wrapper).exists()).toBe(false)
  // doppio tocco: ingrandisce
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await wrapper.vm.$nextTick()
  expect(riduci(wrapper).exists()).toBe(true)
  // i comandi spariscono, «Riduci» no
  vi.advanceTimersByTime(4000)
  await wrapper.vm.$nextTick()
  expect(bar(wrapper).classes()).toContain('idle')
  expect(riduci(wrapper).exists()).toBe(true)
  expect(riduci(wrapper).classes()).not.toContain('idle')
})

test('«Riduci» rimette l\'ingrandimento a posto', async () => {
  const { wrapper, el } = await enterFullscreen()
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await wrapper.vm.$nextTick()
  expect(full(wrapper).classes()).toContain('zoomed')
  await riduci(wrapper).trigger('click')
  expect(full(wrapper).classes()).not.toContain('zoomed')
  expect(riduci(wrapper).exists()).toBe(false)
})

test('con la pagina ingrandita il trascinamento non gira pagina', async () => {
  const { wrapper, el } = await enterFullscreen({ lastPage: 4 })
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await wrapper.vm.$nextTick()
  drag(el, 300, 100)
  await wrapper.vm.$nextTick()
  expect(reader(wrapper).get('.pgCount').text()).toBe('4 / 32')
})

test('uscendo si resta sulla stessa pagina, senza portare via la barra in alto', async () => {
  const { wrapper, el, repo } = await enterFullscreen({ lastPage: 4 })
  // scrollIntoView scorrerebbe anche i contenitori sopra e si porterebbe via la barra in alto (dal mockup)
  const into = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
  drag(el, 300, 100)
  await vi.waitFor(() => expect(reader(wrapper).get('.pgCount').text()).toBe('5 / 32'))
  await esci(wrapper).trigger('click')
  await vi.waitFor(() => expect(reader(wrapper).find('.full').exists()).toBe(false))
  expect(into).not.toHaveBeenCalled()
  expect(reader(wrapper).get('.reader').attributes('data-page')).toBe('5')
  await vi.waitFor(async () => expect((await repo.documents('pdf'))[0].lastPage).toBe(5))
  into.mockRestore()
})

test('a schermo intero la pagina si rimisura quando la finestra cambia', async () => {
  const { wrapper } = await enterFullscreen()
  // girare il telefono non deve far perdere la pagina: resta la stessa, e si rimisura
  window.dispatchEvent(new Event('resize'))
  await wrapper.vm.$nextTick()
  expect(reader(wrapper).get('.pgCount').text()).toBe('1 / 32')
  expect(full(wrapper).findAll('.page')).toHaveLength(1)
})

test('a schermo intero chiede la misura della pagina che sta mostrando', async () => {
  // un PDF con pagine di forma diversa non deve essere misurato una volta sola sulla pagina 1
  const { wrapper, el } = await enterFullscreen({ lastPage: 4 })
  await vi.waitFor(() => expect(env.chieste).toContain(4))
  drag(el, 300, 100)
  await vi.waitFor(() => expect(reader(wrapper).get('.pgCount').text()).toBe('5 / 32'))
  await vi.waitFor(() => expect(env.chieste).toContain(5))
})

test('due pagine girate in fretta non fanno scattare il doppio tocco', async () => {
  const { wrapper, el } = await enterFullscreen({ lastPage: 4 })
  // ogni trascinamento si porta dietro un clic: due di fila non devono ingrandire la pagina
  drag(el, 300, 100)
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  drag(el, 300, 100)
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await wrapper.vm.$nextTick()
  expect(full(wrapper).classes()).not.toContain('zoomed')
  expect(riduci(wrapper).exists()).toBe(false)
})

/** Dà allo schermo intero una misura finta (happy-dom non impagina) e lo fa rimisurare. */
async function misura(wrapper: VueWrapper, w = 400, h = 800) {
  const box = full(wrapper).element as HTMLElement
  box.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h, right: w, bottom: h, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  window.dispatchEvent(new Event('resize'))
}

test('la pagina riempie la larghezza, e i comandi stanno sopra di lei', async () => {
  // il nero attorno alla pagina è spazio sprecato: la pagina prende tutta la larghezza
  // e il numero di pagina e il pulsantino vanno sul bianco
  const { wrapper } = await enterFullscreen()
  await misura(wrapper)
  // una A4 larga 400: alta 400 × 842/595 = 566, che dentro 800 ci sta ancora
  await vi.waitFor(() => expect(reader(wrapper).get('.full .page').attributes('style')).toContain('400px'))
  const cornice = reader(wrapper).get('.pageFrame').attributes('style') ?? ''
  expect(cornice).toContain('400px')
  expect(cornice).toMatch(/height: 56[0-9]/)
  expect(reader(wrapper).find('.pageFrame .pgCount').exists()).toBe(true)
  expect(reader(wrapper).find('.pageFrame [aria-label="Torna allo schermo normale"]').exists()).toBe(true)
})

test('girando il telefono la pagina esce dallo schermo in altezza, e dentro si scorre', async () => {
  const { wrapper } = await enterFullscreen()
  // schermo orizzontale: 800×400
  await misura(wrapper, 800, 400)
  await vi.waitFor(() => expect(reader(wrapper).get('.full .page').attributes('style')).toContain('800px'))
  const pagina = reader(wrapper).get('.full .page').attributes('style') ?? ''
  const alta = Number(/height: ([0-9.]+)px/.exec(pagina)?.[1])
  expect(alta).toBeGreaterThan(400)
  // il contenitore che scorre c'è, e lascia al dito lo scorrimento in su e in giù
  expect(reader(wrapper).get('.fullScroll').attributes('style')).toContain('pan-y')
})

test('con la pagina ingrandita i comandi restano dentro lo schermo', async () => {
  const { wrapper, el } = await enterFullscreen()
  await misura(wrapper)
  await vi.waitFor(() => expect(reader(wrapper).get('.pageFrame').attributes('style')).toContain('400px'))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await wrapper.vm.$nextTick()
  await vi.waitFor(() => expect(reader(wrapper).get('.full').classes()).toContain('zoomed'))
  // ingrandita la pagina è più grande dello schermo: la cornice dei comandi si ferma allo schermo
  const stile = reader(wrapper).get('.pageFrame').attributes('style') ?? ''
  expect(stile).toContain('400px')
  expect(stile).toContain('800px')
  expect(reader(wrapper).find('.pageFrame .zoomTag').exists()).toBe(true)
})

/** Due dita che si allargano (o si stringono) sulla pagina. */
function pizzica(el: HTMLElement, da: [number, number], a: [number, number]) {
  const ev = (tipo: string, x: number, id: number) =>
    el.dispatchEvent(new PointerEvent(tipo, { clientX: x, clientY: 300, pointerId: id, isPrimary: id === 1, button: 0, bubbles: true }))
  ev('pointerdown', da[0], 1)
  ev('pointerdown', da[1], 2)
  ev('pointermove', a[0], 1)
  ev('pointermove', a[1], 2)
  ev('pointerup', a[0], 1)
  ev('pointerup', a[1], 2)
}

test('a schermo intero due dita ingrandiscono la pagina (spec §7.5)', async () => {
  const { wrapper, el } = await enterFullscreen({ lastPage: 4 })
  await misura(wrapper)
  expect(riduci(wrapper).exists()).toBe(false)
  pizzica(el, [150, 250], [60, 340])
  await wrapper.vm.$nextTick()
  expect(full(wrapper).classes()).toContain('zoomed')
  expect(riduci(wrapper).exists()).toBe(true)
})

test('due dita che si stringono rimpiccioliscono fino alla pagina intera', async () => {
  const { wrapper, el } = await enterFullscreen({ lastPage: 4 })
  await misura(wrapper)
  pizzica(el, [150, 250], [40, 360])
  await wrapper.vm.$nextTick()
  expect(full(wrapper).classes()).toContain('zoomed')
  pizzica(el, [40, 360], [190, 210])
  await wrapper.vm.$nextTick()
  expect(full(wrapper).classes()).not.toContain('zoomed')
  expect(riduci(wrapper).exists()).toBe(false)
})

test('ingrandita con due dita, il trascinamento non gira pagina', async () => {
  const { wrapper, el } = await enterFullscreen({ lastPage: 4 })
  await misura(wrapper)
  pizzica(el, [150, 250], [60, 340])
  await wrapper.vm.$nextTick()
  drag(el, 300, 100)
  await wrapper.vm.$nextTick()
  expect(reader(wrapper).get('.pgCount').text()).toBe('4 / 32')
})

test('alla fine del PDF il gesto non va oltre', async () => {
  const { wrapper, el } = await enterFullscreen({ lastPage: 32 })
  drag(el, 300, 100)
  await wrapper.vm.$nextTick()
  expect(reader(wrapper).get('.pgCount').text()).toBe('32 / 32')
})

test('il gesto che comincia sopra il numero di pagina gira pagina', async () => {
  // con una pagina bassa i comandi stanno a metà schermo, proprio dove si appoggia il pollice (spec Immagini §7.6)
  const { wrapper } = await enterFullscreen({ lastPage: 4 })
  drag(reader(wrapper).get('.pgCount').element as HTMLElement, 300, 100)
  await vi.waitFor(() => expect(reader(wrapper).get('.pgCount').text()).toBe('5 / 32'))
})

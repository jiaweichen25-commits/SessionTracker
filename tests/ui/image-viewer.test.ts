/**
 * Le immagini a schermo intero (spec Immagini §7.6): un tocco apre proprio quella, si scorre nell'ordine dell'elenco con quel filtro,
 * nome, numero e immagine restano sempre della stessa anche scorrendo in fretta (Review Focus 2), una che non si apre lo dice
 * e non blocca le altre, e uscendo si ritrova l'elenco.
 */
import { SystemBars } from '@capacitor/core'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { listDocumentFiles } from '../../src/platform/documentFiles'
import { type ImageSource, imageSource } from '../../src/platform/images'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putImageRow } from '../db/helpers'
import { mountApp, openFromMenu, pressBack, screen, stack } from './helpers'

// Android solo a schermo intero (per le barre di sistema): l'app si monta come nel browser, dove Indietro è il tasto Esc.
const env = vi.hoisted(() => ({ native: false }))
vi.mock('@capacitor/core', async importOriginal => {
  const actual = await importOriginal<typeof import('@capacitor/core')>()
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => env.native },
    SystemBars: { ...actual.SystemBars, hide: vi.fn(async () => {}), show: vi.fn(async () => {}), setStyle: vi.fn(async () => {}) },
  }
})
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['a.png', 'b.png', 'c.png']),
  deleteDocuments: vi.fn(async () => {}),
}))
vi.mock('../../src/platform/images', () => ({
  ImageRefusedError: class extends Error {},
  pickImages: vi.fn(async () => []),
  openImage: vi.fn(),
  imageSource: vi.fn(),
}))

/** Gli indirizzi liberati, per nome del file. */
let liberati: string[] = []
const sorgente = (f: string): ImageSource => ({ url: `https://foto/${f}`, release: () => liberati.push(f) })

enableAutoUnmount(afterEach)
beforeEach(() => {
  liberati = []
  env.native = false
  vi.mocked(imageSource).mockImplementation(async f => sorgente(f))
})
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

const imagesScreen = (w: VueWrapper) => screen(w, 'Immagini')
const rows = (w: VueWrapper) => imagesScreen(w).findAll('.row')
const viewer = (w: VueWrapper) => screen(w, 'Immagine a schermo intero')
const conto = (w: VueWrapper) => viewer(w).get('.pgCount').text()
const nome = (w: VueWrapper) => viewer(w).get('.fullName').text()
const src = (w: VueWrapper) => viewer(w).findAll('img').map(i => i.attributes('src'))

/** Tre immagini, «Prima», «Seconda» e «Terza» (dall'alto); la prima e la terza sono in Networking. */
async function withImages() {
  const { wrapper, db, repo } = await mountApp()
  const net = await repo.addCategory({ name: 'Networking', kind: 'image', colorIndex: 2, shape: 'square' })
  await putImageRow(db, { id: 'a', fileName: 'a.png', name: 'Prima', categoryId: net.id, createdAt: 3 })
  await putImageRow(db, { id: 'b', fileName: 'b.png', name: 'Seconda', createdAt: 2 })
  await putImageRow(db, { id: 'c', fileName: 'c.png', name: 'Terza', categoryId: net.id, createdAt: 1 })
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(3))
  return { wrapper, db, repo }
}

/** Tocca la riga con quel nome e dà allo schermo intero una misura finta. */
async function apri(w: VueWrapper, name: string) {
  env.native = true
  await rows(w).find(r => r.get('.headline').text() === name)!.get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['images', 'viewer']))
  const full = viewer(w).get('.full').element as HTMLElement
  full.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 800, right: 400, bottom: 800, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  full.setPointerCapture = vi.fn()
  window.dispatchEvent(new Event('resize'))
  await w.vm.$nextTick()
}

/** Un trascinamento: verso sinistra (`avanti`) o verso destra. */
function scorri(w: VueWrapper, avanti = true) {
  const el = viewer(w).get('.sheetWrap').element
  const [da, a] = avanti ? [300, 100] : [100, 300]
  for (const [type, x] of [['pointerdown', da], ['pointermove', a], ['pointerup', a]] as const) {
    el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 300, pointerId: 1, isPrimary: true, button: 0, bubbles: true }))
  }
}

/** L'immagine finisce di caricarsi, grande così. */
async function caricata(w: VueWrapper, width: number, height: number) {
  await vi.waitFor(() => expect(viewer(w).find('img').exists()).toBe(true))
  const img = viewer(w).get('img')
  Object.defineProperties(img.element, { naturalWidth: { value: width, configurable: true }, naturalHeight: { value: height, configurable: true } })
  await img.trigger('load')
}

test('un tocco apre quell\'immagine a schermo intero', async () => {
  const { wrapper } = await withImages()
  await apri(wrapper, 'Seconda')
  expect(conto(wrapper)).toBe('2 / 3')
  expect(nome(wrapper)).toBe('Seconda')
  await vi.waitFor(() => expect(src(wrapper)).toEqual(['https://foto/b.png']))
  expect(viewer(wrapper).get('img').attributes('alt')).toBe('Seconda')
  expect(SystemBars.hide).toHaveBeenCalled()
  // finché non si è caricata non si vede, poi prende la sua forma
  expect(viewer(wrapper).get('img').classes()).not.toContain('shown')
  await caricata(wrapper, 1000, 500)
  expect(viewer(wrapper).get('img').classes()).toContain('shown')
  expect(viewer(wrapper).get('.full .page').attributes('style')).toContain('height: 200px')
})

test('con un\'immagine bassa e larga il nome e il pulsantino non si coprono', async () => {
  const { wrapper } = await withImages()
  await apri(wrapper, 'Prima')
  await caricata(wrapper, 1000, 100)
  expect(viewer(wrapper).get('.pageFrame').attributes('style')).toContain('height: 128px')
})

test('si scorre nell\'ordine dell\'elenco, e ai due capi non si va oltre', async () => {
  const { wrapper } = await withImages()
  await apri(wrapper, 'Prima')
  scorri(wrapper, false)
  await wrapper.vm.$nextTick()
  expect(conto(wrapper)).toBe('1 / 3')
  for (const [n, name, file] of [[2, 'Seconda', 'b'], [3, 'Terza', 'c']]) {
    scorri(wrapper)
    await vi.waitFor(() => expect(src(wrapper)).toEqual([`https://foto/${file}.png`]))
    expect(conto(wrapper)).toBe(`${n} / 3`)
    expect(nome(wrapper)).toBe(name)
  }
  scorri(wrapper)
  await wrapper.vm.$nextTick()
  expect(conto(wrapper)).toBe('3 / 3')
})

test('cambiando immagine si riparte dall\'alto', async () => {
  const { wrapper } = await withImages()
  await apri(wrapper, 'Prima')
  const scroll = viewer(wrapper).get('.fullScroll').element
  scroll.scrollTop = 300
  scorri(wrapper)
  await vi.waitFor(() => expect(conto(wrapper)).toBe('2 / 3'))
  expect(scroll.scrollTop).toBe(0)
})

test('con un filtro si scorre solo quella categoria', async () => {
  const { wrapper } = await withImages()
  await imagesScreen(wrapper).findAll('.filter .chip')[2].trigger('click')
  await apri(wrapper, 'Prima')
  expect(conto(wrapper)).toBe('1 / 2')
  scorri(wrapper)
  await vi.waitFor(() => expect(nome(wrapper)).toBe('Terza'))
})

test('le immagini con «File mancante» si saltano', async () => {
  vi.mocked(listDocumentFiles).mockResolvedValueOnce(['a.png', 'c.png'])
  const { wrapper } = await withImages()
  await vi.waitFor(() => expect(rows(wrapper)[1].text()).toContain('File mancante'))
  await apri(wrapper, 'Prima')
  expect(conto(wrapper)).toBe('1 / 2')
  scorri(wrapper)
  await vi.waitFor(() => expect(nome(wrapper)).toBe('Terza'))
})

test.each([
  ['il pulsantino', (w: VueWrapper) => viewer(w).get('[aria-label="Torna all\'elenco"]').trigger('click')],
  ['Indietro', async () => pressBack()],
])('%s torna all\'elenco, con lo stesso filtro, e le barre ricompaiono', async (_, esci) => {
  const { wrapper } = await withImages()
  await imagesScreen(wrapper).findAll('.filter .chip')[2].trigger('click')
  await apri(wrapper, 'Terza')
  vi.mocked(SystemBars.show).mockClear()
  await esci(wrapper)
  await vi.waitFor(() => expect(stack()).toEqual(['images']))
  await vi.waitFor(() => expect(SystemBars.show).toHaveBeenCalled())
  expect(imagesScreen(wrapper).findAll('.filter .chip')[2].attributes('aria-pressed')).toBe('true')
  expect(rows(wrapper)).toHaveLength(2)
})

test.each([
  ['l\'immagine è rovinata', async (w: VueWrapper) => {
    await vi.waitFor(() => expect(viewer(w).find('img').exists()).toBe(true))
    await viewer(w).get('img').trigger('error')
  }],
  ['non ha misure', (w: VueWrapper) => caricata(w, 0, 0)],
  ['il file non si legge', async () => {}],
])('se %s lo dice, e si può andare oltre', async (caso, rompi) => {
  if (caso === 'il file non si legge') vi.mocked(imageSource).mockRejectedValueOnce(new Error('sparito'))
  const { wrapper } = await withImages()
  await apri(wrapper, 'Prima')
  await rompi(wrapper)
  await vi.waitFor(() => expect(viewer(wrapper).text()).toContain('Questa immagine non si apre.'))
  expect(viewer(wrapper).get('.broken .ms').text()).toBe('broken_image')
  expect(viewer(wrapper).find('img').exists()).toBe(false)
  scorri(wrapper)
  await vi.waitFor(() => expect(src(wrapper)).toEqual(['https://foto/b.png']))
  expect(viewer(wrapper).text()).not.toContain('Questa immagine non si apre.')
})

test('un\'importazione che finisce intanto non cambia la sequenza', async () => {
  const { wrapper, db } = await withImages()
  await apri(wrapper, 'Prima')
  await putImageRow(db, { id: 'd', fileName: 'd.png', name: 'Nuova', createdAt: 9 })
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(4))
  expect(conto(wrapper)).toBe('1 / 3')
  expect(nome(wrapper)).toBe('Prima')
})

test('scorrendo in fretta restano insieme nome, numero e immagine', async () => {
  // Review Focus 2: la sorgente della seconda arriva dopo quella della terza
  let seconda = () => {}
  vi.mocked(imageSource).mockImplementation(f =>
    f === 'b.png' ? new Promise(r => { seconda = () => r(sorgente(f)) }) : Promise.resolve(sorgente(f)))
  const { wrapper } = await withImages()
  await apri(wrapper, 'Prima')
  await vi.waitFor(() => expect(src(wrapper)).toEqual(['https://foto/a.png']))
  scorri(wrapper)
  await vi.waitFor(() => expect(conto(wrapper)).toBe('2 / 3'))
  // la prima non resta sotto il nome della seconda
  expect(src(wrapper)).toEqual([])
  scorri(wrapper)
  await vi.waitFor(() => expect(src(wrapper)).toEqual(['https://foto/c.png']))
  seconda()
  await vi.waitFor(() => expect(liberati).toEqual(['a.png', 'b.png']))
  expect(conto(wrapper)).toBe('3 / 3')
  expect(nome(wrapper)).toBe('Terza')
  expect(src(wrapper)).toEqual(['https://foto/c.png'])
})

test('uscendo si liberano gli indirizzi, anche quelli che arrivano dopo', async () => {
  const { wrapper } = await withImages()
  await apri(wrapper, 'Prima')
  await vi.waitFor(() => expect(src(wrapper)).toHaveLength(1))
  pressBack()
  await vi.waitFor(() => expect(liberati).toEqual(['a.png']))
  let tardi = () => {}
  vi.mocked(imageSource).mockImplementationOnce(f => new Promise(r => { tardi = () => r(sorgente(f)) }))
  await apri(wrapper, 'Terza')
  pressBack()
  await vi.waitFor(() => expect(stack()).toEqual(['images']))
  tardi()
  await vi.waitFor(() => expect(liberati).toEqual(['a.png', 'c.png']))
})

test('il caricamento finito tardi dell\'immagine di prima non tocca quella nuova', async () => {
  // Review Focus 2: il browser manda gli eventi anche all'<img> già tolto dalla pagina
  const { wrapper } = await withImages()
  await apri(wrapper, 'Prima')
  await vi.waitFor(() => expect(src(wrapper)).toEqual(['https://foto/a.png']))
  const vecchia = viewer(wrapper).get('img').element
  Object.defineProperties(vecchia, { naturalWidth: { value: 1000 }, naturalHeight: { value: 100 } })
  scorri(wrapper)
  await vi.waitFor(() => expect(src(wrapper)).toEqual(['https://foto/b.png']))
  await caricata(wrapper, 500, 1000)
  expect(viewer(wrapper).get('.full .page').attributes('style')).toContain('height: 800px')
  vecchia.dispatchEvent(new Event('load'))
  await wrapper.vm.$nextTick()
  expect(viewer(wrapper).get('.full .page').attributes('style')).toContain('height: 800px')
  vecchia.dispatchEvent(new Event('error'))
  await wrapper.vm.$nextTick()
  expect(src(wrapper)).toEqual(['https://foto/b.png'])
  expect(viewer(wrapper).text()).not.toContain('Questa immagine non si apre.')
})

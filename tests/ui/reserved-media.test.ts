/**
 * «Riservata» negli elenchi di «Leggere», «Immagini» e «Audio» (spec Riservata nei media): il chip che filtra, lo scudo nella riga e al
 * posto dell'anteprima, impronta o PIN per aprire e per modificare, e i due gruppi, normali e riservati, che non si mescolano scorrendo.
 * Impronta, cartella privata, PDF, immagini e lettore degli audio sono finti.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import type { Repo } from '../../src/db/repo'
import type { SessionDb } from '../../src/db/schema'
import { useLayers } from '../../src/ui/layers'
import { useTaskSheet } from '../../src/ui/sheets'
import { useSnackbar } from '../../src/ui/snackbar'
import { putAudioRow, putDocumentRow, putImageRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { longPress, mountApp, openFromMenu, screen, settle, sheet, stack } from './helpers'

const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(async () => true), unlock: vi.fn(), setSecureScreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => lock)
/** I file che mancano nella cartella privata; gli altri ci sono tutti. */
const env = vi.hoisted(() => ({ present: [] as string[] }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => env.present),
  deleteDocuments: vi.fn(async () => {}),
  documentSource: vi.fn(async () => ({ url: 'x', data: async () => new Uint8Array() })),
}))
vi.mock('../../src/platform/pdf', () => ({
  PdfPasswordError: class extends Error {},
  openPdf: vi.fn(async () => ({ pageCount: 2, pageSize: async () => ({ width: 595, height: 842 }), renderPage: async () => {}, close: () => {} })),
}))
vi.mock('../../src/platform/images', () => ({
  ImageRefusedError: class extends Error {},
  pickImages: vi.fn(async () => []),
  openImage: vi.fn(),
  imageSource: vi.fn(async (f: string) => ({ url: `https://foto/${f}`, release: () => {} })),
}))
vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))

enableAutoUnmount(afterEach)
beforeEach(() => {
  env.present = ['n.x', 'r.x', 'n2.x', 'r2.x', 'n3.x']
  lock.unlock.mockResolvedValue(true)
})
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
  vi.clearAllMocks()
})

/** Le tre sezioni: come si aprono, il chip senza filtro, la schermata che apre un tocco e lo stato vuoto del filtro. */
const SECTIONS = [
  { title: 'Leggere', kind: 'pdf', all: 'Tutti', opened: ['read', 'reader'], empty: 'Nessun PDF in questa categoria' },
  { title: 'Immagini', kind: 'image', all: 'Tutte', opened: ['images', 'viewer'], empty: 'Nessuna immagine in questa categoria' },
  { title: 'Audio', kind: 'audio', all: 'Tutti', opened: ['audio', 'player'], empty: 'Nessun audio in questa categoria' },
] as const
type Section = (typeof SECTIONS)[number]
const PUT = { pdf: putDocumentRow, image: putImageRow, audio: putAudioRow }

const rows = (w: VueWrapper, s: Section) => screen(w, s.title).findAll('.row')
const names = (w: VueWrapper, s: Section) => rows(w, s).map(r => r.get('.headline').text())
const row = (w: VueWrapper, s: Section, name: string) => rows(w, s).find(r => r.get('.headline').text() === name)!.get('.row-main')
const chips = (w: VueWrapper, s: Section) => screen(w, s.title).findAll('.filter .chip')
/** I pezzi della riga di supporto, puntini compresi; davanti al testo c'è il nome dell'icona. */
const pieces = (w: VueWrapper, s: Section, name: string) => [...row(w, s, name).get('.supporting').element.children].map(e => e.textContent?.trim())

/** Una sezione aperta con una cosa normale («Dispensa») e una riservata («Contratto»), tutte e due nella categoria «Scuola». */
async function withTwo(s: Section, extra: (db: SessionDb, repo: Repo) => Promise<unknown> = async () => {}) {
  const { wrapper, db, repo } = await mountApp()
  const school = await repo.addCategory({ name: 'Scuola', kind: s.kind, colorIndex: 2, shape: 'square' })
  await PUT[s.kind](db, { id: 'n', fileName: 'n.x', name: 'Dispensa', categoryId: school.id, createdAt: new Date(2026, 11, 7).getTime() })
  await PUT[s.kind](db, { id: 'r', fileName: 'r.x', name: 'Contratto', categoryId: school.id, reserved: true, createdAt: new Date(2026, 11, 8).getTime() })
  await extra(db, repo)
  await openFromMenu(wrapper, s.title)
  await vi.waitFor(() => expect(rows(wrapper, s).length).toBeGreaterThanOrEqual(2))
  await vi.waitFor(() => expect(chips(wrapper, s)).toHaveLength(3))
  await settle(20)
  return { wrapper, db, repo, school }
}

describe.each(SECTIONS)('$title', s => {
  test('il chip «Riservata» sta dopo quello senza filtro e mostra solo i riservati', async () => {
    const { wrapper } = await withTwo(s)
    expect(chips(wrapper, s).map(c => c.text())).toEqual([`check${s.all}`, 'checkshield_lockRiservata', 'checksquareScuola'])
    await chips(wrapper, s)[1].trigger('click')
    expect(chips(wrapper, s).map(c => c.attributes('aria-pressed'))).toEqual(['false', 'true', 'false'])
    expect(names(wrapper, s)).toEqual(['Contratto'])
    // un riservato resta anche nella sua categoria
    await chips(wrapper, s)[2].trigger('click')
    expect(names(wrapper, s)).toEqual(['Contratto', 'Dispensa'])
  })

  test('la riga mette lo scudo e «Riservata» prima della categoria', async () => {
    const { wrapper } = await withTwo(s)
    expect(pieces(wrapper, s, 'Contratto').slice(0, 3)).toEqual(['shield_lockRiservata', '·', 'squareScuola'])
    expect(pieces(wrapper, s, 'Dispensa')[0]).toBe('squareScuola')
  })

  test('un tocco chiede impronta o PIN; annullando non si apre niente', async () => {
    const { wrapper } = await withTwo(s)
    lock.unlock.mockResolvedValueOnce(false)
    await row(wrapper, s, 'Contratto').trigger('click')
    await settle(50)
    expect(lock.unlock.mock.calls).toEqual([['Apri «Contratto»']])
    expect(stack()).toEqual([s.opened[0]])
    await row(wrapper, s, 'Contratto').trigger('click')
    await vi.waitFor(() => expect(stack()).toEqual(s.opened))
    expect(lock.unlock).toHaveBeenCalledTimes(2)
  })

  test('tenere premuto chiede impronta o PIN, poi apre il pannello', async () => {
    const { wrapper } = await withTwo(s)
    lock.unlock.mockResolvedValueOnce(false)
    await longPress(row(wrapper, s, 'Contratto'))
    await settle(50)
    expect(lock.unlock.mock.calls).toEqual([['Modifica «Contratto»']])
    expect(stack()).toEqual([s.opened[0]])
    await longPress(row(wrapper, s, 'Contratto'))
    await vi.waitFor(() => expect(stack()).toEqual([s.opened[0], 'sheet']))
    await vi.waitFor(() => expect((sheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Contratto'))
  })

  test('un file normale si apre e si modifica senza chiedere niente', async () => {
    const { wrapper } = await withTwo(s)
    await longPress(row(wrapper, s, 'Dispensa'))
    expect(stack()).toEqual([s.opened[0], 'sheet'])
    useLayers().close()
    await nextTick()
    await row(wrapper, s, 'Dispensa').trigger('click')
    await vi.waitFor(() => expect(stack()).toEqual(s.opened))
    expect(lock.unlock).not.toHaveBeenCalled()
  })

  test('il filtro «Riservata» vuoto lo dice come le altre categorie', async () => {
    const { wrapper } = await mountApp()
    await openFromMenu(wrapper, s.title)
    await vi.waitFor(() => expect(chips(wrapper, s)).toHaveLength(2))
    await chips(wrapper, s)[1].trigger('click')
    await vi.waitFor(() => expect(screen(wrapper, s.title).text()).toContain(s.empty))
  })
})

const [READ, IMAGES, AUDIO] = SECTIONS

test('doppio tocco: una sola richiesta, e si apre una volta', async () => {
  const { wrapper } = await withTwo(READ)
  let answer!: (ok: boolean) => void
  lock.unlock.mockReturnValueOnce(new Promise<boolean>(resolve => (answer = resolve)))
  await row(wrapper, READ, 'Contratto').trigger('click')
  await row(wrapper, READ, 'Contratto').trigger('click')
  answer(true)
  await vi.waitFor(() => expect(stack()).toEqual(['read', 'reader']))
  expect(lock.unlock).toHaveBeenCalledTimes(1)
})

test('l\'anteprima di un\'immagine riservata è lo scudo', async () => {
  const { wrapper } = await withTwo(IMAGES, async db => {
    await putImageRow(db, { id: 'r2', fileName: 'r2.x', name: 'Ricevuta', reserved: true, thumb: 'data:segreta' })
    await putImageRow(db, { id: 'n2', fileName: 'n2.x', name: 'Lavagna', thumb: 'data:normale' })
  })
  const thumb = row(wrapper, IMAGES, 'Ricevuta').get('.thumb')
  expect(thumb.find('img').exists()).toBe(false)
  expect(thumb.get('.ms').text()).toBe('shield_lock')
  expect(wrapper.html()).not.toContain('data:segreta')
  expect(row(wrapper, IMAGES, 'Lavagna').get('.thumb img').attributes('src')).toBe('data:normale')
})

test('riservata con «File mancante»: il tocco lo dice senza chiedere, tenerla premuta chiede', async () => {
  env.present = ['n.x']
  const { wrapper } = await withTwo(IMAGES)
  await vi.waitFor(() => expect(row(wrapper, IMAGES, 'Contratto').text()).toContain('File mancante'))
  await row(wrapper, IMAGES, 'Contratto').trigger('click')
  expect(wrapper.get('.snackbar').text()).toContain('Il file non c\'è più.')
  expect(lock.unlock).not.toHaveBeenCalled()
  await longPress(row(wrapper, IMAGES, 'Contratto'))
  await vi.waitFor(() => expect(stack()).toEqual(['images', 'sheet']))
  expect(lock.unlock).toHaveBeenCalledTimes(1)
})

test.each([
  ['un tocco', (w: VueWrapper) => row(w, IMAGES, 'Contratto').trigger('click')],
  ['una pressione lunga', (w: VueWrapper) => longPress(row(w, IMAGES, 'Contratto'))],
])('dopo %s, se intanto si è aperto altro non si apre niente sopra', async (_, touch) => {
  const { wrapper } = await withTwo(IMAGES)
  let answer!: (ok: boolean) => void
  lock.unlock.mockReturnValueOnce(new Promise<boolean>(resolve => (answer = resolve)))
  await touch(wrapper)
  const before = useTaskSheet().request.value
  useLayers().open('sheet')
  answer(true)
  await settle(50)
  expect(stack()).toEqual(['images', 'sheet'])
  expect(useTaskSheet().request.value).toBe(before)
})

test('eliminando una categoria il filtro «Riservata» resta', async () => {
  const { wrapper, repo, school } = await withTwo(READ)
  await chips(wrapper, READ)[1].trigger('click')
  await repo.deleteCategory(school.id)
  await vi.waitFor(() => expect(chips(wrapper, READ)).toHaveLength(2))
  expect(chips(wrapper, READ)[1].attributes('aria-pressed')).toBe('true')
  expect(names(wrapper, READ)).toEqual(['Contratto'])
})

test('da un\'immagine normale si scorrono le normali, da una riservata le riservate, con una sola richiesta', async () => {
  const { wrapper } = await withTwo(IMAGES, async db => {
    await putImageRow(db, { id: 'n2', fileName: 'n2.x', name: 'Lavagna', createdAt: 3 })
    await putImageRow(db, { id: 'r2', fileName: 'r2.x', name: 'Ricevuta', reserved: true, createdAt: 2 })
    await putImageRow(db, { id: 'n3', fileName: 'n3.x', name: 'Schema', createdAt: 1 })
  })
  const count = () => screen(wrapper, 'Immagine a schermo intero').get('.pgCount').text()
  await vi.waitFor(() => expect(rows(wrapper, IMAGES)).toHaveLength(5))
  await row(wrapper, IMAGES, 'Lavagna').trigger('click')
  await vi.waitFor(() => expect(count()).toBe('2 / 3'))
  useLayers().close()
  await vi.waitFor(() => expect(wrapper.find('section[aria-label="Immagine a schermo intero"]').exists()).toBe(false))
  await row(wrapper, IMAGES, 'Contratto').trigger('click')
  await vi.waitFor(() => expect(count()).toBe('1 / 2'))
  expect(lock.unlock).toHaveBeenCalledTimes(1)
})

test('l\'audio riservato che si ascolta: «In ascolto», poi lo scudo', async () => {
  const { wrapper } = await withTwo(AUDIO)
  await row(wrapper, AUDIO, 'Contratto').trigger('click')
  await vi.waitFor(() => expect(pieces(wrapper, AUDIO, 'Contratto').slice(0, 4)).toEqual(['graphic_eqIn ascolto', '·', 'shield_lockRiservata', '·']))
})

/**
 * L'import dal filtro «Riservata» in «Leggere», «Immagini» e «Audio» (spec Riservata nei media): i file entrano già riservati e senza
 * categoria; dagli altri filtri niente cambia; senza blocco schermo il «+» lo dice e non apre il selettore.
 * Impronta, selettori, cartella privata, PDF, immagini e lettore degli audio sono finti.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { pickAudio } from '../../src/platform/audioPlayer'
import { pickPdf } from '../../src/platform/documentFiles'
import { openImage, type OpenedImage, pickImages } from '../../src/platform/images'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { fakePlayer } from './fakePlayer'
import { button, mountApp, openFromMenu, pressBack, screen, settle, sheet, stack } from './helpers'

const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(), unlock: vi.fn(async () => true), setSecureScreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => lock)
const env = vi.hoisted(() => ({ present: [] as string[] }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => [...env.present]),
  pickPdf: vi.fn(async () => null),
  copyToPrivate: vi.fn(async (_f: File, name: string) => {
    env.present.push(name)
  }),
  deleteDocuments: vi.fn(async () => {}),
  documentSource: vi.fn(async () => ({ url: 'x', data: async () => new Uint8Array() })),
}))
vi.mock('../../src/platform/pdf', () => ({
  PdfPasswordError: class extends Error {},
  openPdf: vi.fn(async () => ({ pageCount: 2, close: () => {} })),
}))
vi.mock('../../src/platform/images', () => ({
  ImageRefusedError: class extends Error {},
  pickImages: vi.fn(async () => []),
  openImage: vi.fn(async () => ({ format: 'png', thumb: 'data:x' })),
}))
vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
  pickAudio: vi.fn(async () => []),
}))

enableAutoUnmount(afterEach)
beforeEach(() => {
  lock.lockAvailable.mockResolvedValue(true)
})
afterEach(() => {
  env.present = []
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
  vi.clearAllMocks()
})

const file = (name: string) => new File(['12345678'], name)

/** La sezione aperta con quel filtro scelto (0 senza filtro, 1 «Riservata», 2 «Scuola») e il «+» toccato; il selettore dà `picked`. */
async function importing(title: 'Leggere' | 'Immagini' | 'Audio', chip: number, picked: File[]) {
  vi.mocked(pickPdf).mockResolvedValue(picked[0])
  vi.mocked(pickImages).mockResolvedValue(picked)
  vi.mocked(pickAudio).mockResolvedValue(picked)
  const kind = ({ Leggere: 'pdf', Immagini: 'image', Audio: 'audio' } as const)[title]
  const { wrapper, repo } = await mountApp()
  const school = await repo.addCategory({ name: 'Scuola', kind, colorIndex: 2, shape: 'square' })
  await openFromMenu(wrapper, title)
  const chips = () => screen(wrapper, title).findAll('.filter .chip')
  await vi.waitFor(() => expect(chips()).toHaveLength(3))
  await chips()[chip].trigger('click')
  // il pannello del test prima, ancora nella richiesta condivisa, si rimonta e controlla il blocco schermo per conto suo
  lock.lockAvailable.mockClear()
  await screen(wrapper, title).get('.fab').trigger('click')
  /** Le schede entrate, dall'alto: nome, riservata, categoria. */
  const cards = async () => (await repo.documents(kind)).map(d => [d.name, d.reserved, d.categoryId])
  return { wrapper, repo, school, cards }
}
const isOn = (w: VueWrapper) => sheet(w).get('[role="switch"]').attributes('aria-checked') === 'true'

test('un PDF entra riservato e senza categoria', async () => {
  const { cards } = await importing('Leggere', 1, [file('Contratto.pdf')])
  await vi.waitFor(async () => expect(await cards()).toEqual([['Contratto', true, null]]))
})

test('un\'immagine sola: l\'interruttore parte acceso', async () => {
  const { wrapper, cards } = await importing('Immagini', 1, [file('Contratto.png')])
  await vi.waitFor(() => expect(stack()).toEqual(['images', 'sheet']))
  expect(isOn(wrapper)).toBe(true)
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect(await cards()).toEqual([['Contratto', true, null]]))
})

test('un audio solo: l\'interruttore si può spegnere', async () => {
  const { wrapper, cards } = await importing('Audio', 1, [file('Lezione.mp3')])
  await vi.waitFor(() => expect(stack()).toEqual(['audio', 'sheet']))
  await settle(20)
  await sheet(wrapper).get('[role="switch"]').trigger('click')
  expect(isOn(wrapper)).toBe(false)
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect(await cards()).toEqual([['Lezione', false, null]]))
})

test.each(['Immagini', 'Audio'] as const)('%s: più file insieme entrano tutti riservati', async title => {
  const { cards } = await importing(title, 1, [file('Uno.x'), file('Due.x')])
  await vi.waitFor(async () => expect(await cards()).toHaveLength(2))
  expect((await cards()).map(c => c.slice(1))).toEqual([[true, null], [true, null]])
})

test.each(['Leggere', 'Immagini', 'Audio'] as const)('%s senza blocco schermo: il selettore non si apre e lo dice', async title => {
  lock.lockAvailable.mockResolvedValue(false)
  const { wrapper, cards } = await importing(title, 1, [file('Contratto.x')])
  await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Imposta un blocco schermo per importare file riservati'))
  expect([pickPdf, pickImages, pickAudio].flatMap(f => vi.mocked(f).mock.calls as unknown[])).toEqual([])
  expect(await cards()).toEqual([])
})

test('dagli altri filtri niente cambia, e il blocco schermo non serve', async () => {
  lock.lockAvailable.mockResolvedValue(false)
  const { school, cards } = await importing('Leggere', 2, [file('Reti.pdf')])
  await vi.waitFor(async () => expect(await cards()).toEqual([['Reti', false, school.id]]))
  expect(lock.lockAvailable).not.toHaveBeenCalled()
})

test('se il pannello non si può aprire, l\'immagine entra riservata lo stesso', async () => {
  let ready!: (i: OpenedImage) => void
  vi.mocked(openImage).mockImplementationOnce(() => new Promise(resolve => (ready = resolve)))
  const { cards } = await importing('Immagini', 1, [file('Contratto.png')])
  await vi.waitFor(() => expect(openImage).toHaveBeenCalled())
  pressBack()
  await nextTick()
  ready({ format: 'png', thumb: null })
  await vi.waitFor(async () => expect(await cards()).toEqual([['Contratto', true, null]]))
  expect(stack()).toEqual([])
})

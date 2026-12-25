/**
 * Un PDF o un'immagine riservati mentre sono aperti (spec Riservata nei media): schermo protetto, e dopo più di un minuto fuori dall'app
 * si torna all'elenco. L'audio in sottofondo non c'entra: chiudendo il PDF continua.
 * Impronta, uscita dall'app, cartella privata, PDF, immagini e lettore degli audio sono finti.
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { imageSource } from '../../src/platform/images'
import { openPdf } from '../../src/platform/pdf'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putAudioRow, putDocumentRow, putImageRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { mountApp, openFromMenu, pressBack, screen, settle, stack } from './helpers'

const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(async () => true), unlock: vi.fn(async () => true), setSecureScreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => lock)
const life = vi.hoisted(() => ({ hidden: [] as Array<() => void>, visible: [] as Array<() => void> }))
vi.mock('../../src/platform/appLifecycle', () => ({
  onAppHidden: (cb: () => void) => {
    life.hidden.push(cb)
    return () => (life.hidden = life.hidden.filter(f => f !== cb))
  },
  onAppVisible: (cb: () => void) => {
    life.visible.push(cb)
    return () => (life.visible = life.visible.filter(f => f !== cb))
  },
}))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['f.x', 'a.mp3']),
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
/** Esce dall'app per `ms` millisecondi e ci torna. */
function away(ms: number): void {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
  life.hidden.forEach(f => f())
  now.mockReturnValue(1000 + ms)
  life.visible.forEach(f => f())
  now.mockRestore()
}

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
  vi.clearAllMocks()
})

const PDF = { what: 'PDF', kind: 'pdf', title: 'Leggere', put: putDocumentRow, opened: ['read', 'reader'], content: openPdf } as const
const IMAGE = { what: 'immagine', kind: 'image', title: 'Immagini', put: putImageRow, opened: ['images', 'viewer'], content: imageSource } as const
type Thing = typeof PDF | typeof IMAGE

/** Un file di quel tipo, aperto dal suo elenco; in più un audio normale in «Audio». */
async function opened(t: Thing, reserved: boolean) {
  const { wrapper, db } = await mountApp()
  await t.put(db, { id: 'f', fileName: 'f.x', name: 'Contratto', reserved })
  await putAudioRow(db, { id: 'a', fileName: 'a.mp3', name: 'Podcast' })
  await openFromMenu(wrapper, t.title)
  await vi.waitFor(() => expect(screen(wrapper, t.title).findAll('.row')).toHaveLength(1))
  await screen(wrapper, t.title).get('.row-main').trigger('click')
  await vi.waitFor(() => expect(t.content).toHaveBeenCalled())
  await settle(30)
  expect(stack()).toEqual(t.opened)
  return wrapper
}

test.each([PDF, IMAGE])('$what riservato: schermo protetto da prima del contenuto fino all\'uscita', async t => {
  await opened(t, true)
  expect(lock.setSecureScreen.mock.calls).toEqual([[true]])
  expect(lock.setSecureScreen.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(t.content).mock.invocationCallOrder[0])
  pressBack()
  await vi.waitFor(() => expect(lock.setSecureScreen.mock.calls).toEqual([[true], [false]]))
})

test.each([PDF, IMAGE])('$what riservato: entro il minuto resta, oltre si torna all\'elenco', async t => {
  await opened(t, true)
  away(60_000)
  expect(stack()).toEqual(t.opened)
  away(60_001)
  expect(stack()).toEqual([t.opened[0]])
})

test.each([PDF, IMAGE])('$what normale: né schermo protetto né minuto', async t => {
  await opened(t, false)
  away(600_000)
  expect(stack()).toEqual(t.opened)
  expect(lock.setSecureScreen).not.toHaveBeenCalled()
})

test('PDF riservato a schermo intero: oltre il minuto si chiude, e riaprendolo non è più a schermo intero', async () => {
  const wrapper = await opened(PDF, true)
  await screen(wrapper, 'Lettore').get('[aria-label="Schermo intero"]').trigger('click')
  await vi.waitFor(() => expect(screen(wrapper, 'Lettore').find('.full').exists()).toBe(true))
  away(90_000)
  await vi.waitFor(() => expect(stack()).toEqual(['read']))
  await vi.waitFor(() => expect(wrapper.find('section[aria-label="Lettore"]').exists()).toBe(false))
  await screen(wrapper, 'Leggere').get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['read', 'reader']))
  expect(screen(wrapper, 'Lettore').find('.full').exists()).toBe(false)
})

test('PDF riservato sotto il lettore degli audio: si chiudono tutti e due, e l\'audio continua', async () => {
  const wrapper: VueWrapper = await opened(PDF, true)
  // un audio che suonava già, ritrovato dalla barretta
  fakePlayer.emit({ id: 'a', playing: true, durationMs: 60_000 })
  await vi.waitFor(() => expect(wrapper.find('.mini-title').exists()).toBe(true))
  await wrapper.get('.mini-title').trigger('click')
  expect(stack()).toEqual(['read', 'reader', 'player'])
  away(90_000)
  await vi.waitFor(() => expect(stack()).toEqual(['read']))
  await settle(50)
  expect(fakePlayer.sent('close')).toEqual([])
  expect(fakePlayer.sent('pause')).toEqual([])
  expect(wrapper.find('.mini-title').exists()).toBe(true)
})

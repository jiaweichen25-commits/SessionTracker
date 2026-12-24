/**
 * La barretta dell'audio in ascolto (src/ui/components/MiniPlayer.vue; spec Audio §7.6): dove c'è e dove no, cosa fanno i suoi
 * tasti, e che con un pannello, il menù o un dialog aperto non si tocca. Il lettore vero è finto.
 */
import { readFileSync } from 'node:fs'
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import type { AudioDocument } from '../../src/core/model'
import type { Repo } from '../../src/db/repo'
import FullscreenPager from '../../src/ui/components/FullscreenPager.vue'
import { useLayers } from '../../src/ui/layers'
import { usePlayer } from '../../src/ui/player'
import { useSnackbar } from '../../src/ui/snackbar'
import { putAudioRow, putDocumentRow, putImageRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { mountApp, openFromMenu, openNew, pressBack, screen, settle, stack } from './helpers'

vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['a.mp3', 'b.mp3', 'd.pdf', 'i.png']),
  documentSource: vi.fn(async (fileName: string) => ({ url: fileName, data: async () => new Uint8Array([1]) })),
  deleteDocuments: vi.fn(async () => {}),
}))
vi.mock('../../src/platform/pdf', () => ({
  PdfPasswordError: class extends Error {},
  openPdf: vi.fn(async () => ({ pageCount: 3, pageSize: async () => ({ width: 595, height: 842 }), renderPage: async () => {}, close: () => {} })),
}))
vi.mock('../../src/platform/images', async () => ({
  ...(await vi.importActual<object>('../../src/platform/images')),
  imageSource: vi.fn(async (fileName: string) => ({ url: fileName, release: () => {} })),
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
  vi.restoreAllMocks()
})

const mini = (w: VueWrapper) => w.find('.mini')
const key = (w: VueWrapper, label: string) => w.get<HTMLButtonElement>(`.mini [aria-label="${label}"]`)

/** Carica un audio e torna alla schermata di prima: aprirlo apre anche il lettore, dove la barretta non c'è. */
async function load(repo: Repo, id: string) {
  await usePlayer().play(repo, id)
  pressBack()
}

/** L'app con due audio di Inglese, un PDF e un'immagine; suona «Uno», dal minuto 1 di 10. */
async function listening() {
  const { wrapper, db, repo } = await mountApp()
  const english = await repo.addCategory({ name: 'Inglese', kind: 'audio', colorIndex: 2, shape: 'square' })
  const common = { categoryId: english.id, durationMs: 600_000 }
  await putAudioRow(db, { ...common, id: 'a', name: 'Uno', fileName: 'a.mp3', createdAt: 2 })
  await putAudioRow(db, { ...common, id: 'b', name: 'Due', fileName: 'b.mp3', createdAt: 1 })
  await putDocumentRow(db, { id: 'd', name: 'Slide', fileName: 'd.pdf', pageCount: 3 })
  await putImageRow(db, { id: 'i', name: 'Schema', fileName: 'i.png' })
  await load(repo, 'a')
  fakePlayer.emit({ positionMs: 60_000, playing: false })
  await vi.waitFor(() => expect(mini(wrapper).exists()).toBe(true))
  return { wrapper, db, repo }
}

test('senza audio non c\'è; caricato, compare in ogni schermata', async () => {
  const { wrapper, db, repo } = await mountApp()
  await settle(50)
  expect(mini(wrapper).exists()).toBe(false)
  expect(wrapper.get('.app').classes()).not.toContain('has-mini')
  await putAudioRow(db, { id: 'a', name: 'Uno', fileName: 'a.mp3' })
  await load(repo, 'a')
  await nextTick()
  await vi.waitFor(() => expect(mini(wrapper).get('.mini-title').text()).toBe('Uno'))
  for (const label of ['Note', 'Leggere', 'Immagini', 'Audio', 'Impostazioni']) {
    await openFromMenu(wrapper, label)
    screen(wrapper, label)
    expect(mini(wrapper).exists(), label).toBe(true)
  }
})

test('non c\'è nel lettore audio né nell\'immagine aperta', async () => {
  const { wrapper } = await listening()
  useLayers().open('player')
  await nextTick()
  expect(mini(wrapper).exists()).toBe(false)
  pressBack()
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(screen(wrapper, 'Immagini').findAll('.row')).toHaveLength(1))
  await screen(wrapper, 'Immagini').get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['images', 'viewer']))
  expect(mini(wrapper).exists()).toBe(false)
  expect(usePlayer().id.value).toBe('a')
  pressBack()
  await nextTick()
  expect(mini(wrapper).exists()).toBe(true)
})

/** Apre «Slide» nel lettore dei PDF. */
async function readPdf(wrapper: VueWrapper) {
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(screen(wrapper, 'Leggere').findAll('.row')).toHaveLength(1))
  await screen(wrapper, 'Leggere').get('.row-main').trigger('click')
  await vi.waitFor(() => expect(screen(wrapper, 'Lettore').findAll('.page')).toHaveLength(3))
  return screen(wrapper, 'Lettore')
}

test('nel PDF c\'è; a schermo intero sparisce prima che la pagina si misuri, e uscendo torna', async () => {
  const { wrapper } = await listening()
  const reader = await readPdf(wrapper)
  expect(mini(wrapper).exists()).toBe(true)
  // quando si misura il pager, la barretta non deve già più togliere spazio
  const seen: boolean[] = []
  const original = Element.prototype.getBoundingClientRect
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.classList.contains('full')) seen.push(document.querySelector('.mini') !== null)
    return original.call(this)
  })
  await reader.get('[aria-label="Schermo intero"]').trigger('click')
  await vi.waitFor(() => expect(seen.length).toBeGreaterThan(0))
  expect(seen).not.toContain(true)
  expect(wrapper.findComponent(FullscreenPager).exists()).toBe(true)
  await reader.get('[aria-label="Torna allo schermo normale"]').trigger('click')
  expect(mini(wrapper).exists()).toBe(true)
})

test('uscendo con Indietro da un PDF a schermo intero la barretta torna, e riaprendolo non è a schermo intero', async () => {
  const { wrapper } = await listening()
  const reader = await readPdf(wrapper)
  await reader.get('[aria-label="Schermo intero"]').trigger('click')
  expect(mini(wrapper).exists()).toBe(false)
  pressBack()
  await vi.waitFor(() => expect(mini(wrapper).exists()).toBe(true))
  await screen(wrapper, 'Leggere').get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['read', 'reader']))
  expect(wrapper.findComponent(FullscreenPager).exists()).toBe(false)
  expect(mini(wrapper).exists()).toBe(true)
})

test('il titolo apre il lettore sopra la schermata in cui si è, e Indietro ci torna', async () => {
  const { wrapper } = await listening()
  await openFromMenu(wrapper, 'Note')
  await key(wrapper, 'Apri il lettore: Uno').trigger('click')
  expect(stack()).toEqual(['notes', 'player'])
  expect(screen(wrapper, 'Lettore audio').get('h1').text()).toBe('Uno')
  pressBack()
  await nextTick()
  expect(stack()).toEqual(['notes'])
  expect(mini(wrapper).exists()).toBe(true)
})

test('play e pausa, e il filo dice a che punto è', async () => {
  const { wrapper } = await listening()
  expect(mini(wrapper).get('i').attributes('style')).toContain('width: 10%')
  await key(wrapper, 'Riproduci').trigger('click')
  await nextTick()
  await key(wrapper, 'Pausa').trigger('click')
  expect(fakePlayer.calls.map(c => c[0]).slice(-2)).toEqual(['resume', 'pause'])
})

test('la × ferma l\'audio, tiene il punto e la fa sparire', async () => {
  const { wrapper, db } = await listening()
  await key(wrapper, 'Chiudi l\'audio').trigger('click')
  await vi.waitFor(() => expect(mini(wrapper).exists()).toBe(false))
  expect(fakePlayer.sent('close')).toHaveLength(1)
  await vi.waitFor(async () => expect(((await db.documents.get('a')) as AudioDocument).lastPositionMs).toBe(60_000))
})

test('con un pannello, il menù o un dialog aperto è inerte', async () => {
  const { wrapper } = await listening()
  const inert = () => mini(wrapper).attributes('inert') !== undefined
  expect(inert()).toBe(false)
  await openNew(wrapper)
  expect(inert()).toBe(true)
  pressBack()
  await nextTick()
  expect(inert()).toBe(false)
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  expect(inert()).toBe(true)
  pressBack()
  useLayers().open('dialog')
  await nextTick()
  expect(inert()).toBe(true)
})

test('finito l\'ultimo audio resta, con «Ricomincia»', async () => {
  const { wrapper } = await listening()
  fakePlayer.emit({ id: 'b', playing: false, ended: true, positionMs: 600_000 })
  await nextTick()
  expect(mini(wrapper).get('.mini-title').text()).toBe('Due')
  await key(wrapper, 'Ricomincia').trigger('click')
  expect(fakePlayer.sent('resume')).toHaveLength(1)
})

test('senza durata il filo resta vuoto', async () => {
  const { wrapper, db, repo } = await mountApp()
  await putAudioRow(db, { id: 'z', name: 'Vocale', fileName: 'a.mp3', durationMs: null })
  await load(repo, 'z')
  fakePlayer.emit({ positionMs: 5000 })
  await vi.waitFor(() => expect(mini(wrapper).exists()).toBe(true))
  expect(mini(wrapper).get('i').attributes('style')).toContain('width: 0%')
})

test('lo spazio della barra di Android è suo, ma solo per le schermate: menù e pannelli lo usano ancora', () => {
  const css = readFileSync('src/styles/base.css', 'utf8')
  expect(css).toContain('.has-mini .screens{--nav-h:0px}')
  expect(css).toMatch(/\.has-mini \.snackbar\{bottom:calc\(var\(--nav-h\) \+ 64px \+ 8px\)\}/)
})

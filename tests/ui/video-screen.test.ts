/**
 * La schermata «Video» (spec Video §7.1, §7.2 e §7.8): la voce del menù con la pellicola, le righe con anteprima, categoria e durata, gli stati
 * vuoti, la riga «File mancante», il video riservato, il pannello «Modifica video» e il tocco che apre il lettore.
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import type { VideoDocument } from '../../src/core/model'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { useWatching } from '../../src/ui/watching'
import { putVideoRow } from '../db/helpers'
import { button, longPress, mountApp, openFromMenu, screen, sheet, stack } from './helpers'

const env = vi.hoisted(() => ({ files: [] as string[] }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => env.files),
  deleteDocuments: vi.fn(async () => {}),
  readDocument: vi.fn(async () => new Uint8Array()),
}))
const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(async () => true), unlock: vi.fn(async () => true), setSecureScreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => lock)

enableAutoUnmount(afterEach)
beforeEach(() => {
  env.files = ['v.mp4']
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  useLayers().closeAll()
  useSnackbar().hide()
})

const THUMB = 'data:image/webp;base64,BBBB'
const videos = (w: VueWrapper) => screen(w, 'Video')
const rows = (w: VueWrapper) => videos(w).findAll('.row')
const item = (w: VueWrapper, label: string) => w.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === label)!

/** «Video» aperto su un video, «Lezione» nella categoria Networking; `over` ne cambia i campi. */
async function withVideo(over: Partial<VideoDocument> = {}) {
  const { wrapper, db, repo } = await mountApp()
  const net = await repo.addCategory({ name: 'Networking', kind: 'video', colorIndex: 2, shape: 'square' })
  await putVideoRow(db, { id: 'v', name: 'Lezione', thumb: THUMB, durationMs: 2_892_000, categoryId: net.id, createdAt: new Date(2026, 11, 7).getTime(), ...over })
  await openFromMenu(wrapper, 'Video')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  return { wrapper, db, repo }
}

test('«Video» sta sotto Audio, e la pellicola resta vuota anche da attiva', async () => {
  const { wrapper } = await mountApp()
  const labels = wrapper.findAll('.nav-item').map(i => i.get('.nav-label').element.firstChild?.textContent)
  expect(labels.indexOf('Video')).toBe(labels.indexOf('Audio') + 1)
  await openFromMenu(wrapper, 'Video')
  expect(stack()).toEqual(['video'])
  expect(item(wrapper, 'Video').attributes('aria-current')).toBe('page')
  expect(item(wrapper, 'Video').get('.ms').text()).toBe('theaters')
  // la regola in base.css toglie il riempimento a chi ha questa classe
  expect(item(wrapper, 'Video').get('.ms').classes()).toContain('lined')
  expect(item(wrapper, 'Audio').get('.ms').classes()).not.toContain('lined')
})

test('le righe: anteprima, categoria, durata e data', async () => {
  const { wrapper } = await withVideo()
  expect(rows(wrapper)[0].get('.headline').text()).toBe('Lezione')
  expect(rows(wrapper)[0].get('.thumb img').attributes('src')).toBe(THUMB)
  // «square» è il segno della categoria
  await vi.waitFor(() => expect(rows(wrapper)[0].findAll('.meta').map(m => m.text())).toEqual(['squareNetworking', '48:12', 'lun 7 dic']))
})

test('senza durata la riga non la dice; senza anteprima c\'è la pellicola', async () => {
  const { wrapper } = await withVideo({ durationMs: null, thumb: null, categoryId: null })
  expect(rows(wrapper)[0].findAll('.meta').map(m => m.text())).toEqual(['lun 7 dic'])
  expect(rows(wrapper)[0].get('.thumb .ms').text()).toBe('theaters')
})

test('un video riservato ha lo scudo e chiede impronta o PIN', async () => {
  const { wrapper } = await withVideo({ reserved: true })
  expect(rows(wrapper)[0].get('.thumb .ms').text()).toBe('shield_lock')
  expect(videos(wrapper).html()).not.toContain(THUMB)
  lock.unlock.mockResolvedValueOnce(false)
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect(lock.unlock).toHaveBeenCalledWith('Apri «Lezione»'))
  expect(stack()).toEqual(['video'])
})

test('elenco vuoto, filtro vuoto, file mancante', async () => {
  env.files = []
  const { wrapper, db } = await mountApp()
  await openFromMenu(wrapper, 'Video')
  await vi.waitFor(() => expect(videos(wrapper).text()).toContain('Nessun video'))
  expect(videos(wrapper).text()).toContain('Importa una lezione o una ripresa: restano solo sul telefono.')
  expect(videos(wrapper).get('.fab').attributes('aria-label')).toBe('Importa video')
  await videos(wrapper).findAll('.filter .chip')[1].trigger('click')
  expect(videos(wrapper).text()).toContain('Nessun video in questa categoria')
  await videos(wrapper).findAll('.filter .chip')[0].trigger('click')
  await putVideoRow(db)
  await vi.waitFor(() => expect(videos(wrapper).text()).toContain('File mancante'))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  expect(wrapper.get('.snackbar').text()).toContain("Il file non c'è più. Reimporta il video.")
  expect(stack()).toEqual(['video'])
})

test('tenendo premuto: Modifica video, con l\'anteprima; Elimina e Annulla', async () => {
  const { wrapper } = await withVideo()
  await longPress(rows(wrapper)[0].get('.row-main'))
  await vi.waitFor(() => expect(stack()).toEqual(['video', 'sheet']))
  expect(sheet(wrapper).get('h2').text()).toBe('Modifica video')
  await vi.waitFor(() => expect(sheet(wrapper).get('.thumb img').attributes('src')).toBe(THUMB))
  await sheet(wrapper).get('.act.danger').trigger('click')
  await vi.waitFor(() => expect(wrapper.get('.snackbar.show').text()).toContain('Video eliminato'))
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(0))
  await button(wrapper.get('.snackbar') as never, 'Annulla').trigger('click')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
})

test('nel pannello, senza anteprima c\'è la pellicola', async () => {
  const { wrapper } = await withVideo({ thumb: null })
  await longPress(rows(wrapper)[0].get('.row-main'))
  await vi.waitFor(() => expect(sheet(wrapper).get('.thumb .ms').text()).toBe('theaters'))
})

test('un tocco apre il lettore su quel video', async () => {
  const { wrapper } = await withVideo()
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['video', 'watch']))
  expect(useWatching().doc.value).toMatchObject({ id: 'v', name: 'Lezione' })
})

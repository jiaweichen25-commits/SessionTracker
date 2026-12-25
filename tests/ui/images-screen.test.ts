/**
 * La schermata «Immagini» (spec Immagini §7.2): le righe con l'anteprima, la categoria e la data, i chip che filtrano,
 * gli stati vuoti, la riga «File mancante», e i due elenchi che non si mescolano.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putDocumentRow, putImageRow } from '../db/helpers'
import { mountApp, openFromMenu, screen, stack } from './helpers'

// La cartella privata è finta: `files` dice quali file ci sono davvero.
const env = vi.hoisted(() => ({ files: [] as string[] }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => env.files),
  deleteDocuments: vi.fn(async () => {}),
}))

enableAutoUnmount(afterEach)
beforeEach(() => {
  env.files = ['i1.png', 'i2.jpg', 'd1.pdf']
})
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
})

const imagesScreen = (w: VueWrapper) => screen(w, 'Immagini')
const rows = (w: VueWrapper) => imagesScreen(w).findAll('.row')
const THUMB = 'data:image/webp;base64,AAAA'

/** Due immagini, «Schema di rete» (Networking, con l'anteprima) e «Lavagna» (senza), e un PDF; sono aperte le Immagini. */
async function withImages() {
  const { wrapper, db, repo } = await mountApp()
  const net = await repo.addCategory({ name: 'Networking', kind: 'image', colorIndex: 2, shape: 'square' })
  await putImageRow(db, { id: 'a', fileName: 'i1.png', name: 'Schema di rete', thumb: THUMB, categoryId: net.id, createdAt: new Date(2026, 11, 7).getTime() })
  await putImageRow(db, { id: 'b', fileName: 'i2.jpg', name: 'Lavagna', thumb: null, createdAt: new Date(2026, 11, 8).getTime() })
  await putDocumentRow(db, { id: 'p', fileName: 'd1.pdf', name: 'Reti — lezione 4' })
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(2))
  return { wrapper, db, repo }
}

test('ogni riga ha anteprima, categoria e data, senza pagine', async () => {
  const { wrapper } = await withImages()
  expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Lavagna', 'Schema di rete'])
  const schema = rows(wrapper)[1]
  const img = schema.get('.thumb img')
  expect(img.attributes('src')).toBe(THUMB)
  // il nome è già scritto accanto: per lo screen reader l'anteprima è muta
  expect(img.attributes('alt')).toBe('')
  expect(schema.get('.supporting').text()).toContain('Networking')
  expect(schema.get('.supporting').text()).toContain('lun 7 dic')
  expect(schema.get('.supporting').text()).not.toContain('pagin')
})

test('senza anteprima c\'è l\'icona image', async () => {
  const { wrapper } = await withImages()
  const thumb = rows(wrapper)[0].get('.thumb')
  expect(thumb.find('img').exists()).toBe(false)
  expect(thumb.get('.ms').text()).toBe('image')
})

test('«File mancante» tiene l\'anteprima, sbiadita, e la riga non si apre', async () => {
  env.files = ['i2.jpg', 'd1.pdf']
  const { wrapper } = await withImages()
  const schema = () => rows(wrapper)[1]
  await vi.waitFor(() => expect(schema().text()).toContain('File mancante'))
  expect(schema().get('.thumb').classes()).toContain('missing')
  expect(schema().get('.thumb img').attributes('src')).toBe(THUMB)
  expect(rows(wrapper)[0].get('.thumb').classes()).not.toContain('missing')
  await schema().get('.row-main').trigger('click')
  expect(stack()).toEqual(['images'])
  expect(wrapper.get('.snackbar').text()).toContain("Il file non c'è più. Reimporta l'immagine.")
})

test('i chip dicono «Tutte» e le sole categorie delle immagini', async () => {
  const { wrapper, repo } = await withImages()
  await repo.addCategory({ name: 'Dispense', kind: 'pdf', colorIndex: 3, shape: 'circle' })
  await repo.addCategory({ name: 'Podcast', kind: 'audio', colorIndex: 4, shape: 'circle' })
  await repo.addCategory({ name: 'Lavagne', kind: 'image', colorIndex: 5, shape: 'circle' })
  const chips = () => imagesScreen(wrapper).findAll('.filter .chip')
  await vi.waitFor(() => expect(chips()).toHaveLength(4))
  expect(chips()[0].text()).toBe('checkTutte')
  expect(chips()[2].text()).toContain('Networking')
  expect(chips()[3].text()).toContain('Lavagne')
  await chips()[2].trigger('click')
  await nextTick()
  expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Schema di rete'])
})

test('stati vuoti', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addCategory({ name: 'Networking', kind: 'image', colorIndex: 2, shape: 'square' })
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(imagesScreen(wrapper).text()).toContain('Nessuna immagine'))
  expect(imagesScreen(wrapper).text()).toContain('Importa uno screenshot o una foto: restano solo sul telefono.')
  expect(imagesScreen(wrapper).get('.fab').attributes('aria-label')).toBe('Importa immagini')
  await vi.waitFor(() => expect(imagesScreen(wrapper).findAll('.filter .chip')).toHaveLength(3))
  await imagesScreen(wrapper).findAll('.filter .chip')[2].trigger('click')
  expect(imagesScreen(wrapper).text()).toContain('Nessuna immagine in questa categoria')
})

test('le immagini non compaiono in Leggere, né i PDF in Immagini', async () => {
  const { wrapper } = await withImages()
  expect(imagesScreen(wrapper).text()).not.toContain('Reti — lezione 4')
  await openFromMenu(wrapper, 'Leggere')
  const leggere = () => screen(wrapper, 'Leggere').findAll('.row')
  await vi.waitFor(() => expect(leggere()).toHaveLength(1))
  expect(leggere()[0].get('.headline').text()).toBe('Reti — lezione 4')
})

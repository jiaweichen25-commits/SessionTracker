/**
 * Il pannello di un'immagine (spec Immagini §7.3): «Modifica immagine», dalla pressione lunga su una riga, e «Nuova immagine»,
 * che chiede nome e categoria durante l'import e risponde una volta sola a chi l'ha aperto (useNewMediaSheet).
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { type MediaDraft, useNewMediaSheet, useNoteSheet } from '../../src/ui/sheets'
import { useSnackbar } from '../../src/ui/snackbar'
import { putImageRow } from '../db/helpers'
import { button, categorySheet, chip, longPress, mountApp, openFromMenu, pressBack, screen, sheet, stack } from './helpers'

vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['i1.png']),
  deleteDocuments: vi.fn(async () => {}),
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  vi.useRealTimers()
  useLayers().closeAll()
  useSnackbar().hide()
})

const THUMB = 'data:image/webp;base64,AAAA'
const imagesScreen = (w: VueWrapper) => screen(w, 'Immagini')
const rows = (w: VueWrapper) => imagesScreen(w).findAll('.row')
const nameInput = (w: VueWrapper) => sheet(w).get('.field input')
const nameValue = (w: VueWrapper) => (nameInput(w).element as HTMLInputElement).value

/** Un'immagine, «Schema di rete», con il suo pannello aperto dalla pressione lunga. */
async function editing() {
  const { wrapper, db, repo } = await mountApp()
  await putImageRow(db, { id: 'a', fileName: 'i1.png', name: 'Schema di rete', thumb: THUMB })
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await longPress(rows(wrapper)[0].get('.row-main'))
  return { wrapper, db, repo }
}

/** Apre «Nuova immagine» sopra la schermata Immagini, come fa l'import; `risposte` raccoglie ciò che riceve chi aspetta. */
async function creating(draft: Partial<MediaDraft> = {}) {
  const { wrapper, repo } = await mountApp()
  const net = await repo.addCategory({ name: 'Networking', kind: 'image', colorIndex: 2, shape: 'square' })
  await openFromMenu(wrapper, 'Immagini')
  const risposte: unknown[] = []
  void useNewMediaSheet().open({ kind: 'image', thumb: THUMB, fallbackName: 'Screenshot_1', categoryId: net.id, reserved: false, ...draft }).then(r => risposte.push(r))
  await nextTick()
  await vi.waitFor(() => expect(chip(wrapper, 'Networking')).toBeTruthy())
  return { wrapper, repo, net, risposte }
}

test('la pressione lunga su un\'immagine apre «Modifica immagine» con l\'anteprima', async () => {
  const { wrapper } = await editing()
  expect(stack()).toEqual(['images', 'sheet'])
  // subito, prima ancora che la scheda arrivi dal database
  expect(sheet(wrapper).get('h2').text()).toBe('Modifica immagine')
  await vi.waitFor(() => expect(nameValue(wrapper)).toBe('Schema di rete'))
  expect(sheet(wrapper).get('.thumb img').attributes('src')).toBe(THUMB)
  expect(sheet(wrapper).find('.field-help').exists()).toBe(false)
})

test('eliminandola la snackbar dice «Immagine eliminata» e Annulla la rimette', async () => {
  const { wrapper, repo } = await editing()
  await vi.waitFor(() => expect(nameValue(wrapper)).toBe('Schema di rete'))
  await sheet(wrapper).get('.act.danger').trigger('click')
  await vi.waitFor(async () => expect(await repo.documents('image')).toHaveLength(0))
  await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Immagine eliminata'))
  await wrapper.get('.snackbar .snack-action').trigger('click')
  await vi.waitFor(async () => expect(await repo.documents('image')).toHaveLength(1))
})

test('modificando, il nome vuoto non si salva', async () => {
  const { wrapper, repo } = await editing()
  await vi.waitFor(() => expect(nameValue(wrapper)).toBe('Schema di rete'))
  await nameInput(wrapper).setValue('   ')
  expect(button(sheet(wrapper), 'Salva').attributes('disabled')).toBeDefined()
  await nameInput(wrapper).trigger('keydown', { key: 'Enter' })
  expect(stack()).toEqual(['images', 'sheet'])
  await nameInput(wrapper).setValue('Rete di casa')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.documents('image'))[0].name).toBe('Rete di casa'))
})

test('«Nuova immagine»: nome vuoto, categoria del filtro, aiuto e Salva attivo', async () => {
  const { wrapper } = await creating()
  const s = sheet(wrapper)
  expect(s.get('h2').text()).toBe('Nuova immagine')
  expect(s.get('.thumb img').attributes('src')).toBe(THUMB)
  expect(nameValue(wrapper)).toBe('')
  expect(s.get('.field-help').text()).toBe('Se lo lasci vuoto resta «Screenshot_1».')
  // l'aiuto si sente anche con lo screen reader
  expect(nameInput(wrapper).attributes('aria-describedby')).toBe(s.get('.field-help').attributes('id'))
  expect(chip(wrapper, 'Networking').attributes('aria-pressed')).toBe('true')
  expect(button(s, 'Salva').attributes('disabled')).toBeUndefined()
  expect(s.find('.act.danger').exists()).toBe(false)
  await vi.waitFor(() => expect(document.activeElement).toBe(nameInput(wrapper).element))
})

test('Salva restituisce nome e categoria', async () => {
  const { wrapper, net, risposte } = await creating()
  await nameInput(wrapper).setValue('  Schema di rete ')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(() => expect(risposte).toEqual([{ name: 'Schema di rete', categoryId: net.id, reserved: false }]))
  expect(stack()).toEqual(['images'])
})

test('Invio con il campo vuoto vale Salva, con il nome vuoto', async () => {
  const { wrapper, risposte } = await creating({ categoryId: null })
  await nameInput(wrapper).trigger('keydown', { key: 'Enter' })
  await vi.waitFor(() => expect(risposte).toEqual([{ name: '', categoryId: null, reserved: false }]))
})

test('una categoria creata con «Nuova» risulta scelta', async () => {
  const { wrapper, repo, risposte } = await creating({ categoryId: null })
  await chip(wrapper, 'Nuova').trigger('click')
  const cat = categorySheet(wrapper)
  await cat.get('.field input').setValue('Lavagne')
  await cat.get('.swatch[data-color="3"]').trigger('click')
  await button(cat, 'Salva').trigger('click')
  await vi.waitFor(() => expect(chip(wrapper, 'Lavagne')?.attributes('aria-pressed')).toBe('true'))
  // il pannello dell'immagine è rimasto aperto, e chi aspetta aspetta ancora
  expect(risposte).toEqual([])
  await button(sheet(wrapper), 'Salva').trigger('click')
  const lavagne = (await repo.categories('image')).find(c => c.name === 'Lavagne')!
  await vi.waitFor(() => expect(risposte).toEqual([{ name: '', categoryId: lavagne.id, reserved: false }]))
})

test.each([
  ['Annulla', (w: VueWrapper) => button(sheet(w), 'Annulla').trigger('click')],
  ['Indietro', async () => pressBack()],
  ['il velo', (w: VueWrapper) => w.get('.scrim').trigger('click')],
])('%s restituisce null', async (_, chiudi) => {
  const { wrapper, risposte } = await creating()
  await nameInput(wrapper).setValue('Schema')
  await chiudi(wrapper)
  await vi.waitFor(() => expect(risposte).toEqual([null]))
  expect(stack()).toEqual(['images'])
})

test('un altro pannello aperto al suo posto vale Annulla', async () => {
  const { risposte } = await creating()
  useNoteSheet().open(null)
  await vi.waitFor(() => expect(risposte).toEqual([null]))
  expect(stack()).toEqual(['images', 'sheet'])
})

test('Salva toccato due volte vale una volta sola', async () => {
  const { wrapper, net, risposte } = await creating()
  await nameInput(wrapper).setValue('Schema')
  const salva = button(sheet(wrapper), 'Salva').element as HTMLButtonElement
  // due tocchi di fila, prima che l'app si ridisegni
  salva.click()
  salva.click()
  await vi.waitFor(() => expect(risposte).toEqual([{ name: 'Schema', categoryId: net.id, reserved: false }]))
  await nextTick()
  expect(risposte).toHaveLength(1)
  expect(stack()).toEqual(['images'])
})

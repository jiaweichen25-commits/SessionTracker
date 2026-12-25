/**
 * «Riservata» nel pannello di un PDF, di un'immagine o di un audio (spec Riservata nei media): accenderla e spegnerla, il telefono senza
 * blocco schermo, lo schermo protetto, e la regola del minuto, che salva e chiude anche quello che c'è sopra.
 * Impronta, uscita dall'app e cartella privata sono finte.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { type MediaChoice, useNewMediaSheet } from '../../src/ui/sheets'
import { useSnackbar } from '../../src/ui/snackbar'
import { putImageRow } from '../db/helpers'
import { button, chip, longPress, mountApp, openFromMenu, screen, settle, sheet, stack } from './helpers'

const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(), unlock: vi.fn(), setSecureScreen: vi.fn(async () => {}) }))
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
  listDocumentFiles: vi.fn(async () => ['i1.png']),
  deleteDocuments: vi.fn(async () => {}),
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
beforeEach(() => {
  lock.lockAvailable.mockResolvedValue(true)
  lock.unlock.mockResolvedValue(true)
})
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

const THUMB = 'data:image/webp;base64,AAAA'
const toggle = (w: VueWrapper) => sheet(w).get('[role="switch"]')
const nameInput = (w: VueWrapper) => sheet(w).get('.field input')
const isOn = (w: VueWrapper) => toggle(w).attributes('aria-checked') === 'true'

/** Un'immagine, «Contratto», con il suo pannello aperto dalla pressione lunga e la scheda già arrivata. */
async function editing(reserved: boolean) {
  const { wrapper, db, repo } = await mountApp()
  await putImageRow(db, { id: 'a', fileName: 'i1.png', name: 'Contratto', thumb: THUMB, reserved })
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(screen(wrapper, 'Immagini').findAll('.row')).toHaveLength(1))
  await longPress(screen(wrapper, 'Immagini').get('.row-main'))
  await vi.waitFor(() => expect(stack()).toEqual(['images', 'sheet']))
  await vi.waitFor(() => expect((nameInput(wrapper).element as HTMLInputElement).value).toBe('Contratto'))
  return { wrapper, repo, saved: async () => (await repo.getDocument('a'))! }
}

/** «Nuova immagine», come la apre l'import dal filtro «Riservata»; `answers` raccoglie ciò che riceve chi aspetta. */
async function creating() {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Immagini')
  const answers: Array<MediaChoice | null> = []
  void useNewMediaSheet().open({ kind: 'image', thumb: THUMB, fallbackName: 'Screenshot_1', categoryId: null, reserved: true }).then(r => answers.push(r))
  await settle(20)
  return { wrapper, answers }
}

test('accendere «Riservata» e salvare: la scheda è riservata, e lo schermo era protetto', async () => {
  const { wrapper, saved } = await editing(false)
  expect(isOn(wrapper)).toBe(false)
  expect(lock.setSecureScreen).not.toHaveBeenCalled()
  await toggle(wrapper).trigger('click')
  await vi.waitFor(() => expect(isOn(wrapper)).toBe(true))
  expect(lock.setSecureScreen.mock.calls).toEqual([[true]])
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect(await saved()).toMatchObject({ reserved: true, name: 'Contratto' }))
  await vi.waitFor(() => expect(lock.setSecureScreen).toHaveBeenLastCalledWith(false))
})

test('spegnerla, dopo lo sblocco per aprire il pannello, non chiede altro', async () => {
  const { wrapper, saved } = await editing(true)
  expect(isOn(wrapper)).toBe(true)
  await toggle(wrapper).trigger('click')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await saved()).reserved).toBe(false))
  expect(lock.unlock).toHaveBeenCalledTimes(1)
})

test('senza blocco schermo resta spenta e dice perché', async () => {
  lock.lockAvailable.mockResolvedValue(false)
  const { wrapper } = await editing(false)
  await toggle(wrapper).trigger('click')
  await vi.waitFor(() => expect(sheet(wrapper).text()).toContain('Imposta un blocco schermo per usare i file riservati'))
  expect(isOn(wrapper)).toBe(false)
})

test('il pannello di un\'immagine riservata, aperto dopo lo sblocco, ne mostra l\'anteprima', async () => {
  const { wrapper } = await editing(true)
  expect(sheet(wrapper).get('.thumb img').attributes('src')).toBe(THUMB)
})

test('riservata: dopo più di un minuto fuori si salva e si chiude, anche con sopra il pannello della categoria', async () => {
  const { wrapper, saved } = await editing(true)
  await nameInput(wrapper).setValue('Contratto di casa')
  await chip(wrapper, 'Nuova').trigger('click')
  expect(stack()).toEqual(['images', 'sheet', 'categorySheet'])
  away(60_000)
  expect(stack()).toHaveLength(3)
  away(60_001)
  expect(stack()).toEqual(['images'])
  await vi.waitFor(async () => expect(await saved()).toMatchObject({ name: 'Contratto di casa', reserved: true }))
})

test('riservata con il nome vuoto: dopo più di un minuto si chiude senza salvare', async () => {
  const { wrapper, saved } = await editing(true)
  await nameInput(wrapper).setValue('  ')
  away(90_000)
  expect(stack()).toEqual(['images'])
  await settle(50)
  expect((await saved()).name).toBe('Contratto')
})

test('non riservata: il pannello resta aperto', async () => {
  await editing(false)
  away(90_000)
  expect(stack()).toEqual(['images', 'sheet'])
})

test('«Nuova immagine» parte riservata; dopo più di un minuto il file entra come con Salva', async () => {
  const { wrapper, answers } = await creating()
  expect(isOn(wrapper)).toBe(true)
  expect(lock.setSecureScreen.mock.calls).toEqual([[true]])
  await nameInput(wrapper).setValue('Contratto')
  await chip(wrapper, 'Nuova').trigger('click')
  away(90_000)
  await vi.waitFor(() => expect(answers).toEqual([{ name: 'Contratto', categoryId: null, reserved: true }]))
  expect(stack()).toEqual(['images'])
})

test('«Nuova immagine» senza blocco schermo: l\'interruttore si spegne e dice perché', async () => {
  lock.lockAvailable.mockResolvedValue(false)
  const { wrapper, answers } = await creating()
  await vi.waitFor(() => expect(isOn(wrapper)).toBe(false))
  expect(sheet(wrapper).text()).toContain('Imposta un blocco schermo per usare i file riservati')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await nextTick()
  await vi.waitFor(() => expect(answers).toEqual([{ name: '', categoryId: null, reserved: false }]))
})

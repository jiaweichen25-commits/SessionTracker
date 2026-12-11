/**
 * Il pannello della nota (spec note-categorie-icone §7.3 e §7.5): titolo, testo, categorie delle note e l'interruttore
 * «Riservata». Una nota riservata vuole il titolo, protegge lo schermo mentre è aperta e, senza un blocco schermo
 * sul telefono, non si può attivare. Impronta e PIN (src/platform/deviceLock.ts) sono finti.
 */

import { enableAutoUnmount } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putNoteRow } from '../db/helpers'
import { button, chip, mountApp, notesScreen, openNotes, rows, settle, sheet, stack } from './helpers'

// Il modulo dell'impronta finto; vi.hoisted perché vi.mock sale in cima al file.
const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(), unlock: vi.fn(), setSecureScreen: vi.fn() }))
vi.mock('../../src/platform/deviceLock', () => lock)
// Pausa e ripresa finte: il test chiama da sé le funzioni che il pannello ha registrato (uscita dall'app e ritorno).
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
/** Esce dall'app al tempo `from` (ms) e ci torna al tempo `to`. */
function leaveApp(now: { mockReturnValue(v: number): unknown }, from: number, to: number): void {
  now.mockReturnValue(from)
  life.hidden.forEach(f => f())
  now.mockReturnValue(to)
  life.visible.forEach(f => f())
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  lock.lockAvailable.mockResolvedValue(true)
  lock.unlock.mockResolvedValue(true)
  lock.setSecureScreen.mockResolvedValue(undefined)
})
afterEach(() => {
  vi.clearAllMocks()
  useLayers().closeAll()
  useSnackbar().hide()
})

test('nota nuova con titolo e categoria; i chip sono solo quelli delle note', async () => {
  const { wrapper, repo } = await mountApp()
  const pensieri = await repo.addCategory({ name: 'Pensieri', kind: 'note', colorIndex: 5, shape: 'star' })
  await openNotes(wrapper)
  await notesScreen(wrapper).get('.fab').trigger('click')
  const s = sheet(wrapper)
  expect(s.findAll('.field span').map(x => x.text())).toEqual(['Titolo', 'Nota'])
  await s.get('.field input').setValue('Idea per la tesina')
  await s.get('.field textarea').setValue('Partire dalle fonti')
  await vi.waitFor(() => expect(chip(wrapper, 'Pensieri')).toBeTruthy())
  // solo le categorie delle note: niente Studio
  expect(chip(wrapper, 'Studio')).toBeUndefined()
  await chip(wrapper, 'Pensieri').trigger('click')
  await button(s, 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.notes())[0]).toMatchObject({ title: 'Idea per la tesina', categoryId: pensieri.id, reserved: false }))
})

test('Riservata: serve il titolo, protegge lo schermo, si salva', async () => {
  const { wrapper, repo } = await mountApp()
  await openNotes(wrapper)
  await notesScreen(wrapper).get('.fab').trigger('click')
  const s = sheet(wrapper)
  await s.get('.field textarea').setValue('password123')
  expect(s.get('[role="switch"]').attributes('aria-checked')).toBe('false')
  await s.get('[role="switch"]').trigger('click')
  await vi.waitFor(() => expect(s.get('[role="switch"]').attributes('aria-checked')).toBe('true'))
  expect(lock.setSecureScreen).toHaveBeenLastCalledWith(true)
  expect(s.text()).toContain('Serve un titolo per le note riservate')
  expect(button(s, 'Salva').attributes('disabled')).toBeDefined()
  await s.get('.field input').setValue('Wi-Fi casa')
  expect(s.text()).not.toContain('Serve un titolo per le note riservate')
  await button(s, 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.notes())[0]).toMatchObject({ title: 'Wi-Fi casa', reserved: true, preview: '' }))
  // chiuso il pannello, lo schermo non è più protetto
  await vi.waitFor(() => expect(lock.setSecureScreen).toHaveBeenLastCalledWith(false))
})

test("senza blocco schermo l'interruttore resta spento", async () => {
  lock.lockAvailable.mockResolvedValue(false)
  const { wrapper } = await mountApp()
  await openNotes(wrapper)
  await notesScreen(wrapper).get('.fab').trigger('click')
  await sheet(wrapper).get('[role="switch"]').trigger('click')
  // il messaggio sta nel pannello, sotto l'interruttore: una snackbar finirebbe sotto il pannello e non si vedrebbe
  await vi.waitFor(() => expect(sheet(wrapper).text()).toContain('Imposta un blocco schermo per usare le note riservate'))
  expect(sheet(wrapper).get('[role="switch"]').attributes('aria-checked')).toBe('false')
  expect(lock.setSecureScreen).not.toHaveBeenCalledWith(true)
})

test('spegnere Riservata toglie la protezione dello schermo', async () => {
  const { wrapper } = await mountApp()
  await openNotes(wrapper)
  await notesScreen(wrapper).get('.fab').trigger('click')
  const toggle = sheet(wrapper).get('[role="switch"]')
  await toggle.trigger('click')
  await vi.waitFor(() => expect(toggle.attributes('aria-checked')).toBe('true'))
  await toggle.trigger('click')
  await vi.waitFor(() => expect(toggle.attributes('aria-checked')).toBe('false'))
  expect(lock.setSecureScreen).toHaveBeenLastCalledWith(false)
})

test("riservata aperta: entro un minuto fuori dall'app resta aperta; oltre, si salva e si chiude", async () => {
  const { wrapper, repo } = await mountApp(async db => putNoteRow(db, { title: 'Wi-Fi casa', text: 'vecchia', reserved: true, createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect((sheet(wrapper).get('.field textarea').element as HTMLTextAreaElement).value).toBe('vecchia'))
  await sheet(wrapper).get('.field textarea').setValue('nuova')
  // Date.now finto solo da qui: prima serviva l'orologio vero (database, animazioni).
  const now = vi.spyOn(Date, 'now')
  try {
    leaveApp(now, 1_000, 50_000)
    await settle()
    expect(stack()).toEqual(['notes', 'sheet'])
    leaveApp(now, 100_000, 170_000)
  } finally {
    now.mockRestore()
  }
  await vi.waitFor(() => expect(stack()).toEqual(['notes']))
  const [n] = await repo.notes()
  await vi.waitFor(async () => expect((await repo.getNote(n.id))?.text).toBe('nuova'))
})

test("riservata aperta e non salvabile (testo vuoto): oltre un minuto fuori dall'app si chiude senza salvare", async () => {
  const { wrapper, repo } = await mountApp(async db => putNoteRow(db, { title: 'Wi-Fi casa', text: 'vecchia', reserved: true, createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect((sheet(wrapper).get('.field textarea').element as HTMLTextAreaElement).value).toBe('vecchia'))
  await sheet(wrapper).get('.field textarea').setValue('')
  const now = vi.spyOn(Date, 'now')
  try {
    leaveApp(now, 1_000, 70_000)
  } finally {
    now.mockRestore()
  }
  await vi.waitFor(() => expect(stack()).toEqual(['notes']))
  const [n] = await repo.notes()
  expect((await repo.getNote(n.id))?.text).toBe('vecchia')
})

test("una nota non riservata non si chiude uscendo dall'app", async () => {
  const { wrapper } = await mountApp(async db => putNoteRow(db, { title: '', text: 'Comprare il latte', createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['notes', 'sheet']))
  const now = vi.spyOn(Date, 'now')
  try {
    leaveApp(now, 1_000, 500_000)
  } finally {
    now.mockRestore()
  }
  await settle()
  expect(stack()).toEqual(['notes', 'sheet'])
})

test("riservata con sopra il pannello della categoria: oltre un minuto fuori dall'app si chiude tutto, e la nota si salva", async () => {
  const { wrapper, repo } = await mountApp(async db => putNoteRow(db, { title: 'Wi-Fi casa', text: 'vecchia', reserved: true, createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect((sheet(wrapper).get('.field textarea').element as HTMLTextAreaElement).value).toBe('vecchia'))
  await sheet(wrapper).get('.field textarea').setValue('nuova')
  await chip(wrapper, 'Nuova').trigger('click')
  expect(stack()).toEqual(['notes', 'sheet', 'categorySheet'])
  const now = vi.spyOn(Date, 'now')
  try {
    leaveApp(now, 1_000, 70_000)
  } finally {
    now.mockRestore()
  }
  await vi.waitFor(() => expect(stack()).toEqual(['notes']))
  const [n] = await repo.notes()
  await vi.waitFor(async () => expect((await repo.getNote(n.id))?.text).toBe('nuova'))
})


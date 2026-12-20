/**
 * La schermata Note (spec note-categorie-icone §7.3–§7.5, spec 1.1 §7.2): righe con titolo, senza titolo e riservate (lo scudo e
 * «Riservata» al posto del testo), filtro per categoria con i chip in alto (sempre con «Riservata» dopo «Tutte»), il + che parte dalla categoria del filtro, e l'apertura di una nota
 * riservata con impronta o PIN. Review Focus 3 (doppio tocco) e 5 (riservata senza titolo). Impronta e PIN sono finti.
 */

import { enableAutoUnmount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putNoteRow } from '../db/helpers'
import { chip, mountApp, notesScreen, openNotes, rows, settle, sheet, stack } from './helpers'

// Il modulo dell'impronta finto; vi.hoisted perché vi.mock sale in cima al file.
const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(), unlock: vi.fn(), setSecureScreen: vi.fn() }))
vi.mock('../../src/platform/deviceLock', () => lock)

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

// I chip del filtro in alto (il loro testo, senza i nomi dei glifi: la spunta del chip scelto e la forma della categoria).
const filterChips = (w: VueWrapper) =>
  notesScreen(w).findAll('.filter .chip').map(c => c.text().replace(/^check/, '').replace(/^(?:star|circle|square|change_history|hexagon|shield_lock)/, ''))
// Il chip del filtro con quel nome.
const filterChip = (w: VueWrapper, name: string) => notesScreen(w).findAll('.filter .chip').find(c => c.text().endsWith(name)) as DOMWrapper<HTMLElement>
// Il testo sotto il titolo di ogni riga, o null se la riga non ce l'ha.
const previews = (w: VueWrapper) => rows(w).map(r => (r.find('.preview').exists() ? r.get('.preview').text() : null))

test('righe con titolo, senza titolo e riservate (Review Focus 5)', async () => {
  const { wrapper } = await mountApp(async db => {
    await putNoteRow(db, { title: 'Idea per la tesina', text: 'Partire dalle fonti e poi...', createdAt: +new Date(2026, 11, 9, 9) })
    await putNoteRow(db, { title: 'Wi-Fi casa', text: 'password123', reserved: true, createdAt: +new Date(2026, 11, 8, 9) })
    await putNoteRow(db, { title: '', text: 'Chiedere a Marco delle slide', createdAt: +new Date(2026, 11, 7, 9) })
    await putNoteRow(db, { title: '', text: 'pin 4321', reserved: true, createdAt: +new Date(2026, 11, 6, 9) })
  })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(4))
  expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Idea per la tesina', 'Wi-Fi casa', 'Chiedere a Marco delle slide', 'Nota riservata'])
  // una riservata non mostra nessun testo: «Riservata» sta nella riga delle categorie, qui sotto
  expect(previews(wrapper)).toEqual(['Partire dalle fonti e poi...', null, null, null])
  expect(rows(wrapper)[1].get('.supporting .reserved .ms').text()).toBe('shield_lock')
  expect(notesScreen(wrapper).text()).not.toContain('••••••••')
  expect(notesScreen(wrapper).text()).not.toContain('password123')
  expect(notesScreen(wrapper).text()).not.toContain('pin 4321')
  // anche senza categorie delle note la fila del filtro c'è, con «Riservata» dopo «Tutte»
  expect(filterChips(wrapper)).toEqual(['Tutte', 'Riservata'])
})

test('una nota riservata mette «Riservata» nella riga delle categorie, prima della sua', async () => {
  // «Riservata» è una categoria speciale: sta insieme alle altre, non al posto del testo
  const { wrapper, repo } = await mountApp()
  const pensieri = await repo.addCategory({ name: 'Pensieri', kind: 'note', colorIndex: 5, shape: 'star' })
  await repo.addNote({ title: 'Wi-Fi casa', text: 'password123', categoryId: pensieri.id, reserved: true })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  const riga = rows(wrapper)[0]
  // niente riga del testo: quello di una riservata non si mostra mai
  expect(riga.find('.preview').exists()).toBe(false)
  expect(riga.findAll('.supporting .meta').map(m => m.text())).toEqual(['shield_lockRiservata', 'starPensieri', 'mer 9 dic'])
  expect(riga.text()).not.toContain('password123')
})

test('una riservata senza categoria mostra solo «Riservata» e la data', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addNote({ title: 'Wi-Fi casa', text: 'password123', categoryId: null, reserved: true })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  expect(rows(wrapper)[0].findAll('.supporting .meta').map(m => m.text())).toEqual(['shield_lockRiservata', 'mer 9 dic'])
})

test('la riga mostra forma e nome della categoria, poi la data', async () => {
  const { wrapper, repo } = await mountApp()
  const pensieri = await repo.addCategory({ name: 'Pensieri', kind: 'note', colorIndex: 5, shape: 'star' })
  await repo.addNote({ title: 'Idea', text: 'x', categoryId: pensieri.id, reserved: false })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  const supporting = rows(wrapper)[0].get('.supporting')
  expect(supporting.find('.mark[data-shape="star"]').exists()).toBe(true)
  expect(supporting.text()).toContain('Pensieri')
  expect(supporting.text()).toContain('mer 9 dic')
})

test('filtro per categoria; il + crea la nota già nella categoria scelta', async () => {
  const { wrapper, repo } = await mountApp()
  const pwd = await repo.addCategory({ name: 'Password', kind: 'note', colorIndex: 7, shape: 'square' })
  await repo.addNote({ title: 'Wi-Fi casa', text: 'x', categoryId: pwd.id, reserved: false })
  await repo.addNote({ title: 'Pensiero', text: 'y', categoryId: null, reserved: false })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(filterChips(wrapper)).toEqual(['Tutte', 'Riservata', 'Password']))
  expect(filterChip(wrapper, 'Tutte').attributes('aria-pressed')).toBe('true')
  await filterChip(wrapper, 'Password').trigger('click')
  await vi.waitFor(() => expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Wi-Fi casa']))
  expect(filterChip(wrapper, 'Password').attributes('aria-pressed')).toBe('true')
  await notesScreen(wrapper).get('.fab').trigger('click')
  await vi.waitFor(() => expect(chip(wrapper, 'Password')?.attributes('aria-pressed')).toBe('true'))
})

test('il filtro torna a Tutte se la sua categoria viene eliminata', async () => {
  const { wrapper, repo } = await mountApp()
  const idee = await repo.addCategory({ name: 'Idee', kind: 'note', colorIndex: 4, shape: 'circle' })
  await repo.addNote({ title: '', text: 'z', categoryId: null, reserved: false })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(filterChips(wrapper)).toEqual(['Tutte', 'Riservata', 'Idee']))
  await filterChip(wrapper, 'Idee').trigger('click')
  await repo.deleteCategory(idee.id)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  expect(filterChips(wrapper)).toEqual(['Tutte', 'Riservata'])
  expect(filterChip(wrapper, 'Tutte').attributes('aria-pressed')).toBe('true')
})

test('aprire una riservata chiede impronta o PIN; annullando non si apre niente', async () => {
  const { wrapper } = await mountApp(async db => putNoteRow(db, { title: 'Wi-Fi casa', text: 'password123', reserved: true, createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  lock.unlock.mockResolvedValueOnce(false)
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await settle()
  expect(lock.unlock).toHaveBeenCalledWith('Apri la nota «Wi-Fi casa»')
  expect(stack()).toEqual(['notes'])
  lock.unlock.mockResolvedValueOnce(true)
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect((sheet(wrapper).get('.field textarea').element as HTMLTextAreaElement).value).toBe('password123'))
})

test('una nota non riservata si apre senza chiedere niente', async () => {
  const { wrapper } = await mountApp(async db => putNoteRow(db, { title: '', text: 'Comprare il latte', createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['notes', 'sheet']))
  expect(lock.unlock).not.toHaveBeenCalled()
})

test('doppio tocco su una riservata: una sola richiesta, un solo pannello (Review Focus 3)', async () => {
  const { wrapper } = await mountApp(async db => putNoteRow(db, { title: 'Wi-Fi casa', text: 'p', reserved: true, createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  let answer!: (ok: boolean) => void
  lock.unlock.mockReturnValueOnce(new Promise<boolean>(resolve => (answer = resolve)))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await rows(wrapper)[0].get('.row-main').trigger('click')
  answer(true)
  await vi.waitFor(() => expect(stack()).toEqual(['notes', 'sheet']))
  expect(lock.unlock).toHaveBeenCalledTimes(1)
})

test('elenco filtrato vuoto', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addCategory({ name: 'Idee', kind: 'note', colorIndex: 4, shape: 'circle' })
  await repo.addNote({ title: '', text: 'z', categoryId: null, reserved: false })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(filterChips(wrapper)).toEqual(['Tutte', 'Riservata', 'Idee']))
  await filterChip(wrapper, 'Idee').trigger('click')
  await vi.waitFor(() => expect(notesScreen(wrapper).find('.empty h2').exists()).toBe(true))
  expect(notesScreen(wrapper).get('.empty h2').text()).toBe('Nessuna nota in questa categoria')
})

test('filtro Riservata: solo le note riservate, di qualunque categoria', async () => {
  const { wrapper, repo } = await mountApp()
  const pwd = await repo.addCategory({ name: 'Password', kind: 'note', colorIndex: 7, shape: 'square' })
  await repo.addNote({ title: 'Wi-Fi casa', text: 'x', categoryId: pwd.id, reserved: true })
  await repo.addNote({ title: 'Diario', text: 'y', categoryId: null, reserved: true })
  await repo.addNote({ title: 'Pensiero', text: 'z', categoryId: null, reserved: false })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(3))
  expect(filterChip(wrapper, 'Riservata').get('.ms:not(.chk)').text()).toBe('shield_lock')
  await filterChip(wrapper, 'Riservata').trigger('click')
  // le note hanno la stessa ora di creazione (orologio fermo): l'ordine tra loro non conta
  await vi.waitFor(() => expect(rows(wrapper).map(r => r.get('.headline').text()).sort()).toEqual(['Diario', 'Wi-Fi casa']))
  expect(filterChip(wrapper, 'Riservata').attributes('aria-pressed')).toBe('true')
  // la riga riservata tiene la sua categoria normale
  const wifi = rows(wrapper).find(r => r.get('.headline').text() === 'Wi-Fi casa')!
  expect(wifi.get('.supporting').text()).toContain('Password')
})

test('filtro Riservata senza note riservate: lo stato vuoto della categoria', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addNote({ title: '', text: 'z', categoryId: null, reserved: false })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await filterChip(wrapper, 'Riservata').trigger('click')
  await vi.waitFor(() => expect(notesScreen(wrapper).find('.empty h2').exists()).toBe(true))
  expect(notesScreen(wrapper).get('.empty h2').text()).toBe('Nessuna nota in questa categoria')
})

test('con il filtro Riservata il + apre una nota con Riservata già acceso', async () => {
  const { wrapper } = await mountApp()
  await openNotes(wrapper)
  await vi.waitFor(() => expect(filterChips(wrapper)).toEqual(['Tutte', 'Riservata']))
  await filterChip(wrapper, 'Riservata').trigger('click')
  await notesScreen(wrapper).get('.fab').trigger('click')
  await vi.waitFor(() => expect(sheet(wrapper).get('[role="switch"]').attributes('aria-checked')).toBe('true'))
  // senza titolo una riservata non si salva
  expect(sheet(wrapper).text()).toContain('Serve un titolo per le note riservate')
  // nessuna categoria normale scelta
  expect(sheet(wrapper).findAll('.chip[aria-pressed="true"]')).toHaveLength(0)
})

test('con il filtro Riservata ma senza blocco schermo: la nota nuova parte non riservata, con il motivo', async () => {
  lock.lockAvailable.mockResolvedValue(false)
  const { wrapper } = await mountApp()
  await openNotes(wrapper)
  await vi.waitFor(() => expect(filterChips(wrapper)).toEqual(['Tutte', 'Riservata']))
  await filterChip(wrapper, 'Riservata').trigger('click')
  await notesScreen(wrapper).get('.fab').trigger('click')
  await vi.waitFor(() => expect(sheet(wrapper).text()).toContain('Imposta un blocco schermo per usare le note riservate'))
  expect(sheet(wrapper).get('[role="switch"]').attributes('aria-checked')).toBe('false')
})

/**
 * Schermata Giornata (Task 9 del piano; spec §7.1–7.3): tab degli ultimi tre giorni, cambio giorno con un tocco o scorrendo,
 * righe con categoria, scadenze e riporto, spunta e sezione Completate, stati vuoti.
 * Parte dai dati di esempio del mockup, con oggi mercoledì 9 dicembre 2026.
 */

import { enableAutoUnmount, flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import DayTabs from '../../src/ui/components/DayTabs.vue'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putEntry, putTask } from '../db/helpers'
import { mountApp } from './helpers'

// Dopo ogni test: smonta l'app e chiude livelli e snackbar, che restano condivisi da un test all'altro.
enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
})

// Le tab dei tre giorni.
const tabs = (w: VueWrapper) => w.findAll('[role=tab]')
// Il titolo nella barra in alto.
const title = (w: VueWrapper) => w.get('h1').text()
// Le righe della giornata: tutte, o solo le da fare ('open') o le Completate ('done').
const rows = (w: VueWrapper, list?: 'open' | 'done') => w.findAll(list ? `.${list}-list .row` : '.row')
// I titoli di quelle righe, in ordine.
const titles = (w: VueWrapper, list?: 'open' | 'done') => rows(w, list).map(r => r.get('.headline').text())
// La riga con quel titolo.
const rowOf = (w: VueWrapper, text: string) => rows(w).find(r => r.get('.headline').text() === text) as DOMWrapper<HTMLElement>
// Aspetta che il database risponda e compaia almeno una riga: vi.waitFor ripete il controllo finché passa.
const loaded = (w: VueWrapper) => vi.waitFor(() => expect(rows(w).length).toBeGreaterThan(0))

/** Simula un dito che scorre sulla lista: dx > 0 va a destra (giorno prima), dx < 0 a sinistra; dy è lo spostamento in verticale. */
function swipe(w: VueWrapper, dx: number, dy = 4) {
  const el = w.get('.content').element
  // Manda un evento pointer all'area che scorre, come farebbe il dito.
  const fire = (type: string, x: number, y: number) =>
    el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true }))
  fire('pointerdown', 200, 300)
  fire('pointermove', 200 + dx / 2, 300 + dy / 2)
  fire('pointermove', 200 + dx, 300 + dy)
  fire('pointerup', 200 + dx, 300 + dy)
}

test('tab degli ultimi tre giorni con le loro date, oggi selezionato; un tocco cambia giorno, titolo e FAB', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  expect(tabs(wrapper).map(t => t.text())).toEqual(['Lun 7', 'Mar 8', 'Mer 9'])
  expect(tabs(wrapper)[2].attributes('aria-selected')).toBe('true')
  expect(title(wrapper)).toBe('Mercoledì 9')
  expect(wrapper.get('.fab').attributes('aria-label')).toBe('Nuova task')
  await tabs(wrapper)[1].trigger('click')
  expect(title(wrapper)).toBe('Martedì 8')
  expect(tabs(wrapper)[1].attributes('aria-selected')).toBe('true')
  expect(wrapper.get('.fab').attributes('aria-label')).toBe('Nuova task per martedì 8')
  expect(titles(wrapper, 'open')).toEqual(['Relazione di laboratorio', 'Finire il video su Rust', 'Elden Ring: boss del castello'])
})

test('scorrendo a destra si va al giorno prima; a sinistra da oggi, o in verticale, non succede nulla', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  // A sinistra da oggi: non c'è un giorno dopo.
  swipe(wrapper, -120)
  await wrapper.vm.$nextTick()
  expect(title(wrapper)).toBe('Mercoledì 9')
  // Più in verticale che in orizzontale: non conta come scorrimento laterale.
  swipe(wrapper, 60, 100)
  await wrapper.vm.$nextTick()
  expect(title(wrapper)).toBe('Mercoledì 9')
  // A destra: il giorno prima.
  swipe(wrapper, 120)
  await wrapper.vm.$nextTick()
  expect(title(wrapper)).toBe('Martedì 8')
})

test('righe: categoria, scadenze colorate solo entro 2 giorni, riporto', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  const rel = rowOf(wrapper, 'Relazione di laboratorio')
  expect(rel.get('.meta.late').text()).toContain('Scaduta ieri')
  expect(rel.text()).toContain('Studio')
  // il riporto ha la classe carried (viola): portare avanti una task non è un errore; la scadenza mancata resta rossa
  expect(rel.get('.meta.carried').text()).toBe('Da ieri')
  expect(rowOf(wrapper, 'Esercizi di matematica p. 112').get('.meta.warn').text()).toContain('Entro domani')
  const slide = rowOf(wrapper, 'Slide di storia, cap. 4')
  expect(slide.text()).toContain('Entro lun 14')
  expect(slide.find('.warn').exists()).toBe(false)
  expect(rowOf(wrapper, 'Elden Ring: boss del castello').get('.meta.carried').text()).toBe('Da 3 giorni')
  // fatta: niente scadenza né riporto (resta solo il segno della categoria, .mark)
  expect(rowOf(wrapper, 'Ripasso di inglese').find('.meta .ms:not(.mark)').exists()).toBe(false)
})

test('spunta: la riga passa in Completate (3), barrata; togliendo la spunta torna in fondo alle da fare', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  expect(wrapper.get('.sec-head').text()).toContain('Completate (2)')
  await rowOf(wrapper, 'Slide di storia, cap. 4').get('.check').trigger('click')
  await vi.waitFor(() => expect(wrapper.get('.sec-head').text()).toContain('Completate (3)'))
  expect(titles(wrapper, 'done')).toContain('Slide di storia, cap. 4')
  const done = rowOf(wrapper, 'Slide di storia, cap. 4')
  expect(done.classes()).toContain('done-row')
  expect(done.get('.check').attributes('aria-checked')).toBe('true')
  await rowOf(wrapper, 'Ripasso di inglese').get('.check').trigger('click')
  await vi.waitFor(() => expect(titles(wrapper, 'open').at(-1)).toBe('Ripasso di inglese'))
  expect(wrapper.get('.sec-head').text()).toContain('Completate (2)')
})

test('giorno passato: Riportata sulle da fare; spuntarla la toglie dai giorni dopo, con Annulla', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  await tabs(wrapper)[1].trigger('click')
  const rel = rowOf(wrapper, 'Relazione di laboratorio')
  expect(rel.get('.meta.carried').text()).toBe('Riportata')
  // Nei giorni passati "Riportata" prende il posto di "Da ieri".
  expect(rel.text()).not.toContain('Da ')
  await rel.get('.check').trigger('click')
  await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Fatta martedì: tolta dai giorni dopo'))
  // Torna a oggi: la task non c'è più; Annulla la rimette in cima alle da fare.
  await tabs(wrapper)[2].trigger('click')
  await vi.waitFor(() => expect(titles(wrapper)).not.toContain('Relazione di laboratorio'))
  await wrapper.get('.snack-action').trigger('click')
  await vi.waitFor(() => expect(titles(wrapper, 'open')[0]).toBe('Relazione di laboratorio'))
})

test('stati vuoti di oggi e dei giorni passati', async () => {
  // Nessun dato di esempio: il database ha solo le categorie predefinite.
  const { wrapper } = await mountApp(async () => {})
  await vi.waitFor(() => expect(wrapper.find('.empty h2').exists()).toBe(true))
  expect(wrapper.get('.empty h2').text()).toBe('Niente da fare per oggi')
  expect(wrapper.get('.empty p').text()).toBe('Tocca + per aggiungere una task. Quelle che non finisci passano da sole al giorno dopo.')
  await tabs(wrapper)[0].trigger('click')
  expect(wrapper.get('.empty h2').text()).toBe('Nessuna task in questa giornata')
  expect(wrapper.get('.empty p').text()).toBe('Se quel giorno hai fatto qualcosa senza segnarlo, aggiungilo con +.')
})

test('tutto fatto: il riquadro di oggi e quello dei giorni passati', async () => {
  // Solo due task, entrambe fatte: una oggi (9 dicembre) e una ieri (8 dicembre).
  const { wrapper } = await mountApp(async db => {
    const a = await putTask(db, 'Fatta oggi')
    await putEntry(db, a, '2026-12-09', { done: true, doneAt: 1 })
    const b = await putTask(db, 'Fatta ieri')
    await putEntry(db, b, '2026-12-08', { done: true, doneAt: 1 })
  })
  await vi.waitFor(() => expect(wrapper.find('.all-done').exists()).toBe(true))
  expect(wrapper.get('.all-done').text()).toContain('Hai finito tutto per oggi.')
  await tabs(wrapper)[1].trigger('click')
  expect(wrapper.get('.all-done').text()).toContain('Tutto fatto in questa giornata.')
})

test('all\'apertura l\'indicatore della tab è già al suo posto, senza scivolare', async () => {
  // Solo la barra delle tab: al primo disegno l'indicatore non ha transizione, dopo il primo aggiornamento sì.
  const tabsBar = mount(DayTabs, { props: { labels: ['Lun 7', 'Mar 8', 'Mer 9'], selected: 2, panelId: 'p' } })
  expect(tabsBar.get('.tab-ind').attributes('style')).toContain('transition: none')
  await flushPromises()
  expect(tabsBar.get('.tab-ind').attributes('style')).not.toContain('transition')
})

test('Completate è aperta all\'inizio e si chiude con un tocco', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  const head = wrapper.get('.sec-head')
  expect(head.attributes('aria-expanded')).toBe('true')
  expect(wrapper.get('.done-list').attributes('hidden')).toBeUndefined()
  await head.trigger('click')
  expect(head.attributes('aria-expanded')).toBe('false')
  expect(wrapper.get('.done-list').attributes('hidden')).toBeDefined()
})

/**
 * Funzioni comuni ai test dell'interfaccia: montare l'app intera su un database nuovo, premere Indietro, lasciare tempo
 * al database quando non c'è nulla di preciso da aspettare; trovare pannelli, chip, pulsanti e dialog; la pressione lunga.
 */

import { nextTick } from 'vue'
import { type DOMWrapper, mount, type VueWrapper } from '@vue/test-utils'
import App from '../../src/App.vue'
import type { SessionDb } from '../../src/db/schema'
import { useLayers } from '../../src/ui/layers'
import { RepoKey } from '../../src/ui/repo'
import { LONG_PRESS_MS } from '../../src/ui/useDaySwipe'
import { freshRepo } from '../db/helpers'
import { loadSample } from '../fixtures/sample'

/** Monta l'app intera su un database nuovo riempito da `fill` (di default i dati di esempio del mockup), con l'orologio alle 10:00 del 2026-12-09 (se non si passa `clock`). */
export async function mountApp(fill: (db: SessionDb) => Promise<unknown> = loadSample, clock?: () => Date) {
  const { db, repo } = await freshRepo(clock)
  await fill(db)
  // attachTo: l'app entra davvero nel documento, come nel browser; provide: i componenti trovano il repository con useRepo().
  const wrapper = mount(App, { attachTo: document.body, global: { provide: { [RepoKey as symbol]: repo } } })
  return { wrapper, db, repo }
}

/** L'Indietro del web: il tasto Esc. */
export function pressBack(): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
}

/** Dà a fake-indexeddb e alle query live di Dexie il tempo di rispondere, quando non c'è nulla di preciso da aspettare (per esempio, per controllare che qualcosa non succeda). */
export function settle(ms = 100): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/** I livelli aperti, dal più basso al più alto. */
export const stack = () => useLayers().stack.value

/** Il pannello dal basso aperto per primo (task o nota). */
export const sheet = (w: VueWrapper) => w.get('.sheet')

/** Il pannello della categoria, che si apre sopra quello della task o della nota: l'ultimo montato. */
export const categorySheet = (w: VueWrapper) => w.findAll('.sheet').at(-1) as DOMWrapper<HTMLElement>

/** La chip del primo pannello che contiene quel testo (undefined se non c'è). */
export const chip = (w: VueWrapper, text: string) => sheet(w).findAll('.chip').find(c => c.text().includes(text)) as DOMWrapper<HTMLElement>

/** Il pulsante con esattamente quel testo. */
export const button = (w: { findAll(selector: string): DOMWrapper<Element>[] }, text: string) =>
  w.findAll('button').find(b => b.text() === text) as DOMWrapper<HTMLElement>

/** La finestra di conferma. */
export const dialog = (w: VueWrapper) => w.get('.dialog')

/** La schermata con quell'aria-label (per esempio "Note" o "Impostazioni"). */
export const screen = (w: VueWrapper, label: string) => w.get(`section[aria-label="${label}"]`)

/** Apre una voce del menù laterale, cercandola per nome (il primo testo della voce, senza la scritta sotto). */
export async function openFromMenu(w: VueWrapper, label: string): Promise<void> {
  await w.get('[aria-label^="Apri il menù"]').trigger('click')
  await w.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === label)!.trigger('click')
  await nextTick()
}

/** Tocca il FAB della Giornata per aprire il pannello Nuova task. */
export async function openNew(w: VueWrapper): Promise<void> {
  await w.get('section[aria-label="Giornata"] .fab').trigger('click')
  await nextTick()
}

/** Una pressione lunga come la fa un dito: giù, fermo più di LONG_PRESS_MS (con un orologio finto), su, e il clic che il browser manda dopo. */
export async function longPress(el: Pick<DOMWrapper<Element>, 'trigger'>): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    await el.trigger('pointerdown', { clientX: 10, clientY: 10 })
    vi.advanceTimersByTime(LONG_PRESS_MS + 50)
  } finally {
    vi.useRealTimers()
  }
  await el.trigger('pointerup', { clientX: 10, clientY: 10 })
  await el.trigger('click')
  await nextTick()
}

/** Apre la schermata Note dal menù. */
export const openNotes = (w: VueWrapper) => openFromMenu(w, 'Note')

/** La schermata Note. */
export const notesScreen = (w: VueWrapper) => screen(w, 'Note')

/** Le righe della schermata Note, dalla più recente. */
export const rows = (w: VueWrapper) => notesScreen(w).findAll('.row')

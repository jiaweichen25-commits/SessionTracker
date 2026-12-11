/**
 * Funzioni comuni ai test dell'interfaccia (Task 8–13 del piano): montare l'app intera su un database nuovo,
 * premere Indietro e lasciare tempo al database quando non c'è nulla di preciso da aspettare.
 */

import { mount } from '@vue/test-utils'
import App from '../../src/App.vue'
import type { SessionDb } from '../../src/db/schema'
import { RepoKey } from '../../src/ui/repo'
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

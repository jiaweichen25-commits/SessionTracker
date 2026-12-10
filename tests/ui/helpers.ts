import { mount } from '@vue/test-utils'
import App from '../../src/App.vue'
import type { SessionDb } from '../../src/db/schema'
import { RepoKey } from '../../src/ui/repo'
import { freshRepo } from '../db/helpers'
import { loadSample } from '../fixtures/sample'

/** Mounts the whole app on a fresh database filled by `fill` (the mockup's sample data by default), clock at 2026-12-09 10:00. */
export async function mountApp(fill: (db: SessionDb) => Promise<unknown> = loadSample, clock?: () => Date) {
  const { db, repo } = await freshRepo(clock)
  await fill(db)
  const wrapper = mount(App, { attachTo: document.body, global: { provide: { [RepoKey as symbol]: repo } } })
  return { wrapper, db, repo }
}

/** The web's Back: Escape. */
export function pressBack(): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
}

/** Gives fake-indexeddb and Dexie's live queries time to answer, when there is nothing positive to wait for. */
export function settle(ms = 100): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

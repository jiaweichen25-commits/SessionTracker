/**
 * Cambio di giorno (Task 9 del piano, useDayClock; spec §7.3): al ritorno nell'app dopo mezzanotte,
 * a mezzanotte con l'app aperta e, su Android, quando l'app riprende (evento resume).
 * A ogni cambio di giorno il riporto delle task non fatte parte una volta sola.
 */

import { defineComponent, h, nextTick } from 'vue'
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils'
import { toKey } from '../../src/core/dates'
import { useLayers } from '../../src/ui/layers'
import { RepoKey } from '../../src/ui/repo'
import { useDayClock } from '../../src/ui/useDayClock'
import { mountApp } from './helpers'

// Stato condiviso con i moduli finti qui sotto: `native` dice se fingere di essere su Android, `listeners` raccoglie gli ascoltatori registrati.
// vi.hoisted lo crea prima dei vi.mock, che Vitest sposta in cima al file.
const env = vi.hoisted(() => ({ native: false, listeners: new Map<string, () => void>() }))
// Capacitor finto: si è "su Android" solo quando env.native è true.
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }))
// Plugin App finto: addListener salva l'ascoltatore in env.listeners, così il test può farlo scattare a mano.
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (event: string, listener: () => void) => {
      env.listeners.set(event, listener)
      return { remove: async () => {} }
    }),
    minimizeApp: vi.fn(async () => {}),
  },
}))

// Dopo ogni test: smonta, chiude i livelli, torna "sul web" senza ascoltatori e rimette l'orologio vero.
enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  env.native = false
  env.listeners.clear()
  vi.useRealTimers()
})

/** Un componente che mostra il giorno di useDayClock, su un repository finto il cui giorno segue l'orologio di sistema (finto). */
function mountClock() {
  // Il repository finto ha solo ciò che useDayClock usa: today() legge l'orologio, runRollover conta le chiamate.
  const repo = { today: () => toKey(new Date()), runRollover: vi.fn(async () => 0) }
  const Clock = defineComponent({
    setup() {
      const today = useDayClock()
      return () => h('p', today.value)
    },
  })
  // provide: dentro il componente useRepo() trova il repository finto.
  const wrapper = mount(Clock, { global: { provide: { [RepoKey as symbol]: repo } } })
  return { wrapper, repo }
}

// Le etichette delle tab.
const tabLabels = (w: VueWrapper) => w.findAll('[role=tab]').map(t => t.text())

test('tornando all\'app dopo mezzanotte passa al giorno nuovo e riporta le non fatte', async () => {
  // Dati di esempio; l'orologio del repository legge `now`, che il test sposta in avanti.
  let now = new Date(2026, 11, 9, 10)
  const { wrapper } = await mountApp(undefined, () => now)
  await vi.waitFor(() => expect(wrapper.findAll('.row').length).toBeGreaterThan(0))
  // La mattina dopo l'utente torna all'app: il browser manda visibilitychange.
  now = new Date(2026, 11, 10, 8)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.waitFor(() => expect(tabLabels(wrapper)).toEqual(['Mar 8', 'Mer 9', 'Gio 10']))
  await vi.waitFor(() => {
    const rel = wrapper.findAll('.open-list .row').find(r => r.get('.headline').text() === 'Relazione di laboratorio')
    expect(rel?.text()).toContain('Da 2 giorni')
  })
})

test('a mezzanotte, con l\'app aperta, cambia giorno e fa il riporto', async () => {
  // Orologio e timer finti, fermi a un secondo prima di mezzanotte.
  vi.useFakeTimers({ now: new Date(2026, 11, 9, 23, 59, 59) })
  const { wrapper, repo } = mountClock()
  expect(wrapper.text()).toBe('2026-12-09')
  // Fa passare 2,5 s: il controllo scatta 1 s dopo mezzanotte.
  await vi.advanceTimersByTimeAsync(2500)
  await nextTick()
  expect(wrapper.text()).toBe('2026-12-10')
  expect(repo.runRollover).toHaveBeenCalledOnce()
  // Un minuto dopo: nessun altro riporto.
  await vi.advanceTimersByTimeAsync(60_000)
  expect(repo.runRollover).toHaveBeenCalledOnce()
})

test('su Android controlla il giorno quando l\'app riprende', async () => {
  env.native = true
  // Finge solo la data (Date); i timer restano veri.
  vi.useFakeTimers({ now: new Date(2026, 11, 9, 22), toFake: ['Date'] })
  const { wrapper, repo } = mountClock()
  expect(env.listeners.has('resume')).toBe(true)
  // La mattina dopo Android riprende l'app: il test chiama l'ascoltatore di resume.
  vi.setSystemTime(new Date(2026, 11, 10, 7))
  env.listeners.get('resume')!()
  await vi.waitFor(() => expect(wrapper.text()).toBe('2026-12-10'))
  expect(repo.runRollover).toHaveBeenCalledOnce()
})

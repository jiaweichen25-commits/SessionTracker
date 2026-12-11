/**
 * Pausa e ripresa dell'app (src/platform/appLifecycle.ts): nel browser con visibilitychange, su Android con gli
 * eventi pause e resume di @capacitor/app. Servono alla regola del minuto delle note riservate (spec §7.5).
 */
import { onAppHidden, onAppVisible } from '../../src/platform/appLifecycle'

// Se fingere di essere su Android, e gli ascoltatori di @capacitor/app registrati, per evento.
const env = vi.hoisted(() => ({ native: false, listeners: {} as Record<string, () => void>, removed: [] as string[] }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }))
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: (event: string, cb: () => void) => {
      env.listeners[event] = cb
      return Promise.resolve({ remove: async () => void env.removed.push(event) })
    },
  },
}))

/** Finge che la pagina diventi nascosta o visibile, come quando si passa a un'altra app e si torna. */
function setVisibility(state: 'hidden' | 'visible'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  env.native = false
  env.listeners = {}
  env.removed = []
  setVisibility('visible')
})

test("nel browser: nascosta e di nuovo visibile con visibilitychange; la funzione restituita toglie l'ascolto", () => {
  const hidden = vi.fn()
  const visible = vi.fn()
  const offHidden = onAppHidden(hidden)
  const offVisible = onAppVisible(visible)
  setVisibility('hidden')
  setVisibility('visible')
  expect(hidden).toHaveBeenCalledTimes(1)
  expect(visible).toHaveBeenCalledTimes(1)
  offHidden()
  offVisible()
  setVisibility('hidden')
  setVisibility('visible')
  expect(hidden).toHaveBeenCalledTimes(1)
  expect(visible).toHaveBeenCalledTimes(1)
})

test('su Android: eventi pause e resume', async () => {
  env.native = true
  const hidden = vi.fn()
  const visible = vi.fn()
  const offHidden = onAppHidden(hidden)
  onAppVisible(visible)
  env.listeners.pause()
  env.listeners.resume()
  expect(hidden).toHaveBeenCalledTimes(1)
  expect(visible).toHaveBeenCalledTimes(1)
  offHidden()
  await vi.waitFor(() => expect(env.removed).toEqual(['pause']))
})

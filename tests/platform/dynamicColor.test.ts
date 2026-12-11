/**
 * Il colore dinamico (src/platform/dynamicColor.ts, Task 15): su Android 12 e successivi l'app prende i colori
 * dallo sfondo del telefono, sia nel tema chiaro sia in quello scuro, così il pulsante del tema continua a funzionare.
 * Nel browser, su Android più vecchi o se il plugin non risponde restano i colori di base (styles/tokens.css).
 * Capacitor e il plugin DynamicColor sono finti: il telefono ha come colore di base un verde.
 */
import { schemeToCssVars } from '../../src/core/theme'
import { applyDynamicColor } from '../../src/platform/dynamicColor'

const SEED = '#3F6E4E'
// Se fingere di essere su Android, e il plugin finto; vi.hoisted perché i vi.mock salgono in cima al file.
const env = vi.hoisted(() => ({ native: false, getSeed: vi.fn() }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native },
  registerPlugin: () => ({ getSeed: env.getSeed }),
}))

/** Il valore di una variabile CSS su <html> con il tema dato, come la vede la pagina. */
function cssVar(name: string, theme: 'light' | 'dark'): string {
  document.documentElement.dataset.theme = theme
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim().toLowerCase()
}

beforeEach(() => {
  env.getSeed.mockResolvedValue({ seed: SEED })
})
afterEach(() => {
  env.native = false
  vi.clearAllMocks()
  document.head.querySelectorAll('style').forEach(s => s.remove())
  delete document.documentElement.dataset.theme
})

test('su Android 12+ i colori vengono dallo sfondo del telefono, nel tema chiaro e in quello scuro', async () => {
  env.native = true
  await expect(applyDynamicColor()).resolves.toBe(true)
  expect(cssVar('--primary', 'light')).toBe(schemeToCssVars(SEED, false)['--primary'].toLowerCase())
  expect(cssVar('--surface', 'dark')).toBe(schemeToCssVars(SEED, true)['--surface'].toLowerCase())
  // il pulsante del tema riporta al chiaro: tornano i colori chiari
  expect(cssVar('--primary', 'light')).toBe(schemeToCssVars(SEED, false)['--primary'].toLowerCase())
})

test('nel browser restano i colori di base', async () => {
  await expect(applyDynamicColor()).resolves.toBe(false)
  expect(env.getSeed).not.toHaveBeenCalled()
  expect(cssVar('--primary', 'light')).toBe('')
})

test('su Android 11 o più vecchi (nessun colore dal telefono) restano i colori di base', async () => {
  env.native = true
  env.getSeed.mockResolvedValue({ seed: null })
  await expect(applyDynamicColor()).resolves.toBe(false)
  expect(cssVar('--primary', 'light')).toBe('')
})

test('se il plugin non risponde l\'app parte lo stesso, con i colori di base', async () => {
  env.native = true
  env.getSeed.mockRejectedValue(new Error('non disponibile'))
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(applyDynamicColor()).resolves.toBe(false)
  expect(error).toHaveBeenCalled()
  error.mockRestore()
})

/**
 * Le icone della barra di stato e della barra dei gesti (src/platform/systemBars.ts, Task 14 Step 6): su Android
 * seguono il tema dell'app, non quello del telefono, altrimenti con l'app chiara e il telefono scuro diventano
 * bianche su fondo chiaro e spariscono. Nel browser non fa niente. Capacitor è finto: registra solo le chiamate.
 */
import { SystemBars } from '@capacitor/core'
import { setSystemBarsTheme } from '../../src/platform/systemBars'

// Se fingere di essere su Android; vi.hoisted perché i vi.mock salgono in cima al file.
const env = vi.hoisted(() => ({ native: false }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native },
  SystemBars: { setStyle: vi.fn(async () => {}) },
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT', Default: 'DEFAULT' },
}))

afterEach(() => {
  env.native = false
  vi.clearAllMocks()
})

test('su Android: icone scure con il tema chiaro, chiare con il tema scuro', () => {
  env.native = true
  setSystemBarsTheme('light')
  expect(SystemBars.setStyle).toHaveBeenLastCalledWith({ style: 'LIGHT' })
  setSystemBarsTheme('dark')
  expect(SystemBars.setStyle).toHaveBeenLastCalledWith({ style: 'DARK' })
})

test('nel browser non fa niente', () => {
  setSystemBarsTheme('dark')
  expect(SystemBars.setStyle).not.toHaveBeenCalled()
})

test('se il plugin non risponde l\'app va avanti lo stesso', async () => {
  env.native = true
  vi.mocked(SystemBars.setStyle).mockRejectedValueOnce(new Error('non disponibile'))
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => setSystemBarsTheme('light')).not.toThrow()
  await vi.waitFor(() => expect(error).toHaveBeenCalled())
  error.mockRestore()
})

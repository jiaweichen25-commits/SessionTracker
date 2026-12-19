/**
 * Lo schermo intero del lettore (src/platform/fullscreen.ts): su Android nasconde e rimette le barre di sistema.
 * Nel browser non fa niente. Capacitor è finto: registra solo le chiamate.
 */
import { SystemBars } from '@capacitor/core'
import { enterFullscreen, exitFullscreen } from '../../src/platform/fullscreen'

// Se fingere di essere su Android; vi.hoisted perché i vi.mock salgono in cima al file.
const env = vi.hoisted(() => ({ native: false }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native },
  SystemBars: { hide: vi.fn(async () => {}), show: vi.fn(async () => {}) },
}))

afterEach(() => {
  env.native = false
  vi.clearAllMocks()
})

test('entrando nasconde le barre di sistema', async () => {
  env.native = true
  await enterFullscreen()
  expect(SystemBars.hide).toHaveBeenCalled()
  expect(SystemBars.show).not.toHaveBeenCalled()
})

test('uscendo le rimette', async () => {
  env.native = true
  await exitFullscreen()
  expect(SystemBars.show).toHaveBeenCalled()
  expect(SystemBars.hide).not.toHaveBeenCalled()
})

test('nel browser non fa niente', async () => {
  await enterFullscreen()
  await exitFullscreen()
  expect(SystemBars.hide).not.toHaveBeenCalled()
  expect(SystemBars.show).not.toHaveBeenCalled()
})

test('se il plugin non risponde l\'app va avanti lo stesso', async () => {
  env.native = true
  vi.mocked(SystemBars.hide).mockRejectedValueOnce(new Error('non disponibile'))
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(enterFullscreen()).resolves.toBeUndefined()
  expect(error).toHaveBeenCalled()
  error.mockRestore()
})

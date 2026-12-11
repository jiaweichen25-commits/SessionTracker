/**
 * Impronta o PIN del telefono e schermo protetto (src/platform/deviceLock.ts; spec note-categorie-icone §7.5).
 * Nel browser non c'è niente da chiedere; su Android passa dal plugin Java DeviceLock. Se il plugin dà errore
 * la nota resta chiusa. Capacitor e il plugin sono finti.
 */
import { lockAvailable, setSecureScreen, unlock } from '../../src/platform/deviceLock'

// Se fingere di essere su Android, e il plugin finto; vi.hoisted perché i vi.mock salgono in cima al file.
const env = vi.hoisted(() => ({
  native: false,
  plugin: { isAvailable: vi.fn(), authenticate: vi.fn(), setSecure: vi.fn() },
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native },
  registerPlugin: () => env.plugin,
}))

beforeEach(() => {
  env.plugin.isAvailable.mockResolvedValue({ available: true })
  env.plugin.authenticate.mockResolvedValue({ ok: true })
  env.plugin.setSecure.mockResolvedValue(undefined)
})
afterEach(() => {
  env.native = false
  vi.clearAllMocks()
})

test('nel browser: blocco disponibile, sblocco sempre riuscito, nessuna chiamata al plugin', async () => {
  await expect(lockAvailable()).resolves.toBe(true)
  await expect(unlock('Apri la nota')).resolves.toBe(true)
  await setSecureScreen(true)
  expect(env.plugin.authenticate).not.toHaveBeenCalled()
  expect(env.plugin.setSecure).not.toHaveBeenCalled()
})

test('su Android passa dal plugin', async () => {
  env.native = true
  env.plugin.authenticate.mockResolvedValue({ ok: false })
  await expect(lockAvailable()).resolves.toBe(true)
  await expect(unlock('Apri la nota «Wi-Fi casa»')).resolves.toBe(false)
  env.plugin.authenticate.mockResolvedValue({ ok: true })
  await expect(unlock('Apri la nota «Wi-Fi casa»')).resolves.toBe(true)
  expect(env.plugin.authenticate).toHaveBeenCalledWith({ reason: 'Apri la nota «Wi-Fi casa»' })
  await setSecureScreen(true)
  expect(env.plugin.setSecure).toHaveBeenCalledWith({ on: true })
})

test('senza blocco schermo: niente note riservate nuove, ma quelle esistenti si aprono senza richiesta', async () => {
  env.native = true
  env.plugin.isAvailable.mockResolvedValue({ available: false })
  await expect(lockAvailable()).resolves.toBe(false)
  await expect(unlock('Apri la nota')).resolves.toBe(true)
  expect(env.plugin.authenticate).not.toHaveBeenCalled()
})

test('se il plugin dà errore la nota resta chiusa', async () => {
  env.native = true
  env.plugin.authenticate.mockRejectedValue(new Error('rotto'))
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(unlock('Apri la nota')).resolves.toBe(false)
  env.plugin.isAvailable.mockRejectedValue(new Error('rotto'))
  await expect(lockAvailable()).resolves.toBe(false)
  await expect(unlock('Apri la nota')).resolves.toBe(false)
  // anche lo schermo protetto: l'errore si scrive e non blocca l'app
  env.plugin.setSecure.mockRejectedValue(new Error('rotto'))
  await expect(setSecureScreen(true)).resolves.toBeUndefined()
  expect(error).toHaveBeenCalled()
  error.mockRestore()
})

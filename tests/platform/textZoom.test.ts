/**
 * La dimensione del testo (src/platform/textZoom.ts, Task 14): su Android l'app usa la dimensione del carattere scelta
 * nelle impostazioni del telefono, come chiede il brief; nel browser non fa niente.
 * Capacitor e il plugin @capacitor/text-zoom sono finti: registrano solo le chiamate.
 */
import { TextZoom } from '@capacitor/text-zoom'
import { applySystemTextZoom } from '../../src/platform/textZoom'

// Se fingere di essere su Android; vi.hoisted perché i vi.mock salgono in cima al file.
const env = vi.hoisted(() => ({ native: false }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }))
// Il telefono ha il carattere al 130%.
vi.mock('@capacitor/text-zoom', () => ({
  TextZoom: {
    getPreferred: vi.fn(async () => ({ value: 1.3 })),
    set: vi.fn(async () => {}),
  },
}))

afterEach(() => {
  env.native = false
  vi.clearAllMocks()
})

test('su Android applica la dimensione del carattere del telefono', async () => {
  env.native = true
  await applySystemTextZoom()
  expect(TextZoom.set).toHaveBeenCalledWith({ value: 1.3 })
})

test('nel browser non fa niente', async () => {
  await applySystemTextZoom()
  expect(TextZoom.getPreferred).not.toHaveBeenCalled()
  expect(TextZoom.set).not.toHaveBeenCalled()
})

test('se il plugin non risponde l\'app parte lo stesso', async () => {
  env.native = true
  vi.mocked(TextZoom.getPreferred).mockRejectedValueOnce(new Error('non disponibile'))
  await expect(applySystemTextZoom()).resolves.toBeUndefined()
})

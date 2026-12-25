/**
 * L'orientamento dello schermo (src/platform/orientation.ts): su Android ogni richiesta arriva al plugin una volta sola, nel browser mai.
 */
import { setOrientation } from '../../src/platform/orientation'

const env = vi.hoisted(() => ({ native: false, orient: vi.fn(async (_: { to: string }) => {}) }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native },
  registerPlugin: () => ({ orient: env.orient }),
}))

test('ogni richiesta arriva al telefono una volta sola, e nel browser mai', async () => {
  setOrientation('landscape')
  expect(env.orient).not.toHaveBeenCalled()
  env.native = true
  for (const to of ['portrait', 'portrait', 'landscape', 'landscape', 'free', 'free'] as const) setOrientation(to)
  expect(env.orient.mock.calls.map(c => c[0].to)).toEqual(['portrait', 'landscape', 'free'])
})

test('se il plugin non risponde l\'app va avanti lo stesso', async () => {
  env.native = true
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  env.orient.mockRejectedValueOnce(new Error('non disponibile'))
  setOrientation('portrait')
  await vi.waitFor(() => expect(error).toHaveBeenCalled())
})

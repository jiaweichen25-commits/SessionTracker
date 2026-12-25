/**
 * La porta tra l'app e il servizio Android che suona (src/platform/audioPlayer.ts): i comandi arrivano al plugin Java con i nomi giusti,
 * le risposte tornano nella forma che l'app si aspetta, e un file rifiutato diventa AudioRefusedError.
 */
import { AudioRefusedError, audioPlayer, pickAudio, type Track } from '../../src/platform/audioPlayer'
import { pickFiles } from '../../src/platform/documentFiles'

const env = vi.hoisted(() => ({
  listeners: [] as Array<(s: unknown) => void>,
  removed: 0,
  plugin: {} as Record<string, ReturnType<typeof vi.fn>>,
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: (name: string) => {
    expect(name).toBe('AudioPlayer')
    return env.plugin
  },
}))
vi.mock('../../src/platform/documentFiles', () => ({ pickFiles: vi.fn(async () => []), documentSource: vi.fn() }))

const queue: Track[] = [{ id: 'a', fileName: 'a.mp3', title: 'A', reserved: false, speed: 1, positionMs: 0, durationMs: null }]

beforeEach(() => {
  for (const name of ['play', 'setQueue', 'pause', 'resume', 'seek', 'skip', 'replaySlow', 'setSpeed', 'close', 'forget']) env.plugin[name] = vi.fn(async () => {})
  env.plugin.state = vi.fn(async () => ({ seq: 1, id: null }))
  env.plugin.savedPositions = vi.fn(async () => ({ positions: { a: 5 } }))
  env.plugin.duration = vi.fn(async () => ({ durationMs: 60_000 }))
  env.plugin.addListener = vi.fn(async (_event: string, cb: (s: unknown) => void) => {
    env.listeners.push(cb)
    return { remove: async () => void env.removed++ }
  })
})

test('i comandi arrivano al plugin con i loro dati', async () => {
  await audioPlayer.play(queue, 'a')
  expect(env.plugin.play).toHaveBeenCalledWith({ queue, id: 'a' })
  await audioPlayer.setQueue(queue)
  expect(env.plugin.setQueue).toHaveBeenCalledWith({ queue })
  await audioPlayer.seek(5000)
  expect(env.plugin.seek).toHaveBeenCalledWith({ positionMs: 5000 })
  await audioPlayer.skip(-1)
  expect(env.plugin.skip).toHaveBeenCalledWith({ step: -1 })
  await audioPlayer.setSpeed(1.25)
  expect(env.plugin.setSpeed).toHaveBeenCalledWith({ speed: 1.25 })
  await audioPlayer.forget({ a: 5 })
  expect(env.plugin.forget).toHaveBeenCalledWith({ positions: { a: 5 } })
  for (const name of ['pause', 'resume', 'replaySlow', 'close'] as const) {
    await audioPlayer[name]()
    expect(env.plugin[name]).toHaveBeenCalledTimes(1)
  }
})

test('stato, punti salvati e durata tornano nella forma dell\'app', async () => {
  // il plugin può togliere i campi nulli: tornano null
  env.plugin.state.mockResolvedValueOnce({ seq: 1, playing: false })
  expect(await audioPlayer.state()).toEqual({ seq: 1, id: null, durationMs: null, playing: false })
  expect(await audioPlayer.savedPositions()).toEqual({ a: 5 })
  expect(await audioPlayer.duration('a.mp3')).toBe(60_000)
  expect(env.plugin.duration).toHaveBeenCalledWith({ fileName: 'a.mp3' })
  env.plugin.duration.mockResolvedValueOnce({})
  expect(await audioPlayer.duration('a.mp3')).toBeNull()
})

test('un file rifiutato diventa AudioRefusedError; un altro errore resta com\'è', async () => {
  env.plugin.duration.mockRejectedValueOnce(Object.assign(new Error('no'), { code: 'REFUSED' }))
  await expect(audioPlayer.duration('x.wma')).rejects.toBeInstanceOf(AudioRefusedError)
  env.plugin.duration.mockRejectedValueOnce(new Error('rotto'))
  await expect(audioPlayer.duration('x.wma')).rejects.toThrow('rotto')
})

test('gli stati arrivano a chi ascolta, finché non smette', async () => {
  const cb = vi.fn()
  const off = audioPlayer.onState(cb)
  env.listeners.at(-1)!({ seq: 2, id: 'a' })
  expect(cb).toHaveBeenCalledWith({ seq: 2, id: 'a', durationMs: null })
  off()
  await vi.waitFor(() => expect(env.removed).toBe(1))
})

test('il selettore chiede solo audio, anche più d\'uno', async () => {
  await pickAudio()
  expect(pickFiles).toHaveBeenCalledWith('audio/*,application/ogg', true)
})

test('se il plugin non risponde, ascoltare lo stato lo scrive nella console e basta', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  env.plugin.addListener = vi.fn(async () => {
    throw new Error('plugin assente')
  })
  const off = audioPlayer.onState(() => {})
  off()
  await vi.waitFor(() => expect(error).toHaveBeenCalledTimes(1))
  error.mockRestore()
})

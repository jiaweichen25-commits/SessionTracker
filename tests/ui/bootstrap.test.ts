import type { Repo } from '../../src/db/repo'
import { requestPersistence } from '../../src/platform/storage'
import { bootstrap } from '../../src/ui/bootstrap'

test('all\'avvio prepara i dati in ordine, un passo dopo l\'altro', async () => {
  const log: string[] = []
  const step = (name: string) =>
    vi.fn(async () => {
      log.push(`${name}:inizio`)
      await new Promise(resolve => setTimeout(resolve, 1))
      log.push(`${name}:fine`)
    })
  const repo = {
    ensureDefaults: step('ensureDefaults'),
    purgeTrash: step('purgeTrash'),
    applyArchiveAutoClean: step('applyArchiveAutoClean'),
    runRollover: step('runRollover'),
  }
  await bootstrap(repo as unknown as Repo)
  expect(log).toEqual(
    ['ensureDefaults', 'purgeTrash', 'applyArchiveAutoClean', 'runRollover'].flatMap(n => [`${n}:inizio`, `${n}:fine`]),
  )
})

describe('archiviazione persistente', () => {
  afterEach(() => vi.unstubAllGlobals())

  test('la chiede quando manca', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist } })
    expect(await requestPersistence()).toBe(true)
    expect(persist).toHaveBeenCalledOnce()
  })

  test('non la chiede di nuovo quando c\'è già', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', { storage: { persisted: async () => true, persist } })
    expect(await requestPersistence()).toBe(true)
    expect(persist).not.toHaveBeenCalled()
  })

  test('senza supporto, o se la richiesta fallisce, risponde false', async () => {
    vi.stubGlobal('navigator', {})
    expect(await requestPersistence()).toBe(false)
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist: async () => { throw new Error('no') } } })
    expect(await requestPersistence()).toBe(false)
  })
})

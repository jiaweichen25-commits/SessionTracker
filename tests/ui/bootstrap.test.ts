/**
 * Avvio dell'app (Task 8 del piano, "Guscio: livelli, menù, snackbar, avvio").
 * Controlla che bootstrap faccia i suoi quattro passi in ordine, ognuno solo dopo la fine del precedente,
 * e che requestPersistence chieda l'archiviazione persistente solo quando manca (spec §8).
 */

import type { Repo } from '../../src/db/repo'
import { requestPersistence } from '../../src/platform/storage'
import { bootstrap } from '../../src/ui/bootstrap'

test('all\'avvio prepara i dati in ordine, un passo dopo l\'altro', async () => {
  // Registro di quando ogni passo inizia e finisce.
  const log: string[] = []
  // Un passo finto: segna l'inizio, aspetta 1 ms e segna la fine. Se due passi si accavallassero, il registro lo mostrerebbe.
  const step = (name: string) =>
    vi.fn(async () => {
      log.push(`${name}:inizio`)
      await new Promise(resolve => setTimeout(resolve, 1))
      log.push(`${name}:fine`)
    })
  // Repository finto, con i soli quattro metodi che bootstrap usa.
  const repo = {
    ensureDefaults: step('ensureDefaults'),
    // purgeTrash restituisce quanti elementi ha eliminato e i file dei PDF da cancellare
    purgeTrash: vi.fn(async () => {
      log.push('purgeTrash:inizio')
      await new Promise(resolve => setTimeout(resolve, 1))
      log.push('purgeTrash:fine')
      return { count: 0, fileNames: [] }
    }),
    applyArchiveAutoClean: step('applyArchiveAutoClean'),
    runRollover: step('runRollover'),
  }
  await bootstrap(repo as unknown as Repo)
  expect(log).toEqual(
    ['ensureDefaults', 'purgeTrash', 'runRollover', 'applyArchiveAutoClean'].flatMap(n => [`${n}:inizio`, `${n}:fine`]),
  )
})

describe('archiviazione persistente', () => {
  // Dopo ogni test rimette il navigator vero.
  afterEach(() => vi.unstubAllGlobals())

  test('la chiede quando manca', async () => {
    const persist = vi.fn(async () => true)
    // navigator finto: i dati non sono ancora persistenti (persisted) e la richiesta (persist) riesce.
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
    // Prima un navigator senza storage, poi uno in cui persist lancia un errore.
    vi.stubGlobal('navigator', {})
    expect(await requestPersistence()).toBe(false)
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist: async () => { throw new Error('no') } } })
    expect(await requestPersistence()).toBe(false)
  })
})

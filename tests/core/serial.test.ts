/**
 * La coda che fa girare un lavoro alla volta (src/core/serial.ts). La usa il lettore per i disegni:
 * PDF.js rifiuta due render() insieme sullo stesso canvas, e il secondo rovinerebbe il primo.
 */
import { serialQueue } from '../../src/core/serial'

/** Una promessa che si risolve quando lo decide chi la crea. */
function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>(r => {
    resolve = r
  })
  return { promise, resolve }
}

test('il secondo lavoro non parte finché il primo non ha finito', async () => {
  const run = serialQueue()
  const log: string[] = []
  const primo = deferred()
  const a = run(async () => {
    log.push('a:inizio')
    await primo.promise
    log.push('a:fine')
  })
  const b = run(async () => {
    log.push('b:inizio')
  })
  // il secondo è in coda, non è ancora partito
  await Promise.resolve()
  expect(log).toEqual(['a:inizio'])
  primo.resolve()
  await Promise.all([a, b])
  expect(log).toEqual(['a:inizio', 'a:fine', 'b:inizio'])
})

test('un lavoro che fallisce non blocca quelli dopo', async () => {
  const run = serialQueue()
  const log: string[] = []
  await expect(run(async () => {
    throw new Error('disegno interrotto')
  })).rejects.toThrow('disegno interrotto')
  await run(async () => {
    log.push('dopo')
  })
  expect(log).toEqual(['dopo'])
})

test('i lavori restano in ordine anche se ne arrivano molti insieme', async () => {
  const run = serialQueue()
  const log: number[] = []
  await Promise.all(
    [1, 2, 3, 4, 5].map(n =>
      run(async () => {
        await new Promise(resolve => setTimeout(resolve, 6 - n))
        log.push(n)
      }),
    ),
  )
  expect(log).toEqual([1, 2, 3, 4, 5])
})

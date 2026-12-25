/**
 * Le regole comuni di «Riservata» (src/ui/reserved.ts), le stesse per note, PDF, immagini e audio: una richiesta di
 * impronta o PIN alla volta, lo schermo protetto finché almeno una cosa aperta lo vuole, e la regola del minuto.
 * In più closeFrom dei livelli (src/ui/layers.ts), che chiude una schermata con quello che ha sopra.
 */
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import { useLayers } from '../../src/ui/layers'
import { askUnlock, RELOCK_MS, useRelock, useSecureScreen } from '../../src/ui/reserved'

// Impronta e schermo protetto finti; vi.hoisted perché vi.mock sale in cima al file.
const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(), unlock: vi.fn(), setSecureScreen: vi.fn() }))
vi.mock('../../src/platform/deviceLock', () => lock)
// Pausa e ripresa finte: il test chiama da sé le funzioni registrate.
const life = vi.hoisted(() => ({ hidden: [] as Array<() => void>, visible: [] as Array<() => void> }))
vi.mock('../../src/platform/appLifecycle', () => ({
  onAppHidden: (cb: () => void) => {
    life.hidden.push(cb)
    return () => (life.hidden = life.hidden.filter(f => f !== cb))
  },
  onAppVisible: (cb: () => void) => {
    life.visible.push(cb)
    return () => (life.visible = life.visible.filter(f => f !== cb))
  },
}))
/** Esce dall'app per `ms` millisecondi e ci torna. */
function away(ms: number): void {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
  life.hidden.forEach(f => f())
  now.mockReturnValue(1000 + ms)
  life.visible.forEach(f => f())
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  lock.unlock.mockResolvedValue(true)
  lock.setSecureScreen.mockResolvedValue(undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
  useLayers().closeAll()
})

/** Un componente che esegue solo `setup`. */
const run = (setup: () => void) => mount(defineComponent({ setup, template: '<i />' }))

test('una richiesta alla volta: la seconda risponde no senza chiedere', async () => {
  let answer!: (ok: boolean) => void
  lock.unlock.mockReturnValueOnce(new Promise<boolean>(resolve => (answer = resolve)))
  const first = askUnlock('Apri «A»')
  expect(await askUnlock('Apri «B»')).toBe(false)
  expect(lock.unlock.mock.calls).toEqual([['Apri «A»']])
  answer(true)
  expect(await first).toBe(true)
  // chiusa la prima, se ne può fare un'altra
  expect(await askUnlock('Apri «B»')).toBe(true)
  expect(lock.unlock).toHaveBeenLastCalledWith('Apri «B»')
})

test('se la richiesta lancia un errore, la prossima funziona', async () => {
  lock.unlock.mockRejectedValueOnce(new Error('non risponde'))
  await expect(askUnlock('Apri «A»')).rejects.toThrow('non risponde')
  expect(await askUnlock('Apri «A»')).toBe(true)
})

test('schermo protetto con due schermate: si toglie quando si chiude l\'ultima', () => {
  const below = run(() => useSecureScreen(() => true))
  const above = run(() => useSecureScreen(() => true))
  above.unmount()
  expect(lock.setSecureScreen.mock.calls).toEqual([[true]])
  below.unmount()
  expect(lock.setSecureScreen.mock.calls).toEqual([[true], [false]])
})

test('lo schermo protetto segue la condizione; chi non lo ha mai acceso non lo spegne', async () => {
  const on = ref(false)
  const w = run(() => useSecureScreen(() => on.value))
  expect(lock.setSecureScreen).not.toHaveBeenCalled()
  on.value = true
  await nextTick()
  on.value = false
  await nextTick()
  w.unmount()
  expect(lock.setSecureScreen.mock.calls).toEqual([[true], [false]])
})

test('il minuto: 60 secondi esatti no, un millisecondo in più sì', () => {
  expect(RELOCK_MS).toBe(60_000)
  const onExpire = vi.fn()
  run(() => useRelock(() => true, onExpire))
  away(60_000)
  expect(onExpire).not.toHaveBeenCalled()
  away(60_001)
  expect(onExpire).toHaveBeenCalledTimes(1)
})

test('il minuto non scatta se al ritorno non serve più, né dopo lo smontaggio', () => {
  const onExpire = vi.fn()
  const on = ref(true)
  const w = run(() => useRelock(() => on.value, onExpire))
  on.value = false
  away(90_000)
  on.value = true
  w.unmount()
  away(90_000)
  expect(onExpire).not.toHaveBeenCalled()
})

test('il minuto vale anche per ciò che si apre quando l\'app è già nascosta', () => {
  const onExpire = vi.fn()
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
  life.hidden.forEach(f => f())
  run(() => useRelock(() => true, onExpire))
  now.mockReturnValue(62_000)
  life.visible.forEach(f => f())
  expect(onExpire).toHaveBeenCalledTimes(1)
})

test('closeFrom chiude il livello e quelli sopra, non quelli sotto', () => {
  const layers = useLayers()
  layers.open('read')
  layers.open('reader')
  layers.open('player')
  layers.closeFrom('viewer')
  expect(layers.stack.value).toEqual(['read', 'reader', 'player'])
  layers.closeFrom('reader')
  expect(layers.stack.value).toEqual(['read'])
})

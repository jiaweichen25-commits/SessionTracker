/**
 * L'interruttore «Riservata» (src/ui/components/ReservedSwitch.vue), uguale nel pannello delle note e in quello dei file:
 * si accende solo se il telefono ha un blocco schermo, altrimenti dice perché.
 */
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import ReservedSwitch from '../../src/ui/components/ReservedSwitch.vue'

const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(), unlock: vi.fn(), setSecureScreen: vi.fn() }))
vi.mock('../../src/platform/deviceLock', () => lock)

enableAutoUnmount(afterEach)
afterEach(() => vi.clearAllMocks())

const WHY = 'Imposta un blocco schermo per usare i file riservati'
/** L'interruttore dentro un pannello finto; `lockOn`: il telefono ha un blocco schermo. */
function mountSwitch(start: boolean, lockOn: boolean, verify = false) {
  lock.lockAvailable.mockResolvedValue(lockOn)
  const reserved = ref(start)
  const w = mount(defineComponent({
    components: { ReservedSwitch },
    setup: () => ({ reserved, verify, WHY }),
    template: '<div><ReservedSwitch v-model="reserved" :no-lock-text="WHY" :verify="verify" /></div>',
  }))
  return { w, reserved, button: w.get('[role="switch"]') }
}

test('si accende solo con il blocco schermo; senza, dice perché', async () => {
  const con = mountSwitch(false, true)
  await con.button.trigger('click')
  await flushPromises()
  expect(con.reserved.value).toBe(true)
  expect(con.button.attributes('aria-checked')).toBe('true')
  expect(con.w.text()).toBe('Riservata')

  const senza = mountSwitch(false, false)
  await senza.button.trigger('click')
  await flushPromises()
  expect(senza.reserved.value).toBe(false)
  expect(senza.w.text()).toContain(WHY)
})

test('verify: parte acceso, e senza blocco schermo si spegne con il motivo', async () => {
  const con = mountSwitch(true, true, true)
  await flushPromises()
  expect(con.reserved.value).toBe(true)

  const senza = mountSwitch(true, false, true)
  await flushPromises()
  expect(senza.reserved.value).toBe(false)
  expect(senza.w.text()).toContain(WHY)
})

test('spegnere non chiede niente', async () => {
  const { button, reserved } = mountSwitch(true, false)
  await button.trigger('click')
  await flushPromises()
  expect(reserved.value).toBe(false)
  expect(lock.lockAvailable).not.toHaveBeenCalled()
})

import { defineComponent, h, nextTick } from 'vue'
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils'
import { toKey } from '../../src/core/dates'
import { useLayers } from '../../src/ui/layers'
import { RepoKey } from '../../src/ui/repo'
import { useDayClock } from '../../src/ui/useDayClock'
import { mountApp } from './helpers'

const env = vi.hoisted(() => ({ native: false, listeners: new Map<string, () => void>() }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }))
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (event: string, listener: () => void) => {
      env.listeners.set(event, listener)
      return { remove: async () => {} }
    }),
    minimizeApp: vi.fn(async () => {}),
  },
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  env.native = false
  env.listeners.clear()
  vi.useRealTimers()
})

/** A component showing useDayClock's day, on a fake repository whose day follows the (fake) system clock. */
function mountClock() {
  const repo = { today: () => toKey(new Date()), runRollover: vi.fn(async () => 0) }
  const Clock = defineComponent({
    setup() {
      const today = useDayClock()
      return () => h('p', today.value)
    },
  })
  const wrapper = mount(Clock, { global: { provide: { [RepoKey as symbol]: repo } } })
  return { wrapper, repo }
}

const tabLabels = (w: VueWrapper) => w.findAll('[role=tab]').map(t => t.text())

test('tornando all\'app dopo mezzanotte passa al giorno nuovo e riporta le non fatte', async () => {
  let now = new Date(2026, 11, 9, 10)
  const { wrapper } = await mountApp(undefined, () => now)
  await vi.waitFor(() => expect(wrapper.findAll('.row').length).toBeGreaterThan(0))
  now = new Date(2026, 11, 10, 8)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.waitFor(() => expect(tabLabels(wrapper)).toEqual(['Mar 8', 'Mer 9', 'Oggi']))
  await vi.waitFor(() => {
    const rel = wrapper.findAll('.open-list .row').find(r => r.get('.headline').text() === 'Relazione di laboratorio')
    expect(rel?.text()).toContain('Da 2 giorni')
  })
})

test('a mezzanotte, con l\'app aperta, cambia giorno e fa il riporto', async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 9, 23, 59, 59) })
  const { wrapper, repo } = mountClock()
  expect(wrapper.text()).toBe('2026-12-09')
  await vi.advanceTimersByTimeAsync(2500)
  await nextTick()
  expect(wrapper.text()).toBe('2026-12-10')
  expect(repo.runRollover).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(repo.runRollover).toHaveBeenCalledOnce()
})

test('su Android controlla il giorno quando l\'app riprende', async () => {
  env.native = true
  vi.useFakeTimers({ now: new Date(2026, 11, 9, 22), toFake: ['Date'] })
  const { wrapper, repo } = mountClock()
  expect(env.listeners.has('resume')).toBe(true)
  vi.setSystemTime(new Date(2026, 11, 10, 7))
  env.listeners.get('resume')!()
  await vi.waitFor(() => expect(wrapper.text()).toBe('2026-12-10'))
  expect(repo.runRollover).toHaveBeenCalledOnce()
})

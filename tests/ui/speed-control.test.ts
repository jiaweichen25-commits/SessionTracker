/**
 * Il numero della velocità nel lettore (src/ui/components/SpeedControl.vue; spec Audio §7.4): un tocco fa il giro, tenerlo premuto apre
 * la barra e la si trascina senza staccare il dito. `change` arriva a ogni passo, `keep` una volta sola, quando si è scelto.
 */
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import SpeedControl from '../../src/ui/components/SpeedControl.vue'
import { LONG_PRESS_MS } from '../../src/ui/useDaySwipe'

/** Il numero alla velocità data; come nel lettore, ogni `change` torna nella prop. */
function control(speed = 1) {
  const wrapper = mount(SpeedControl, { attachTo: document.body, props: { speed, onChange: (v: number) => wrapper.setProps({ speed: v }) } })
  const number = wrapper.get('button')
  const range = wrapper.get<HTMLInputElement>('input[type=range]')
  // la barra è lunga 300 px: 2 px per ogni centesimo di velocità
  Object.defineProperty(range.element, 'clientWidth', { value: 300 })
  return { wrapper, number, range, emitted: (name: 'change' | 'keep') => (wrapper.emitted(name) ?? []).map(e => e[0]) }
}
const isOpen = (c: ReturnType<typeof control>) => c.number.attributes('aria-expanded') === 'true'

/** Il dito giù e fermo finché la barra si apre. */
async function hold(c: ReturnType<typeof control>) {
  await c.number.trigger('pointerdown', { button: 0, pointerId: 1, clientX: 100 })
  vi.advanceTimersByTime(LONG_PRESS_MS + 10)
  await nextTick()
}
async function release(c: ReturnType<typeof control>) {
  await c.number.trigger('pointerup', { pointerId: 1 })
  await c.number.trigger('click')
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

test('un tocco passa alla velocità dopo, e fa tutto il giro', async () => {
  const c = control(1)
  expect(c.number.text()).toBe('1×')
  expect(c.number.attributes('aria-label')).toBe('Velocità 1×')
  for (let i = 0; i < 4; i++) {
    await c.number.trigger('pointerdown', { button: 0, pointerId: 1, clientX: 100 })
    await release(c)
  }
  expect(c.emitted('change')).toEqual([1.5, 2, 0.5, 1])
  expect(c.emitted('keep')).toEqual([1.5, 2, 0.5, 1])
  expect(isOpen(c)).toBe(false)
})

test('tenendo premuto si apre, e il tocco che segue non cambia velocità', async () => {
  const c = control(1)
  await hold(c)
  expect(isOpen(c)).toBe(true)
  await release(c)
  expect(isOpen(c)).toBe(true)
  expect(c.emitted('change')).toEqual([])
  expect(c.emitted('keep')).toEqual([])
  // il tocco dopo, invece, vale
  await c.number.trigger('pointerdown', { button: 0, pointerId: 1, clientX: 100 })
  await release(c)
  expect(c.emitted('keep')).toEqual([1.5])
})

test('trascinando senza staccare il dito cambia a passi di 0,05, e si tiene solo al rilascio', async () => {
  const c = control(1)
  await hold(c)
  // 300 px sono tutta la corsa, da 0,5 a 2: 10 px valgono 0,05
  for (const x of [104, 110, 112, 150]) await c.number.trigger('pointermove', { pointerId: 1, clientX: x })
  expect(c.emitted('change')).toEqual([1.05, 1.25])
  expect(c.number.text()).toBe('1,25×')
  expect(c.emitted('keep')).toEqual([])
  // oltre il fondo si ferma a 2
  await c.number.trigger('pointermove', { pointerId: 1, clientX: 900 })
  await release(c)
  expect(c.emitted('change').at(-1)).toBe(2)
  expect(c.emitted('keep')).toEqual([2])
})

test('il dito che si sposta prima che si apra non sta tenendo premuto', async () => {
  const c = control(1)
  await c.number.trigger('pointerdown', { button: 0, pointerId: 1, clientX: 100 })
  await c.number.trigger('pointermove', { pointerId: 1, clientX: 130 })
  vi.advanceTimersByTime(LONG_PRESS_MS + 10)
  await nextTick()
  expect(isOpen(c)).toBe(false)
})

test('aperta, la barra si trascina; un tocco altrove la chiude', async () => {
  const c = control(1)
  await hold(c)
  await release(c)
  c.range.element.value = '0.75'
  await c.range.trigger('input')
  c.range.element.value = '0.8'
  await c.range.trigger('input')
  expect(c.emitted('change')).toEqual([0.75, 0.8])
  expect(c.emitted('keep')).toEqual([])
  await c.range.trigger('change')
  expect(c.emitted('keep')).toEqual([0.8])
  expect(c.range.attributes('aria-valuetext')).toBe('0,8×')
  // un tocco sulla barra non la chiude, uno fuori sì
  c.range.element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await nextTick()
  expect(isOpen(c)).toBe(true)
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await nextTick()
  expect(isOpen(c)).toBe(false)
})

test('da tastiera si apre con il menù contestuale, e il fuoco va sulla barra', async () => {
  const c = control(1)
  const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
  c.number.element.dispatchEvent(menu)
  await nextTick()
  expect(menu.defaultPrevented).toBe(true)
  expect(isOpen(c)).toBe(true)
  expect(document.activeElement).toBe(c.range.element)
  // Invio sul numero vale ancora come un tocco
  await c.number.trigger('click')
  expect(c.emitted('keep')).toEqual([1.5])
})

test('l\'eco in ritardo del lettore non cambia la velocità scelta con il dito', async () => {
  // sul telefono il lettore risponde un attimo dopo: qui la prop la cambia solo il test
  const wrapper = mount(SpeedControl, { attachTo: document.body, props: { speed: 1 } })
  const number = wrapper.get('button')
  const range = wrapper.get<HTMLInputElement>('input[type=range]')
  Object.defineProperty(range.element, 'clientWidth', { value: 300 })
  await number.trigger('pointerdown', { button: 0, pointerId: 1, clientX: 100 })
  vi.advanceTimersByTime(LONG_PRESS_MS + 10)
  await number.trigger('pointermove', { pointerId: 1, clientX: 290 })
  await number.trigger('pointermove', { pointerId: 1, clientX: 300 })
  await wrapper.setProps({ speed: 1.95 })
  expect(number.text()).toBe('2×')
  await number.trigger('pointerup', { pointerId: 1 })
  await number.trigger('click')
  expect(wrapper.emitted('keep')).toEqual([[2]])

  // lo stesso trascinando la barra aperta
  range.element.value = '0.8'
  await range.trigger('input')
  await wrapper.setProps({ speed: 0.85 })
  expect(range.element.value).toBe('0.8')
  await range.trigger('change')
  expect(wrapper.emitted('keep')).toEqual([[2], [0.8]])
  // lasciata, segue di nuovo il lettore
  await wrapper.setProps({ speed: 1.5 })
  expect(number.text()).toBe('1,5×')
})

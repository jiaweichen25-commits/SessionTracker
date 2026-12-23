/**
 * Lo schermo intero comune ai PDF e alle immagini (src/ui/components/FullscreenPager.vue, spec Immagini §7.6), montato da solo:
 * il gesto che parte anche sopra i comandi, i tocchi sui comandi che non ingrandiscono, la cornice minima, il nome,
 * e l'uscita che non scatta mai al primo tocco con i comandi spariti. Come lo usa il lettore si prova in reader-fullscreen.test.ts.
 */
import { enableAutoUnmount, mount } from '@vue/test-utils'
import FullscreenPager from '../../src/ui/components/FullscreenPager.vue'

enableAutoUnmount(afterEach)
afterEach(() => vi.useRealTimers())

const rect = (width: number, height: number) => ({ left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect

/** Il pager alla pagina 4 di 32, largo 400 e alto 800, già misurato. */
async function pager(props: Partial<InstanceType<typeof FullscreenPager>['$props']> = {}) {
  const wrapper = mount(FullscreenPager, {
    attachTo: document.body,
    props: { page: 4, count: 32, ratio: 1.414, exitLabel: 'Esci', ...props },
    slots: { default: '<i class="dentro"></i>' },
  })
  const full = wrapper.get('.full').element as HTMLElement
  full.getBoundingClientRect = () => rect(400, 800)
  full.setPointerCapture = vi.fn()
  wrapper.vm.measure()
  await wrapper.vm.$nextTick()
  return wrapper
}

const fire = (el: Element, type: string, x: number, id = 1) =>
  el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 300, pointerId: id, isPrimary: id === 1, button: 0, bubbles: true }))
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }))

test('il gesto cominciato sopra i comandi gira pagina', async () => {
  const w = await pager()
  const comandi = w.get('.pgCount').element
  fire(comandi, 'pointerdown', 300)
  fire(comandi, 'pointermove', 100)
  fire(comandi, 'pointerup', 100)
  expect(w.emitted('turn')).toEqual([[5]])
})

test('due tocchi sui comandi non ingrandiscono', async () => {
  const w = await pager()
  for (const dove of ['.pgCount', '.fullBtn']) {
    click(w.get(dove).element)
    click(w.get(dove).element)
    await w.vm.$nextTick()
    expect(w.get('.full').classes()).not.toContain('zoomed')
  }
  // sulla pagina invece sì
  click(w.get('.dentro').element)
  click(w.get('.dentro').element)
  await w.vm.$nextTick()
  expect(w.get('.full').classes()).toContain('zoomed')
})

test('«Riduci» toccato non conta come primo tocco sulla pagina', async () => {
  const w = await pager()
  click(w.get('.dentro').element)
  click(w.get('.dentro').element)
  await w.vm.$nextTick()
  click(w.get('.zoomTag').element)
  await w.vm.$nextTick()
  click(w.get('.dentro').element)
  await w.vm.$nextTick()
  expect(w.get('.full').classes()).not.toContain('zoomed')
})

test('con una pagina bassa la cornice non scende sotto minFrame', async () => {
  const con = await pager({ ratio: 0.1, minFrame: 128 })
  expect(con.get('.pageFrame').attributes('style')).toContain('height: 128px')
  // la pagina resta della sua forma
  expect(con.get('.page').attributes('style')).toContain('height: 40px')
  const senza = await pager({ ratio: 0.1 })
  expect(senza.get('.pageFrame').attributes('style')).toContain('height: 40px')
})

test('il nome compare solo se c\'è, e sparisce con i comandi', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const senza = await pager()
  expect(senza.find('.fullName').exists()).toBe(false)
  const w = await pager({ name: 'Schema di rete' })
  expect(w.get('.fullName').text()).toBe('Schema di rete')
  expect(w.get('.fullName').classes()).not.toContain('idle')
  vi.advanceTimersByTime(2500)
  await w.vm.$nextTick()
  expect(w.get('.fullName').classes()).toContain('idle')
  expect(w.get('.fullBar').classes()).toContain('idle')
})

test('fromTop riporta in cima cambiando pagina, senza resta dov\'è', async () => {
  for (const [fromTop, atteso] of [[true, 0], [false, 50]] as const) {
    const w = await pager({ fromTop })
    const scroll = w.get('.fullScroll').element
    scroll.scrollTop = 50
    await w.setProps({ page: 5 })
    expect(scroll.scrollTop).toBe(atteso)
  }
})

test('chiede di ridisegnare dopo la misura, cambiando pagina, girando il telefono e dopo l\'ingrandimento', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const w = await pager()
  expect(w.emitted('redraw')).toEqual([[400]])
  await w.setProps({ page: 5 })
  expect(w.emitted('redraw')).toHaveLength(2)
  window.dispatchEvent(new Event('resize'))
  expect(w.emitted('redraw')).toHaveLength(3)
  click(w.get('.dentro').element)
  click(w.get('.dentro').element)
  await w.vm.$nextTick()
  // non a ogni passo dell'ingrandimento, ma quando è finito
  expect(w.emitted('redraw')).toHaveLength(3)
  vi.advanceTimersByTime(180)
  expect(w.emitted('redraw')!.at(-1)).toEqual([400 * 1.9])
})

test('con i comandi spariti il primo tocco sul pulsantino li riaccende e basta', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const w = await pager()
  vi.advanceTimersByTime(2500)
  await w.vm.$nextTick()
  // il dito tocca la pagina, perché il pulsantino è sparito; ma riaccesi i comandi il browser dà il clic proprio a lui
  fire(w.get('.dentro').element, 'pointerdown', 370)
  await w.vm.$nextTick()
  expect(w.get('.fullBar').classes()).not.toContain('idle')
  fire(w.get('.dentro').element, 'pointerup', 370)
  click(w.get('.fullBtn').element)
  expect(w.emitted('exit')).toBeUndefined()
  // il secondo tocco esce
  fire(w.get('.fullBtn').element, 'pointerdown', 370)
  fire(w.get('.fullBtn').element, 'pointerup', 370)
  click(w.get('.fullBtn').element)
  expect(w.emitted('exit')).toHaveLength(1)
})

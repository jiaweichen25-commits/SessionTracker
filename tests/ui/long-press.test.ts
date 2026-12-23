/**
 * La pressione lunga sulle righe (src/ui/useLongPress.ts). Il punto delicato, trovato provando il mockup:
 * NON si annulla su `pointercancel`, che il browser manda appena sospetta un trascinamento; si annulla solo
 * se il dito si sposta davvero o se la lista scorre. E il menù contestuale del browser va fermato.
 */
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { useLongPress } from '../../src/ui/useLongPress'
import { LONG_PRESS_MS } from '../../src/ui/useDaySwipe'

afterEach(() => {
  vi.useRealTimers()
})

/** Una riga con la pressione lunga attaccata, dentro un contenitore che può scorrere. */
function mountRow() {
  const onLongPress = vi.fn()
  const tocchi: string[] = []
  const Host = defineComponent({
    setup() {
      const scroller = ref<HTMLElement | null>(null)
      const press = useLongPress({ onLongPress, scroller: () => scroller.value })
      return () =>
        h('div', { ref: scroller, class: 'content' }, [
          h(
            'button',
            {
              class: 'row-main',
              onPointerdown: (e: PointerEvent) => press.onPointerdown(e, 'd1'),
              onPointermove: press.onPointermove,
              onPointerup: press.onPointerup,
              onPointercancel: press.onPointercancel,
              onContextmenu: (e: Event) => press.onContextmenu(e, 'd1'),
              onClick: () => {
                if (!press.swallowClick()) tocchi.push('d1')
              },
            },
            'Reti',
          ),
        ])
    },
  })
  const wrapper = mount(Host, { attachTo: document.body })
  return { wrapper, onLongPress, tocchi, row: wrapper.get('.row-main'), scroller: wrapper.get('.content') }
}

/** Preme e tiene premuto oltre il tempo della pressione lunga, con l'orologio finto. */
async function hold(row: ReturnType<typeof mountRow>['row'], prima?: () => Promise<void> | void) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    await row.trigger('pointerdown', { clientX: 10, clientY: 10, pointerId: 1 })
    await prima?.()
    vi.advanceTimersByTime(LONG_PRESS_MS + 50)
  } finally {
    vi.useRealTimers()
  }
}

test('tenendo premuto si apre il pannello', async () => {
  const { row, onLongPress } = mountRow()
  await hold(row)
  expect(onLongPress).toHaveBeenCalledWith('d1')
})

test('la pressione lunga non si annulla su pointercancel', async () => {
  const { row, onLongPress } = mountRow()
  // il browser manda pointercancel appena sospetta un trascinamento: nel mockup così falliva quasi sempre
  await hold(row, () => row.trigger('pointercancel', { pointerId: 1 }))
  expect(onLongPress).toHaveBeenCalledWith('d1')
})

/** Un evento touch sulla riga: dopo pointercancel il browser manda solo questi. */
function tocco(el: Element, tipo: string, y?: number) {
  const e = new Event(tipo, { bubbles: true })
  Object.defineProperty(e, 'touches', { value: y === undefined ? [] : [{ clientX: 10, clientY: y }] })
  el.dispatchEvent(e)
}

test('dopo pointercancel, trascinando il dito la annulla lo stesso', async () => {
  // sul telefono i pointermove finiscono al pointercancel: trascinando una riga di un elenco corto il pannello si apriva
  const { row, onLongPress } = mountRow()
  await hold(row, async () => {
    await row.trigger('pointercancel', { pointerId: 1 })
    tocco(row.element, 'touchmove', 30)
  })
  expect(onLongPress).not.toHaveBeenCalled()
})

test('dopo pointercancel, staccando il dito prima del tempo non si apre niente', async () => {
  const { row, onLongPress } = mountRow()
  await hold(row, async () => {
    await row.trigger('pointercancel', { pointerId: 1 })
    tocco(row.element, 'touchend')
  })
  expect(onLongPress).not.toHaveBeenCalled()
})

test('dopo pointercancel, il tremolio del dito non la annulla', async () => {
  const { row, onLongPress } = mountRow()
  await hold(row, async () => {
    await row.trigger('pointercancel', { pointerId: 1 })
    tocco(row.element, 'touchmove', 15)
  })
  expect(onLongPress).toHaveBeenCalledWith('d1')
})

test('uno spostamento di più di 10px la annulla', async () => {
  const { row, onLongPress } = mountRow()
  await hold(row, () => row.trigger('pointermove', { clientX: 40, clientY: 10, pointerId: 1 }))
  expect(onLongPress).not.toHaveBeenCalled()
})

test('uno spostamento piccolo, come il tremolio del dito, non la annulla', async () => {
  const { row, onLongPress } = mountRow()
  await hold(row, () => row.trigger('pointermove', { clientX: 14, clientY: 12, pointerId: 1 }))
  expect(onLongPress).toHaveBeenCalledWith('d1')
})

test('se la lista scorre, la annulla', async () => {
  const { row, scroller, onLongPress } = mountRow()
  await hold(row, () => {
    scroller.element.dispatchEvent(new Event('scroll'))
  })
  expect(onLongPress).not.toHaveBeenCalled()
})

test('dopo una pressione lunga il clic che segue non vale come tocco', async () => {
  const { row, tocchi, onLongPress } = mountRow()
  await hold(row)
  await row.trigger('pointerup', { pointerId: 1 })
  await row.trigger('click')
  expect(onLongPress).toHaveBeenCalledOnce()
  expect(tocchi).toEqual([])
  // il clic dopo vale di nuovo
  await row.trigger('click')
  expect(tocchi).toEqual(['d1'])
})

test('un tocco breve non apre il pannello e vale come tocco', async () => {
  const { row, tocchi, onLongPress } = mountRow()
  await row.trigger('pointerdown', { clientX: 10, clientY: 10, pointerId: 1 })
  await row.trigger('pointerup', { pointerId: 1 })
  await row.trigger('click')
  expect(onLongPress).not.toHaveBeenCalled()
  expect(tocchi).toEqual(['d1'])
})

test('impedisce il menù contestuale del browser, e apre il pannello', async () => {
  const { row, onLongPress } = mountRow()
  const evento = new Event('contextmenu', { bubbles: true, cancelable: true })
  row.element.dispatchEvent(evento)
  expect(evento.defaultPrevented).toBe(true)
  expect(onLongPress).toHaveBeenCalledWith('d1')
})

test('la pressione lunga di Android non apre il pannello due volte', async () => {
  const { row, onLongPress } = mountRow()
  await hold(row)
  // Android manda anche contextmenu subito dopo
  row.element.dispatchEvent(new Event('contextmenu', { bubbles: true, cancelable: true }))
  expect(onLongPress).toHaveBeenCalledOnce()
})

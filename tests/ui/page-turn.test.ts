/**
 * Il gesto per girare pagina a schermo intero (src/ui/usePageTurn.ts): il puntatore si cattura,
 * un trascinamento che finisce fuori dalla pagina vale lo stesso, la fascia del bordo è di Android,
 * con la pagina ingrandita non si gira e un secondo dito annulla il gesto (lo zoom ha la precedenza).
 */
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { usePageTurn } from '../../src/ui/usePageTurn'

// la larghezza finta dell'elemento: la soglia è un quinto, cioè 80px
const W = 400

/** Monta un elemento con il gesto attaccato, con larghezza e misure finte (happy-dom non ne ha). */
function mountTurn(over: Partial<{ page: number; pageCount: number; enabled: boolean }> = {}) {
  const onTurn = vi.fn()
  const state = { page: over.page ?? 4, pageCount: over.pageCount ?? 32, enabled: over.enabled ?? true }
  let api!: ReturnType<typeof usePageTurn>
  const Host = defineComponent({
    setup() {
      const el = ref<HTMLElement | null>(null)
      api = usePageTurn(el, { pageCount: () => state.pageCount, page: () => state.page, enabled: () => state.enabled, onTurn })
      return () => h('div', { ref: el, class: 'wrap' })
    },
  })
  const wrapper = mount(Host, { attachTo: document.body })
  const el = wrapper.get('.wrap').element as HTMLElement
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: 600, right: W, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  el.setPointerCapture = vi.fn()
  el.releasePointerCapture = vi.fn()
  return { wrapper, el, onTurn, state, api }
}

/** Manda un evento pointer all'elemento, come farebbe il dito. */
const fire = (el: HTMLElement, type: string, x: number, over: Record<string, unknown> = {}) =>
  el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 300, pointerId: 1, isPrimary: true, button: 0, bubbles: true, ...over }))

/** Come fire, ma anche con lo spostamento in verticale: serve a distinguere un gesto di lato da uno in su e in giù. */
const fireXY = (el: HTMLElement, type: string, x: number, y: number) =>
  el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, bubbles: true }))

test('un trascinamento oltre la soglia gira pagina', () => {
  const { el, onTurn } = mountTurn()
  fire(el, 'pointerdown', 300)
  fire(el, 'pointermove', 100)
  fire(el, 'pointerup', 100)
  expect(onTurn).toHaveBeenCalledWith(5)
})

test("un trascinamento che finisce fuori dall'elemento cambia pagina lo stesso", () => {
  const { el, onTurn } = mountTurn()
  // il dito esce dalla pagina: grazie a setPointerCapture gli eventi arrivano ancora qui
  fire(el, 'pointerdown', 300)
  fire(el, 'pointermove', -80)
  fire(el, 'pointerup', -120)
  expect(onTurn).toHaveBeenCalledWith(5)
})

test('cattura il puntatore appena si capisce che il gesto è di lato', () => {
  // non al primo tocco: finché non si sa che gesto è, il dito deve poter scorrere la pagina in verticale
  const { el } = mountTurn()
  fire(el, 'pointerdown', 300)
  expect(el.setPointerCapture).not.toHaveBeenCalled()
  fire(el, 'pointermove', 280)
  expect(el.setPointerCapture).toHaveBeenCalledWith(1)
})

test('un gesto in su e in giù non gira pagina: scorre dentro la pagina', () => {
  // a tutta larghezza una pagina alta esce dallo schermo, e lo stesso dito deve poterla scorrere
  const { el, onTurn, api } = mountTurn()
  fireXY(el, 'pointerdown', 300, 300)
  fireXY(el, 'pointermove', 292, 240)
  fireXY(el, 'pointermove', 288, 100)
  fireXY(el, 'pointerup', 100, 100)
  expect(onTurn).not.toHaveBeenCalled()
  expect(api.dx.value).toBe(0)
  // non cattura il puntatore: lo scorrimento resta al browser
  expect(el.setPointerCapture).not.toHaveBeenCalled()
})

test('un gesto in diagonale ma più di lato che in verticale gira pagina', () => {
  const { el, onTurn } = mountTurn()
  fireXY(el, 'pointerdown', 300, 300)
  fireXY(el, 'pointermove', 260, 320)
  fireXY(el, 'pointermove', 100, 360)
  fireXY(el, 'pointerup', 100, 360)
  expect(onTurn).toHaveBeenCalledWith(5)
})

test('deciso che il gesto scorre, non diventa più un giro di pagina', () => {
  // il dito parte in verticale e poi piega di lato: resta uno scorrimento, o la pagina salterebbe sotto le dita
  const { el, onTurn } = mountTurn()
  fireXY(el, 'pointerdown', 300, 300)
  fireXY(el, 'pointermove', 300, 200)
  fireXY(el, 'pointermove', 50, 200)
  fireXY(el, 'pointerup', 50, 200)
  expect(onTurn).not.toHaveBeenCalled()
})

test('un gesto che parte nella fascia del bordo viene ignorato', () => {
  const { el, onTurn } = mountTurn()
  fire(el, 'pointerdown', 10)
  fire(el, 'pointermove', 300)
  fire(el, 'pointerup', 300)
  expect(onTurn).not.toHaveBeenCalled()
  expect(el.setPointerCapture).not.toHaveBeenCalled()
})

test('con enabled() falso (pagina ingrandita) non gira pagina', () => {
  const { el, onTurn } = mountTurn({ enabled: false })
  fire(el, 'pointerdown', 300)
  fire(el, 'pointermove', 100)
  fire(el, 'pointerup', 100)
  expect(onTurn).not.toHaveBeenCalled()
})

test('un secondo dito annulla il trascinamento', () => {
  const { el, onTurn } = mountTurn()
  fire(el, 'pointerdown', 300)
  fire(el, 'pointermove', 100)
  fire(el, 'pointerdown', 150, { pointerId: 2, isPrimary: false })
  fire(el, 'pointerup', 100)
  expect(onTurn).not.toHaveBeenCalled()
})

test('pointercancel annulla il gesto senza girare pagina', () => {
  const { el, onTurn } = mountTurn()
  fire(el, 'pointerdown', 300)
  fire(el, 'pointermove', 100)
  fire(el, 'pointercancel', 100)
  expect(onTurn).not.toHaveBeenCalled()
})

test('dx segue il dito e torna a zero quando si stacca; side dice da che bordo esce la freccia', () => {
  const { el, api } = mountTurn()
  expect(api.side.value).toBeNull()
  fire(el, 'pointerdown', 300)
  // partito nella metà destra
  expect(api.side.value).toBe('r')
  fire(el, 'pointermove', 220)
  expect(api.dx.value).toBe(-80)
  fire(el, 'pointerup', 220)
  expect(api.dx.value).toBe(0)
  expect(api.side.value).toBeNull()
  // partendo nella metà sinistra la freccia esce da sinistra
  fire(el, 'pointerdown', 100)
  expect(api.side.value).toBe('l')
})

test("il gesto funziona anche su un elemento che compare dopo (lo schermo intero)", async () => {
  const onTurn = vi.fn()
  const acceso = ref(false)
  let el: HTMLElement | null = null
  const Host = defineComponent({
    setup() {
      const target = ref<HTMLElement | null>(null)
      usePageTurn(target, { pageCount: () => 32, page: () => 4, enabled: () => true, onTurn })
      return () => (acceso.value ? h('div', { ref: target, class: 'wrap' }) : h('div'))
    },
  })
  const wrapper = mount(Host, { attachTo: document.body })
  acceso.value = true
  await nextTick()
  el = wrapper.get('.wrap').element as HTMLElement
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: 600, right: W, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  el.setPointerCapture = vi.fn()
  fire(el, 'pointerdown', 300)
  fire(el, 'pointermove', 100)
  fire(el, 'pointerup', 100)
  expect(onTurn).toHaveBeenCalledWith(5)
})

test('la pagina segue il dito per intero, anche mentre si sposta sotto di lui', () => {
  // Il lettore trasla la pagina mentre la si trascina, quindi la sua posizione sullo schermo cambia
  // a ogni movimento: misurare lo spostamento da lì lo dimezzerebbe, e sul telefono la pagina
  // seguiva il dito a metà velocità, con la soglia che di fatto raddoppiava.
  const { el, api, onTurn } = mountTurn()
  const vero = el.getBoundingClientRect.bind(el)
  el.getBoundingClientRect = () => ({ ...vero(), left: api.dx.value, right: W + api.dx.value }) as DOMRect
  fire(el, 'pointerdown', 300)
  fire(el, 'pointermove', 250)
  fire(el, 'pointermove', 200)
  fire(el, 'pointermove', 100)
  expect(api.dx.value).toBe(-200)
  fire(el, 'pointerup', 100)
  expect(onTurn).toHaveBeenCalledWith(5)
})

test('conta fino a dove il dito si è alzato, non fino all\'ultimo movimento', () => {
  // staccando il dito in fretta l'ultimo pointermove resta indietro: comanda il punto del rilascio
  const { el, onTurn } = mountTurn()
  fire(el, 'pointerdown', 300)
  fire(el, 'pointermove', 280)
  fire(el, 'pointerup', 100)
  expect(onTurn).toHaveBeenCalledWith(5)
})

test('alla prima pagina il gesto si muove ma non cambia pagina', () => {
  const { el, onTurn, api } = mountTurn({ page: 1 })
  fire(el, 'pointerdown', 100)
  fire(el, 'pointermove', 300)
  expect(api.dx.value).toBe(200)
  fire(el, 'pointerup', 300)
  expect(onTurn).not.toHaveBeenCalled()
})

/** Uno scorrimento verso sinistra lungo `px`, che dura `ms`. */
function scorri(el: HTMLElement, px: number, ms: number) {
  const ev = (tipo: string, x: number, t: number) => {
    const e = new PointerEvent(tipo, { clientX: x, clientY: 300, pointerId: 1, isPrimary: true, button: 0, bubbles: true })
    Object.defineProperty(e, 'timeStamp', { value: 1000 + t })
    el.dispatchEvent(e)
  }
  ev('pointerdown', 300, 0)
  ev('pointermove', 300 - px / 2, ms / 2)
  ev('pointerup', 300 - px, ms)
}

test('un colpetto breve e veloce gira pagina, lo stesso gesto fatto piano no', () => {
  const veloce = mountTurn()
  scorri(veloce.el, 50, 100)
  expect(veloce.onTurn).toHaveBeenCalledWith(5)
  const lento = mountTurn()
  scorri(lento.el, 50, 800)
  expect(lento.onTurn).not.toHaveBeenCalled()
})

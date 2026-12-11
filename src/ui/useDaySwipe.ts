/**
 * Lo scorrimento orizzontale del dito sulla giornata, per passare al giorno prima o a quello dopo.
 * Lo usa DayScreen. LONG_PRESS_MS serve anche a TaskList: una pressione lunga solleva la riga per riordinarla.
 */

import { onMounted, onScopeDispose, readonly, type Ref, shallowRef } from 'vue'

/** Quanti pixel deve percorrere il dito per cambiare giorno. */
const SWIPE_PX = 56
/** Dopo quanti pixel di movimento si decide che gesto è. */
const DECIDE_PX = 8
/** Una pressione tenuta così a lungo appartiene al riordino (il ritardo di trascinamento della lista), non allo scorrimento. */
export const LONG_PRESS_MS = 450

/**
 * Gli scorrimenti orizzontali su `el` cambiano giorno: `dir` 1 è il giorno dopo (il dito va a sinistra), -1 quello prima.
 * Un gesto conta come orizzontale quando |dx| > 1,2·|dy|, e cambia giorno oltre i 56 px. `offset` segue il dito
 * durante lo scorrimento, così la pagina può muoversi con lui; il clic che chiude uno scorrimento viene ignorato.
 */
export function useDaySwipe(el: Readonly<Ref<HTMLElement | null | undefined>>, onSwipe: (dir: 1 | -1) => void) {
  const offset = shallowRef(0)
  /** Il gesto in corso: dito, punto e istante di partenza; `mode` resta null finché il gesto non è deciso. */
  let gesture: { id: number; x: number; y: number; t: number; mode: 'swipe' | 'other' | null } | null = null
  let swallowClick = false

  function down(e: PointerEvent): void {
    if (e.button !== 0) return
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, mode: null }
  }

  function move(e: PointerEvent): void {
    if (!gesture || e.pointerId !== gesture.id) return
    const dx = e.clientX - gesture.x
    const dy = e.clientY - gesture.y
    // Si decide una volta sola. Un gesto verticale scorre la lista; uno che parte dopo la pressione lunga è un riordino.
    if (!gesture.mode && (Math.abs(dx) > DECIDE_PX || Math.abs(dy) > DECIDE_PX)) {
      const horizontal = Math.abs(dx) > 1.2 * Math.abs(dy)
      gesture.mode = horizontal && e.timeStamp - gesture.t < LONG_PRESS_MS ? 'swipe' : 'other'
      if (gesture.mode === 'swipe') {
        try {
          el.value?.setPointerCapture(gesture.id)
        } catch {
          /* la cattura del puntatore è solo un di più */
        }
      }
    }
    if (gesture.mode === 'swipe') offset.value = dx
  }

  // pointerup chiude il gesto; pointercancel lo annulla, e allora il giorno non cambia.
  function end(e: PointerEvent): void {
    if (!gesture || e.pointerId !== gesture.id) return
    const dx = e.clientX - gesture.x
    if (gesture.mode === 'swipe') {
      // Il clic che il browser manda subito dopo va ignorato, sennò aprirebbe la riga sotto il dito.
      swallowClick = true
      setTimeout(() => {
        swallowClick = false
      })
      if (e.type === 'pointerup' && Math.abs(dx) > SWIPE_PX) onSwipe(dx < 0 ? 1 : -1)
    }
    offset.value = 0
    gesture = null
  }

  function click(e: MouseEvent): void {
    if (!swallowClick) return
    e.stopPropagation()
    e.preventDefault()
  }

  // Ricorda l'elemento a cui si sono attaccati gli ascoltatori: allo smontaggio el.value potrebbe essere già vuoto.
  let node: HTMLElement | null | undefined
  onMounted(() => {
    node = el.value
    if (!node) return
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', end)
    node.addEventListener('pointercancel', end)
    // In fase di cattura (true): il clic si ferma qui, prima di arrivare alle righe.
    node.addEventListener('click', click, true)
  })
  onScopeDispose(() => {
    if (!node) return
    node.removeEventListener('pointerdown', down)
    node.removeEventListener('pointermove', move)
    node.removeEventListener('pointerup', end)
    node.removeEventListener('pointercancel', end)
    node.removeEventListener('click', click, true)
  })

  return { offset: readonly(offset) }
}

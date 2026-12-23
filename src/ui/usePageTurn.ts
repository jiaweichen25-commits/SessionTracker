/**
 * Il gesto che gira pagina a schermo intero: il dito parte dentro la pagina (mai dal bordo, che è di Android),
 * trascina, e oltre un quinto della larghezza, o con un colpetto veloce, la pagina cambia. Lo usa PdfReaderScreen; i conti stanno in core/pageTurn.ts.
 *
 * A tutta larghezza una pagina alta esce dallo schermo, quindi lo stesso dito deve poter fare due mestieri:
 * girare pagina di lato e scorrere la pagina in su e in giù. Si decide dalla **direzione** del dito, con lo stesso
 * criterio della Giornata (ui/useDaySwipe.ts): deciso «scorrimento», il gesto resta tale e il puntatore non si cattura,
 * così lo scorrimento verticale resta al browser.
 */
import { onMounted, onScopeDispose, readonly, type Ref, shallowRef, watch } from 'vue'
import { inEdgeBand, pageAfterDrag } from '../core/pageTurn'

/** Dopo quanti pixel di movimento si decide che gesto è. */
const DECIDE_PX = 8
/** Quanto un gesto deve essere più di lato che in verticale per girare pagina (come in useDaySwipe.ts). */
const HORIZONTAL_RATIO = 1.2

/** Da quale bordo esce la freccia che segue il dito: 'l' sinistro, 'r' destro. */
export type TurnSide = 'l' | 'r'

/** Quello che il lettore deve dire al gesto: quante pagine ci sono, su quale si è, se il gesto è acceso, e cosa fare quando la pagina cambia. */
export interface PageTurnOptions {
  pageCount: () => number
  page: () => number
  /** Falso quando il gesto non deve girare pagina: per esempio con la pagina ingrandita, dove un dito la sposta. */
  enabled: () => boolean
  onTurn: (page: number) => void
}

/**
 * Attacca il gesto a `el`. Restituisce `dx`, quanto il dito si è spostato (per muovere la pagina con lui),
 * e `side`, il bordo da cui far uscire la freccia; entrambi tornano a zero e a null quando il dito si stacca.
 * Il puntatore si cattura appena il gesto comincia: senza, un dito che esce dalla pagina non fa arrivare il rilascio
 * e il gesto resta a metà. Un secondo dito annulla tutto: lo zoom ha la precedenza (spec §7.6).
 */
export function usePageTurn(el: Readonly<Ref<HTMLElement | null | undefined>>, opts: PageTurnOptions) {
  const dx = shallowRef(0)
  const side = shallowRef<TurnSide | null>(null)
  /**
   * Il gesto in corso: il dito, da dove è partito **sullo schermo** e la larghezza della pagina di allora.
   * Il punto di partenza si tiene in coordinate dello schermo, non dentro l'elemento: la pagina viene traslata
   * mentre la si trascina, quindi la sua posizione cambia a ogni movimento e misurare da lì dimezzerebbe
   * lo spostamento (sul telefono la pagina seguiva il dito a metà velocità).
   */
  let gesture: { id: number; startX: number; startY: number; startedAt: number; width: number; mode: 'turn' | 'scroll' | null } | null = null

  /** Chiude il gesto senza girare pagina e rimette tutto a posto. */
  function reset(): void {
    gesture = null
    dx.value = 0
    side.value = null
  }

  function down(e: PointerEvent): void {
    // Un secondo dito mentre si trascina: il gesto si annulla, perché sta cominciando uno zoom.
    if (gesture) {
      reset()
      return
    }
    if (e.button !== 0 || !opts.enabled()) return
    const rect = el.value?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    const x = e.clientX - rect.left
    // La fascia del bordo non riceve il gesto: lì il dito appartiene ad Android.
    if (inEdgeBand(x, rect.width)) return
    // `mode` resta null finché non si capisce se il dito gira pagina o scorre la pagina in verticale.
    gesture = { id: e.pointerId, startX: e.clientX, startY: e.clientY, startedAt: e.timeStamp, width: rect.width, mode: null }
    dx.value = 0
    // La freccia esce dal bordo da cui è partito il dito; la direzione del dito deciderà il verso.
    side.value = x < rect.width / 2 ? 'l' : 'r'
  }

  function move(e: PointerEvent): void {
    if (!gesture || e.pointerId !== gesture.id) return
    const mx = e.clientX - gesture.startX
    const my = e.clientY - gesture.startY
    // Si decide una volta sola: deciso, non si cambia idea, o la pagina salterebbe sotto le dita.
    if (!gesture.mode && (Math.abs(mx) > DECIDE_PX || Math.abs(my) > DECIDE_PX)) {
      gesture.mode = Math.abs(mx) > HORIZONTAL_RATIO * Math.abs(my) ? 'turn' : 'scroll'
      if (gesture.mode === 'turn') {
        // Si cattura solo ora: prima il dito deve poter scorrere la pagina in verticale.
        try {
          el.value?.setPointerCapture(e.pointerId)
        } catch {
          /* la cattura del puntatore è solo un di più */
        }
      }
    }
    if (gesture.mode === 'turn') dx.value = mx
  }

  function up(e: PointerEvent): void {
    if (!gesture || e.pointerId !== gesture.id) return
    const { width, startX, startedAt, mode } = gesture
    // Lo spostamento si prende dal rilascio, non dall'ultimo movimento: staccando il dito in fretta
    // l'ultimo `pointermove` può restare indietro rispetto al punto in cui il dito si è alzato.
    const moved = e.type === 'pointerup' ? e.clientX - startX : dx.value
    reset()
    // Un gesto che scorre la pagina non gira pagina, per lungo che sia.
    if (mode !== 'turn') return
    if (e.type !== 'pointerup') return
    const next = pageAfterDrag(opts.page(), opts.pageCount(), moved, width, e.timeStamp - startedAt)
    if (next !== opts.page()) opts.onTurn(next)
  }

  function attach(node: HTMLElement): void {
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', up)
    node.addEventListener('pointercancel', up)
  }

  function detach(node: HTMLElement): void {
    node.removeEventListener('pointerdown', down)
    node.removeEventListener('pointermove', move)
    node.removeEventListener('pointerup', up)
    node.removeEventListener('pointercancel', up)
  }

  let current: HTMLElement | null = null
  onMounted(() => {
    current = el.value ?? null
    if (current) attach(current)
  })
  // L'elemento può comparire dopo (lo schermo intero del lettore nasce a un tocco): gli ascoltatori lo seguono.
  // `flush: 'post'` aspetta che Vue abbia aggiornato il documento, così `el` è già quello nuovo.
  watch(
    el,
    node => {
      if (current) detach(current)
      current = node ?? null
      if (current) attach(current)
      reset()
    },
    { flush: 'post' },
  )
  onScopeDispose(() => {
    if (current) detach(current)
    current = null
  })

  return { dx: readonly(dx), side: readonly(side) }
}

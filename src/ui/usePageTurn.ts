/**
 * Il gesto che gira pagina a schermo intero: il dito parte dentro la pagina (mai dal bordo, che è di Android),
 * trascina, e oltre un terzo della larghezza la pagina cambia. Lo usa PdfReaderScreen; i conti stanno in core/pageTurn.ts.
 */
import { onMounted, onScopeDispose, readonly, type Ref, shallowRef } from 'vue'
import { inEdgeBand, pageAfterDrag } from '../core/pageTurn'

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
  /** Il gesto in corso: il dito, il punto di partenza dentro l'elemento e la larghezza di allora. */
  let gesture: { id: number; x0: number; width: number } | null = null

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
    gesture = { id: e.pointerId, x0: x, width: rect.width }
    dx.value = 0
    // La freccia esce dal bordo da cui è partito il dito; la direzione del dito deciderà il verso.
    side.value = x < rect.width / 2 ? 'l' : 'r'
    try {
      el.value?.setPointerCapture(e.pointerId)
    } catch {
      /* la cattura del puntatore è solo un di più */
    }
  }

  function move(e: PointerEvent): void {
    if (!gesture || e.pointerId !== gesture.id) return
    const left = el.value?.getBoundingClientRect().left ?? 0
    dx.value = e.clientX - left - gesture.x0
  }

  function up(e: PointerEvent): void {
    if (!gesture || e.pointerId !== gesture.id) return
    const { width } = gesture
    const moved = dx.value
    reset()
    if (e.type !== 'pointerup') return
    const next = pageAfterDrag(opts.page(), opts.pageCount(), moved, width)
    if (next !== opts.page()) opts.onTurn(next)
  }

  // Ricorda l'elemento a cui si sono attaccati gli ascoltatori: allo smontaggio el.value potrebbe essere già vuoto.
  let node: HTMLElement | null | undefined
  onMounted(() => {
    node = el.value
    if (!node) return
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', up)
    node.addEventListener('pointercancel', up)
  })
  onScopeDispose(() => {
    if (!node) return
    node.removeEventListener('pointerdown', down)
    node.removeEventListener('pointermove', move)
    node.removeEventListener('pointerup', up)
    node.removeEventListener('pointercancel', up)
  })

  return { dx: readonly(dx), side: readonly(side) }
}

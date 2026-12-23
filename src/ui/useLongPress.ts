/**
 * La pressione lunga su una riga di elenco: tenendo premuto si apre il pannello di quella riga.
 * La usa MediaList per i PDF e le immagini; i chip delle categorie hanno la loro, dentro CategoryChips.
 *
 * Il punto delicato, trovato provando `mockup/leggere.html`: la pressione lunga NON si annulla su `pointercancel`,
 * che il browser manda appena sospetta che stia iniziando un trascinamento (spec §7.2). Si annulla solo quando il dito
 * si sposta davvero o quando la lista scorre.
 */
import { onMounted, onScopeDispose } from 'vue'
import { LONG_PRESS_MS } from './useDaySwipe'

/** Oltre questo spostamento (px) il dito sta scorrendo la lista, non tenendo premuta la riga. */
const MOVE_TOLERANCE = 10

export interface LongPressOptions {
  /** Cosa fare con la riga tenuta premuta: di solito aprire il suo pannello. */
  onLongPress: (id: string) => void
  /** Il contenitore che scorre: se scorre, la pressione non è più una pressione lunga. */
  scroller?: () => HTMLElement | null
}

/**
 * I gestori da attaccare alla riga: `onPointerdown` vuole anche l'id della riga, `onContextmenu` ferma il menù
 * del browser (su Android la pressione lunga lo aprirebbe) e apre il pannello se il timer non l'ha già fatto.
 * `swallowClick()` dice se il clic appena arrivato va ignorato perché è la coda di una pressione lunga; va chiamato
 * dal gestore del clic della riga, che altrimenti aprirebbe anche il lettore.
 */
export function useLongPress(opts: LongPressOptions) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let start: { x: number; y: number } | null = null
  /** Vero dopo una pressione lunga riuscita: il clic che il browser manda subito dopo non deve valere come tocco. */
  let longPressed = false

  function cancel(): void {
    clearTimeout(timer)
    timer = undefined
    start = null
  }

  function fire(id: string): void {
    cancel()
    longPressed = true
    opts.onLongPress(id)
  }

  function onPointerdown(e: PointerEvent, id: string): void {
    cancel()
    longPressed = false
    start = { x: e.clientX, y: e.clientY }
    timer = setTimeout(() => fire(id), LONG_PRESS_MS)
  }

  /** Se il dito, ora in (x, y), si è spostato davvero, non sta più tenendo premuto. */
  function follow(x: number, y: number): void {
    if (start && Math.hypot(x - start.x, y - start.y) > MOVE_TOLERANCE) cancel()
  }

  function onPointermove(e: PointerEvent): void {
    follow(e.clientX, e.clientY)
  }

  /** Dopo `pointercancel` i movimenti e il rilascio non arrivano più come `pointer…`, ma come `touch…` sì. */
  function onTouchmove(e: TouchEvent): void {
    const dito = e.touches[0]
    if (dito) follow(dito.clientX, dito.clientY)
  }

  /** Il dito si è staccato: la pressione lunga, se non è già scattata, non scatta più. */
  function onPointerup(): void {
    cancel()
  }

  /**
   * `pointercancel` NON annulla la pressione lunga (spec §7.2): il timer continua, e da lì in poi
   * lo spostamento e il rilascio si leggono dagli eventi `touch`.
   * Il gestore esiste solo perché la riga possa dichiararlo senza cambiare niente.
   */
  function onPointercancel(): void {
    /* di proposito: non si annulla niente */
  }

  function onContextmenu(e: Event, id: string): void {
    e.preventDefault()
    if (longPressed) return
    fire(id)
  }

  /** Da tastiera: Maiusc+F10 o il tasto menù contestuale aprono il pannello. */
  function onKeydown(e: KeyboardEvent, id: string): void {
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault()
      fire(id)
    }
  }

  /** Vero se questo clic è la coda di una pressione lunga e va ignorato; consuma il segno. */
  function swallowClick(): boolean {
    if (!longPressed) return false
    longPressed = false
    return true
  }

  // Lo scorrimento della lista annulla la pressione: il dito stava scorrendo.
  let node: HTMLElement | null = null
  onMounted(() => {
    node = opts.scroller?.() ?? null
    node?.addEventListener('scroll', cancel)
    node?.addEventListener('touchmove', onTouchmove, { passive: true })
    node?.addEventListener('touchend', cancel)
  })
  onScopeDispose(() => {
    node?.removeEventListener('scroll', cancel)
    node?.removeEventListener('touchmove', onTouchmove)
    node?.removeEventListener('touchend', cancel)
    cancel()
  })

  return { onPointerdown, onPointermove, onPointerup, onPointercancel, onContextmenu, onKeydown, swallowClick }
}

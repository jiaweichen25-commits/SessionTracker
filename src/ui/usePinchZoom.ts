/**
 * Lo zoom con due dita (spec Leggere §7.4 e §7.5): due puntatori allargano o stringono il contenuto attorno al punto che tengono;
 * con un dito si scorre, o si gira pagina, come sempre. Lo usano l'elenco delle pagine del lettore (PdfReaderScreen.vue)
 * e lo schermo intero (FullscreenPager.vue), ognuno con il suo ingrandimento.
 * Il conto sta in core/pdfRender.ts, smorzato: un rapporto diretto rende il gesto nervoso.
 */
import { nextTick, type Ref } from 'vue'
import { anchorShift, pinchZoom } from '../core/pdfRender'

export interface PinchZoomOptions {
  /** L'ingrandimento da cambiare: 1 = largo quanto lo schermo. */
  zoom: Ref<number>
  /** Quello che cresce ingrandendo. */
  growing: () => HTMLElement | null | undefined
  /** Il contenitore che scorre, per riportare sotto le dita il punto preso. */
  scroller: () => HTMLElement | null | undefined
}

/** Il punto del contenuto che si sta tenendo: dove stanno le dita e dove sta il contenuto nel momento in cui lo prendono. */
interface Grip {
  x: number
  y: number
  box: DOMRect
}

export function usePinchZoom({ zoom, growing, scroller }: PinchZoomOptions) {
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch: { distance: number; zoom: number; grip: Grip | null } | null = null

  /** La distanza tra le due dita. */
  function spread(): number {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  /** Il punto a metà tra le due dita. */
  function midpoint(): { x: number; y: number } {
    const [a, b] = [...pointers.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }

  /** Prende il punto (x, y) del contenuto com'è adesso. */
  function grab(x: number, y: number): Grip | null {
    const el = growing()
    return el ? { x, y, box: el.getBoundingClientRect() } : null
  }

  /**
   * Cambia l'ingrandimento e riporta sotto le dita, che ora stanno in (x, y), il punto che avevano preso.
   * Senza, il contenuto crescerebbe dal suo angolo in alto a sinistra. Il conto riparte sempre dalla presa e non dal passo
   * prima: finché il contenuto sta tutto nello schermo non c'è niente da scorrere e il punto si sposta un po', ma appena
   * esce torna sotto le dita invece di portarsi dietro lo scarto.
   */
  async function zoomFrom(grip: Grip | null, x: number, y: number, z: number): Promise<void> {
    zoom.value = z
    // Il nuovo ingrandimento è nel documento al prossimo giro di Vue, prima dell'evento dopo.
    await nextTick()
    const scroll = scroller()
    const after = growing()?.getBoundingClientRect()
    if (!grip || !scroll || !after) return
    const { box } = grip
    scroll.scrollLeft += anchorShift(grip.x, { start: box.left, size: box.width }, { start: after.left, size: after.width }, x)
    scroll.scrollTop += anchorShift(grip.y, { start: box.top, size: box.height }, { start: after.top, size: after.height }, y)
  }

  function onPointerdown(e: PointerEvent): void {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size !== 2) return
    const { x, y } = midpoint()
    pinch = { distance: spread(), zoom: zoom.value, grip: grab(x, y) }
  }

  function onPointermove(e: PointerEvent): void {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size !== 2 || !pinch) return
    const { x, y } = midpoint()
    void zoomFrom(pinch.grip, x, y, pinchZoom(pinch.zoom, pinch.distance, spread()))
  }

  function onPointerup(e: PointerEvent): void {
    pointers.delete(e.pointerId)
    if (pointers.size < 2) pinch = null
  }

  return {
    onPointerdown,
    onPointermove,
    onPointerup,
    /** Ingrandisce a `z` attorno al punto (x, y) dello schermo: il doppio tocco. */
    zoomAt: (x: number, y: number, z: number): Promise<void> => zoomFrom(grab(x, y), x, y, z),
  }
}

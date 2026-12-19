/**
 * Il conto che sta dietro al gesto per girare pagina a schermo intero: quanto deve correre il dito
 * perché la pagina cambi, e quale fascia dei bordi appartiene ad Android e non all'app.
 * Funzioni pure, senza DOM: le usa ui/usePageTurn.ts, che ci attacca gli eventi del dito.
 */

/**
 * La fascia esterna, per lato, che non riceve il gesto: lì il dito appartiene ad Android.
 * Misurato sul Pixel 8a (spec §6): partendo dal bordo, Android si riprende il gesto una volta su cinque.
 */
export const EDGE_PX = 24

/** Quanta parte della larghezza deve percorrere il dito perché la pagina cambi davvero. */
export const TURN_FRACTION = 1 / 3

/** Vero se il dito è partito nella fascia dei bordi, dove il gesto non si prende. */
export function inEdgeBand(x: number, width: number): boolean {
  return x <= EDGE_PX || x >= width - EDGE_PX
}

/**
 * La pagina dopo un trascinamento di `dx` pixel su una pagina larga `width`.
 * Comanda la direzione, non la metà di partenza: verso sinistra (dx < 0) si va alla pagina dopo,
 * verso destra a quella prima. Sotto la soglia, o fuori dall'intervallo delle pagine, la pagina non cambia.
 */
export function pageAfterDrag(page: number, pageCount: number, dx: number, width: number): number {
  if (Math.abs(dx) <= width * TURN_FRACTION) return page
  const next = dx < 0 ? page + 1 : page - 1
  return next >= 1 && next <= pageCount ? next : page
}

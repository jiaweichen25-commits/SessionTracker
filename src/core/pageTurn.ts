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

/** Quanta parte della larghezza deve percorrere il dito perché la pagina cambi davvero. Era un terzo: sul telefono era troppo. */
export const TURN_FRACTION = 1 / 5

/** Un colpetto veloce gira pagina anche se è più corto della soglia, purché non sia solo un tremolio del dito… */
export const FLICK_MIN_PX = 30
/** …e purché sia veloce almeno così, in pixel al millisecondo: 45 px in un decimo di secondo sì, in mezzo secondo no. */
export const FLICK_SPEED = 0.3

/** Vero se il dito è partito nella fascia dei bordi, dove il gesto non si prende. */
export function inEdgeBand(x: number, width: number): boolean {
  return x <= EDGE_PX || x >= width - EDGE_PX
}

/**
 * La pagina dopo un trascinamento di `dx` pixel su una pagina larga `width`.
 * Comanda la direzione, non la metà di partenza: verso sinistra (dx < 0) si va alla pagina dopo,
 * verso destra a quella prima. Sotto la soglia, o fuori dall'intervallo delle pagine, la pagina non cambia;
 * un colpetto veloce, durato `ms` millisecondi, vale però anche sotto la soglia.
 */
export function pageAfterDrag(page: number, pageCount: number, dx: number, width: number, ms = Infinity): number {
  const strada = Math.abs(dx)
  const colpetto = strada >= FLICK_MIN_PX && strada >= FLICK_SPEED * ms
  if (strada <= width * TURN_FRACTION && !colpetto) return page
  const next = dx < 0 ? page + 1 : page - 1
  return next >= 1 && next <= pageCount ? next : page
}

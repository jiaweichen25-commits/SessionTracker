/**
 * I conti del disegno di una pagina PDF: a quale scala disegnarla senza finire la memoria,
 * che misura darle a schermo intero (riempie la larghezza), e quanto ingrandirla pizzicando.
 * Funzioni pure, senza DOM: le usa ui/screens/PdfReaderScreen.vue.
 */

/**
 * Quanti pixel può avere al massimo un canvas: 16 milioni, cioè circa 64 MB.
 * Senza un tetto, una pagina ingrandita tre volte su un telefono fitto arriverebbe a 90 milioni di pixel
 * (oltre 350 MB) per ogni pagina tenuta in memoria, e la WebView morirebbe.
 */
export const MAX_CANVAS_PX = 16_000_000

/**
 * Oltre questa densità il disegno non si vede più meglio, ma la memoria raddoppia.
 * (Il Pixel 8a ha densità 2,625.)
 */
const MAX_DPR = 2

/**
 * La scala a cui disegnare una pagina larga `pageWidth` punti perché occupi `cssWidth` pixel sullo schermo,
 * alla densità `dpr`. Si ferma al tetto dei pixel del canvas: oltre, la pagina resta un po' meno nitida
 * ma l'app non finisce la memoria.
 */
export function renderScale(cssWidth: number, pageWidth: number, pageHeight: number, dpr: number): number {
  if (cssWidth <= 0 || pageWidth <= 0 || pageHeight <= 0) return 0
  const scale = (cssWidth * Math.min(dpr || 1, MAX_DPR)) / pageWidth
  const px = pageWidth * scale * (pageHeight * scale)
  return px <= MAX_CANVAS_PX ? scale : scale * Math.sqrt(MAX_CANVAS_PX / px)
}

/**
 * La misura della pagina a schermo intero: **riempie la larghezza** dello schermo, e l'altezza viene di conseguenza
 * dalla forma della pagina; `zoom` la ingrandisce ancora. Se così la pagina esce dallo schermo in altezza, dentro si
 * scorre (spec §7.5, cambiata il 2026-12-20): una pagina rimpicciolita per starci tutta, con il nero ai lati, è
 * illeggibile proprio quando si gira il telefono per leggerla meglio.
 */
export function pageBox(boxWidth: number, pageWidth: number, pageHeight: number, zoom = 1): { width: number; height: number } {
  if (boxWidth <= 0 || pageWidth <= 0 || pageHeight <= 0) return { width: 0, height: 0 }
  const width = boxWidth * zoom
  return { width, height: width * (pageHeight / pageWidth) }
}

/** Fin dove si può ingrandire una pagina con due dita. */
export const MAX_ZOOM = 3

/**
 * La distanza minima tra le dita da cui si misura una pizzicata.
 * Partendo con le dita vicine, il rapporto tra le distanze esplode — da 20 a 200 px sono dieci volte —
 * e l'ingrandimento saltava di colpo al massimo. Se partono più vicine di così,
 * la parte che manca si aggiunge a tutte e due le distanze: il gesto resta docile e parte dall'ingrandimento che c'è.
 */
export const MIN_PINCH_PX = 120

/**
 * Quanto si smorza la pizzicata: 1 seguirebbe le dita esattamente, e il gesto risulta nervoso.
 * A 0,4 raddoppiando la distanza tra le dita l'ingrandimento cresce di circa un terzo.
 * Provato sul telefono: a 0,6 l'utente lo trovava ancora troppo sensibile.
 */
export const PINCH_DAMPING = 0.4

/**
 * L'ingrandimento dopo una pizzicata: si parte da `startZoom`, con le dita a `startDistance`, e ora sono
 * a `distance`. Smorzato e con una distanza minima di partenza, così il gesto è docile anche con le dita vicine;
 * non si scende sotto la pagina intera né si sale oltre MAX_ZOOM.
 */
export function pinchZoom(startZoom: number, startDistance: number, distance: number): number {
  if (!(startDistance >= 0) || !(distance >= 0)) return Math.min(MAX_ZOOM, Math.max(1, startZoom))
  const manca = Math.max(0, MIN_PINCH_PX - startDistance)
  const crescita = Math.pow((distance + manca) / (startDistance + manca), PINCH_DAMPING)
  return Math.min(MAX_ZOOM, Math.max(1, startZoom * crescita))
}

/**
 * Di quanto spostare lo scorrimento perché il punto che le dita tengono resti dov'è mentre la pagina cresce.
 * Senza, la pagina si allarga dal suo angolo in alto a sinistra e l'ingrandimento «scappa» verso quell'angolo
 * invece di seguire le dita. `before` e `after` sono dove comincia la pagina e quanto è lunga, prima e dopo,
 * sullo stesso asse di `center`; `now` è dove stanno le dita adesso, se intanto si sono spostate insieme.
 */
export function anchorShift(center: number, before: { start: number; size: number }, after: { start: number; size: number }, now = center): number {
  if (before.size <= 0) return 0
  const frazione = (center - before.start) / before.size
  return after.start + frazione * after.size - now
}

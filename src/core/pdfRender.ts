/**
 * I conti del disegno di una pagina PDF: a quale scala disegnarla senza finire la memoria,
 * e che misura darle perché stia tutta dentro lo schermo intero.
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
 * La misura che fa stare la pagina **intera** dentro uno schermo `boxWidth`×`boxHeight`, con un bordo di `pad`
 * per lato: si lega al lato che tocca per primo e l'altro viene di conseguenza (spec §7.5), così la pagina
 * si vede tutta sia col telefono in piedi sia girato, che sia un A4 o una slide.
 */
export function fitPage(boxWidth: number, boxHeight: number, pageWidth: number, pageHeight: number, pad: number): { width: number; height: number } {
  const w = boxWidth - pad * 2
  const h = boxHeight - pad * 2
  if (w <= 0 || h <= 0 || pageWidth <= 0 || pageHeight <= 0) return { width: 0, height: 0 }
  const ratio = pageHeight / pageWidth
  return ratio > h / w ? { width: h / ratio, height: h } : { width: w, height: w * ratio }
}

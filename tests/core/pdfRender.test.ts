/**
 * I conti del disegno di una pagina PDF (src/core/pdfRender.ts): la scala a cui disegnarla senza
 * finire la memoria, e la misura che le fa stare tutta dentro lo schermo intero.
 */
import { fitPage, MAX_CANVAS_PX, MAX_ZOOM, MIN_PINCH_PX, pinchZoom, renderScale } from '../../src/core/pdfRender'

// una pagina A4 a grandezza naturale, in punti
const A4 = { width: 595, height: 842 }

test('la scala porta la pagina alla larghezza chiesta, alla densità dello schermo', () => {
  // 300px di larghezza su uno schermo a densità 2: il canvas deve essere largo 600px
  expect(renderScale(300, A4.width, A4.height, 2)).toBeCloseTo(600 / 595, 5)
})

test('la densità si ferma a 2: oltre non si vede la differenza e la memoria raddoppia', () => {
  expect(renderScale(300, A4.width, A4.height, 3)).toBeCloseTo(600 / 595, 5)
  expect(renderScale(300, A4.width, A4.height, 1)).toBeCloseTo(300 / 595, 5)
})

test('un canvas non supera mai il tetto dei pixel, per quanto si ingrandisca', () => {
  // una pagina ingrandita tre volte su un telefono fitto: senza tetto sarebbero centinaia di MB
  const scale = renderScale(1080 * 3, A4.width, A4.height, 2.625)
  expect(A4.width * scale * (A4.height * scale)).toBeLessThanOrEqual(MAX_CANVAS_PX + 1)
})

test('la scala non è mai zero o negativa, nemmeno con misure assurde', () => {
  expect(renderScale(0, A4.width, A4.height, 2)).toBe(0)
  expect(renderScale(300, 0, 0, 2)).toBe(0)
})

test('comanda il lato che tocca per primo', () => {
  // schermo quasi quadrato, pagina A4 (più alta che larga): tocca prima in altezza
  const alta = fitPage(400, 400, A4.width, A4.height, 8)
  expect(alta.height).toBe(384)
  expect(alta.width).toBeCloseTo(384 * (595 / 842), 5)
  // schermo alto, la stessa A4: ora tocca prima in larghezza
  const stretta = fitPage(400, 800, A4.width, A4.height, 8)
  expect(stretta.width).toBe(384)
  expect(stretta.height).toBeCloseTo(384 * (842 / 595), 5)
  // una slide 16:9 su uno schermo alto: comanda la larghezza
  const larga = fitPage(400, 800, 16, 9, 8)
  expect(larga.width).toBe(384)
  expect(larga.height).toBeCloseTo(384 * (9 / 16), 5)
})

test('la pagina ci sta sempre tutta, in verticale come in orizzontale', () => {
  for (const [w, h] of [[400, 800], [800, 400], [1080, 1080]]) {
    for (const page of [A4, { width: 842, height: 595 }, { width: 16, height: 9 }]) {
      const fit = fitPage(w, h, page.width, page.height, 8)
      expect(fit.width).toBeLessThanOrEqual(w - 16 + 0.001)
      expect(fit.height).toBeLessThanOrEqual(h - 16 + 0.001)
    }
  }
})

test('con uno schermo non ancora misurato non si inventa niente', () => {
  expect(fitPage(0, 0, A4.width, A4.height, 8)).toEqual({ width: 0, height: 0 })
  expect(fitPage(400, 800, 0, 0, 8)).toEqual({ width: 0, height: 0 })
})

test('il pizzicare fermo non cambia l\'ingrandimento', () => {
  expect(pinchZoom(1, 200, 200)).toBeCloseTo(1, 5)
  expect(pinchZoom(2, 300, 300)).toBeCloseTo(2, 5)
})

test('allargare le dita ingrandisce, ma meno della corsa delle dita', () => {
  // un rapporto diretto rende il gesto nervoso: raddoppiando la distanza non si raddoppia l'ingrandimento
  const doppio = pinchZoom(1, 200, 400)
  expect(doppio).toBeGreaterThan(1)
  expect(doppio).toBeLessThan(2)
})

test('con le dita vicine un piccolo movimento non fa saltare l\'ingrandimento al massimo', () => {
  // partendo con le dita a 20px, allargarle a 200 moltiplicherebbe per dieci senza il minimo
  expect(pinchZoom(1, 20, 200)).toBeLessThan(2)
  // il minimo è quello che evita il salto
  expect(pinchZoom(1, 20, 200)).toBeCloseTo(pinchZoom(1, MIN_PINCH_PX, 200), 5)
})

test('stringere le dita rimpicciolisce, e non si scende sotto la pagina intera', () => {
  expect(pinchZoom(2, 400, 200)).toBeLessThan(2)
  expect(pinchZoom(1.2, 400, 40)).toBe(1)
})

test('non si ingrandisce oltre il massimo', () => {
  expect(pinchZoom(2.9, 200, 4000)).toBe(MAX_ZOOM)
})

test('una distanza assurda non rompe il conto', () => {
  expect(pinchZoom(1, 0, 200)).toBeGreaterThanOrEqual(1)
  expect(Number.isFinite(pinchZoom(1, 200, 0))).toBe(true)
})

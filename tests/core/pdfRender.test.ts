/**
 * I conti del disegno di una pagina PDF (src/core/pdfRender.ts): la scala a cui disegnarla senza
 * finire la memoria, e la misura che le fa stare tutta dentro lo schermo intero.
 */
import { anchorShift, MAX_CANVAS_PX, MAX_ZOOM, MIN_PINCH_PX, pageBox, pinchZoom, renderScale } from '../../src/core/pdfRender'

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


test('il pizzicare fermo non cambia l\'ingrandimento', () => {
  expect(pinchZoom(1, 200, 200)).toBeCloseTo(1, 5)
  expect(pinchZoom(2, 300, 300)).toBeCloseTo(2, 5)
})

test('allargare le dita ingrandisce, ma molto meno della corsa delle dita', () => {
  // un rapporto diretto rende il gesto nervoso: raddoppiando la distanza tra le dita
  // l'ingrandimento deve crescere di poco, o basta un niente per saltare al massimo
  const doppio = pinchZoom(1, 200, 400)
  expect(doppio).toBeGreaterThan(1.1)
  expect(doppio).toBeLessThan(1.4)
})

test('con le dita vicine un piccolo movimento non fa saltare l\'ingrandimento al massimo', () => {
  // partendo con le dita a 20px, allargarle a 200 moltiplicherebbe per dieci senza la distanza minima
  expect(pinchZoom(1, 20, 200)).toBeLessThan(2)
})

test('la pizzicata parte sempre dall\'ingrandimento che c\'è, anche con le dita vicine', () => {
  // sul telefono, con la pagina già ingrandita, allargando le dita vicine la pagina prima rimpiccioliva di colpo
  for (const distanza of [10, 60, MIN_PINCH_PX, 300]) {
    expect(pinchZoom(2, distanza, distanza)).toBeCloseTo(2, 5)
    expect(pinchZoom(2, distanza, distanza + 4)).toBeGreaterThan(2)
    expect(pinchZoom(2, distanza, distanza - 4)).toBeLessThan(2)
  }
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

test('la pagina riempie la larghezza dello schermo, senza bande vuote ai lati', () => {
  const box = pageBox(411, A4.width, A4.height)
  expect(box.width).toBe(411)
  expect(box.height).toBeCloseTo(411 * (842 / 595), 3)
})

test('in verticale una A4 a tutta larghezza ci sta ancora tutta', () => {
  // 411x914: l'A4 viene alta 582, quindi niente scorrimento dentro la pagina
  expect(pageBox(411, A4.width, A4.height).height).toBeLessThan(914)
})

test('in orizzontale la pagina diventa più alta dello schermo, e dentro si scorre', () => {
  // 914x411: sia una A4 sia una slide 16:9 superano l'altezza, ed è la scelta dell'utente
  expect(pageBox(914, A4.width, A4.height).height).toBeGreaterThan(411)
  expect(pageBox(914, 16, 9).height).toBeGreaterThan(411)
})

test('ingrandendo, la pagina cresce in proporzione', () => {
  const uno = pageBox(411, A4.width, A4.height)
  const due = pageBox(411, A4.width, A4.height, 2)
  expect(due.width).toBeCloseTo(uno.width * 2, 3)
  expect(due.height).toBeCloseTo(uno.height * 2, 3)
})

test('con uno schermo non ancora misurato non si inventa niente', () => {
  expect(pageBox(0, A4.width, A4.height)).toEqual({ width: 0, height: 0 })
  expect(pageBox(411, 0, 0)).toEqual({ width: 0, height: 0 })
})

test('il punto sotto le dita resta fermo quando la pagina cresce', () => {
  // ingrandendo, la pagina cresce dall'angolo in alto a sinistra: lo scorrimento va spostato
  // perché il punto che le dita tengono resti dov'è
  const prima = { start: 0, size: 400 }
  const dopo = { start: 0, size: 800 }
  // le dita al centro della pagina (200): dopo il raddoppio quel punto sta a 400, va riportato a 200
  expect(anchorShift(200, prima, dopo)).toBe(200)
  // le dita sul bordo sinistro: quel punto non si muove, nessuno spostamento
  expect(anchorShift(0, prima, dopo)).toBe(0)
})

test('il punto resta fermo anche se la pagina era centrata e si sposta', () => {
  // pagina stretta e centrata (da 100 a 300), poi larga quanto lo schermo (da 0 a 400)
  expect(anchorShift(200, { start: 100, size: 200 }, { start: 0, size: 400 })).toBe(0)
})

test('senza una misura della pagina non si sposta niente', () => {
  expect(anchorShift(200, { start: 0, size: 0 }, { start: 0, size: 800 })).toBe(0)
})

test('se le dita si spostano insieme, il punto che tenevano le segue', () => {
  // tenevano la metà della pagina (200 su 400) e ora stanno a 250: la metà della pagina nuova va lì
  expect(anchorShift(200, { start: 0, size: 400 }, { start: 0, size: 800 }, 250)).toBe(150)
})

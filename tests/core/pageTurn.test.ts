/**
 * Il conto che sta dietro al gesto per girare pagina (src/core/pageTurn.ts): quando il trascinamento
 * cambia pagina e quando no, e quale fascia dei bordi appartiene ad Android e non al gesto.
 */
import { EDGE_PX, FLICK_MIN_PX, inEdgeBand, pageAfterDrag, TURN_FRACTION } from '../../src/core/pageTurn'

test('oltre un quinto verso sinistra va alla pagina dopo', () => {
  expect(pageAfterDrag(4, 32, -200, 400)).toBe(5)
})

test('oltre un quinto verso destra va alla pagina prima', () => {
  expect(pageAfterDrag(4, 32, 200, 400)).toBe(3)
})

test('sotto la soglia non cambia pagina', () => {
  // un quinto di 400 è 80
  expect(pageAfterDrag(4, 32, -79, 400)).toBe(4)
  expect(pageAfterDrag(4, 32, 79, 400)).toBe(4)
  expect(pageAfterDrag(4, 32, -85, 400)).toBe(5)
  expect(pageAfterDrag(4, 32, 85, 400)).toBe(3)
})

test('la soglia è un quinto della larghezza, non un numero fisso di pixel', () => {
  expect(TURN_FRACTION).toBe(1 / 5)
  // su uno schermo stretto basta meno strada che su uno largo
  expect(pageAfterDrag(4, 32, -150, 400)).toBe(5)
  expect(pageAfterDrag(4, 32, -150, 1000)).toBe(4)
})

test('comanda la direzione, non la metà di partenza', () => {
  // pageAfterDrag non sa nemmeno da dove è partito il dito: conta solo dx
  expect(pageAfterDrag(4, 32, -200, 400)).toBe(5)
  expect(pageAfterDrag(4, 32, 200, 400)).toBe(3)
})

test('alla prima pagina indietro non fa niente', () => {
  expect(pageAfterDrag(1, 32, 200, 400)).toBe(1)
})

test("all'ultima pagina avanti non fa niente", () => {
  expect(pageAfterDrag(32, 32, -200, 400)).toBe(32)
})

test('un PDF di una pagina sola non si muove in nessuna direzione', () => {
  expect(pageAfterDrag(1, 1, -200, 400)).toBe(1)
  expect(pageAfterDrag(1, 1, 200, 400)).toBe(1)
})

test('la fascia dei 24px ai lati non è del gesto', () => {
  expect(EDGE_PX).toBe(24)
  expect(inEdgeBand(10, 400)).toBe(true)
  expect(inEdgeBand(395, 400)).toBe(true)
  expect(inEdgeBand(200, 400)).toBe(false)
  // il confine esatto appartiene ad Android
  expect(inEdgeBand(24, 400)).toBe(true)
  expect(inEdgeBand(25, 400)).toBe(false)
  expect(inEdgeBand(376, 400)).toBe(true)
})

test('un colpetto veloce gira pagina anche se è più corto della soglia', () => {
  expect(pageAfterDrag(4, 32, -45, 400, 100)).toBe(5)
  expect(pageAfterDrag(4, 32, 45, 400, 100)).toBe(3)
})

test('anche un colpetto rilassato vale: 50 punti in un quinto di secondo', () => {
  // misurato sul telefono: a questa velocità la pagina non girava
  expect(pageAfterDrag(4, 32, -50, 411, 214)).toBe(5)
})

test('lo stesso spostamento fatto piano torna indietro: ci si può ripensare', () => {
  expect(pageAfterDrag(4, 32, -45, 400, 600)).toBe(4)
})

test('un tremolio del dito non è un colpetto, per veloce che sia', () => {
  expect(pageAfterDrag(4, 32, -(FLICK_MIN_PX - 1), 400, 5)).toBe(4)
})

test('il colpetto si ferma alla prima e all\'ultima pagina', () => {
  expect(pageAfterDrag(1, 32, 45, 400, 100)).toBe(1)
  expect(pageAfterDrag(32, 32, -45, 400, 100)).toBe(32)
})

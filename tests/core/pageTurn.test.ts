/**
 * Il conto che sta dietro al gesto per girare pagina (src/core/pageTurn.ts): quando il trascinamento
 * cambia pagina e quando no, e quale fascia dei bordi appartiene ad Android e non al gesto.
 */
import { EDGE_PX, inEdgeBand, pageAfterDrag, TURN_FRACTION } from '../../src/core/pageTurn'

test('oltre un terzo verso sinistra va alla pagina dopo', () => {
  expect(pageAfterDrag(4, 32, -200, 400)).toBe(5)
})

test('oltre un terzo verso destra va alla pagina prima', () => {
  expect(pageAfterDrag(4, 32, 200, 400)).toBe(3)
})

test('sotto la soglia non cambia pagina', () => {
  expect(pageAfterDrag(4, 32, -100, 400)).toBe(4)
  expect(pageAfterDrag(4, 32, 100, 400)).toBe(4)
})

test('la soglia è un terzo della larghezza, non un numero fisso di pixel', () => {
  expect(TURN_FRACTION).toBe(1 / 3)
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

/**
 * L'icona di «Più avanti» (src/ui/components/LaterIcon.vue): un cerchio aperto a destra, attraversato da una
 * freccia grossa che parte da dentro il cerchio ed esce dall'apertura con la punta.
 * È disegnata a mano (SVG) e non composta con i glifi di Material Symbols: il cerchio va interrotto
 * dove passa la freccia, e con due glifi sovrapposti non si può.
 */
import { mount } from '@vue/test-utils'
import LaterIcon from '../../src/ui/components/LaterIcon.vue'

test('è un disegno, non due glifi sovrapposti', () => {
  const icona = mount(LaterIcon)
  expect(icona.find('svg').exists()).toBe(true)
  expect(icona.get('svg').attributes('viewBox')).toBe('0 0 24 24')
  // niente più glifi del font: il cerchio chiuso non si può interrompere
  expect(icona.findAll('.ms')).toHaveLength(0)
})

test('il cerchio è aperto a destra, dove passa la freccia', () => {
  const icona = mount(LaterIcon)
  const anello = icona.get('[data-part="ring"]')
  // un arco, non un cerchio intero: il percorso ha un comando A e non si chiude
  expect(anello.attributes('d')).toMatch(/A/)
  expect(anello.attributes('d')).not.toMatch(/[Zz]\s*$/)
  expect(anello.attributes('fill')).toBe('none')
})

test('è lo stesso cerchio di Giornata: centro 12, raggio 9, tratto 2', () => {
  // le due voci del menù devono avere cerchi identici: cambia solo cosa ci passa dentro
  const anello = mount(LaterIcon).get('[data-part="ring"]')
  expect(anello.attributes('stroke-width')).toBe('2')
  // l'arco parte e finisce alla stessa distanza dal centro: raggio 9 attorno a (12, 12)
  const numeri = (anello.attributes('d') ?? '').match(/-?\d+(?:\.\d+)?/g)!.map(Number)
  const [x1, y1] = numeri
  expect(Math.hypot(x1 - 12, y1 - 12)).toBeCloseTo(9, 1)
})

test('la freccia parte da dentro il cerchio e la punta esce dall\'apertura', () => {
  const icona = mount(LaterIcon)
  const asta = icona.get('[data-part="shaft"]')
  const punta = icona.get('[data-part="head"]')
  // il cerchio di Giornata ha il bordo esterno a 22
  expect(Number(asta.attributes('x1'))).toBeLessThan(12)
  const puntaX = Math.max(...(punta.attributes('points') ?? '').split(/[ ,]+/).map(Number).filter((_, i) => i % 2 === 0))
  expect(puntaX).toBeGreaterThan(22)
})

test('prende il colore del testo attorno', () => {
  const icona = mount(LaterIcon)
  expect(icona.get('[data-part="ring"]').attributes('stroke')).toBe('currentColor')
  expect(icona.get('[data-part="head"]').attributes('fill')).toBe('currentColor')
})

test('la grandezza si può cambiare, come per le altre icone', () => {
  const icona = mount(LaterIcon, { props: { size: 40 } })
  expect(icona.get('svg').attributes('width')).toBe('40')
  expect(icona.get('svg').attributes('height')).toBe('40')
})

test('è decorativa: il nome della voce è scritto accanto', () => {
  const icona = mount(LaterIcon)
  expect(icona.get('.later-icon').attributes('aria-hidden')).toBe('true')
})

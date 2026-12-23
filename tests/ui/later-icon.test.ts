/**
 * L'icona di «Più avanti» (src/ui/components/LaterIcon.vue): l'orologio con la freccia,
 * il glifo `update` di Material Symbols, scelto dall'utente il 2026-12-23. Sta accanto alla spunta
 * di Giornata (`task_alt`) ed è dello stesso font, quindi le due voci del menù hanno lo stesso tratto.
 */
import { mount } from '@vue/test-utils'
import LaterIcon from '../../src/ui/components/LaterIcon.vue'

test('è l\'orologio con la freccia, un glifo come quello di Giornata', () => {
  const icona = mount(LaterIcon)
  expect(icona.get('.ms').text()).toBe('update')
})

test('non è un disegno a mano: un glifo solo, nessun SVG', () => {
  // serviva un SVG quando la punta della freccia usciva dal cerchio e l'anello andava interrotto
  const icona = mount(LaterIcon)
  expect(icona.find('svg').exists()).toBe(false)
  expect(icona.findAll('.ms')).toHaveLength(1)
})

test('la grandezza si può cambiare, come per le altre icone', () => {
  const icona = mount(LaterIcon, { props: { size: 40 } })
  const stile = icona.get('.later-icon').attributes('style') ?? ''
  expect(stile).toContain('40px')
})

test('di base è grande 24px, come le icone del menù', () => {
  expect(mount(LaterIcon).get('.later-icon').attributes('style')).toContain('24px')
})

test('è decorativa: il nome della voce è scritto accanto', () => {
  expect(mount(LaterIcon).get('.later-icon').attributes('aria-hidden')).toBe('true')
})

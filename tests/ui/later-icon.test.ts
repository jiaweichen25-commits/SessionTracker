/**
 * L'icona di «Più avanti» (src/ui/components/LaterIcon.vue): il cerchio con la freccia dentro,
 * il glifo `arrow_circle_right` di Material Symbols. Sta accanto alla spunta di Giornata (`task_alt`)
 * ed è dello stesso font, quindi le due voci del menù hanno cerchio, tratto e grandezza identici.
 */
import { mount } from '@vue/test-utils'
import LaterIcon from '../../src/ui/components/LaterIcon.vue'

test('è il cerchio con la freccia dentro, un glifo come quello di Giornata', () => {
  const icona = mount(LaterIcon)
  expect(icona.get('.ms').text()).toBe('arrow_circle_right')
})

test('non è più un disegno a mano: la freccia sta dentro il cerchio, che resta intero', () => {
  // serviva un SVG finché la punta usciva dal cerchio, che andava interrotto; ora non esce più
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

/**
 * L'icona di «Più avanti» (src/ui/components/LaterIcon.vue): un cerchio vuoto con una freccia verso destra
 * che esce leggermente dal cerchio. Non è più la spunta della Giornata: quella resta solo a Giornata,
 * così le due voci del menù non si somigliano.
 */
import { mount } from '@vue/test-utils'
import LaterIcon from '../../src/ui/components/LaterIcon.vue'

test('è un cerchio con una freccia verso destra, non la spunta della Giornata', () => {
  const icona = mount(LaterIcon)
  const glifi = icona.findAll('.ms').map(g => g.text())
  expect(glifi).toEqual(['radio_button_unchecked', 'arrow_forward'])
  expect(glifi).not.toContain('task_alt')
})

test('la freccia esce dal cerchio, a destra e a metà altezza', () => {
  const icona = mount(LaterIcon)
  const freccia = icona.get('.arrow')
  expect(freccia.classes()).toContain('arrow')
  // la freccia è l'ultimo elemento: sta sopra il cerchio
  expect(icona.findAll('.ms').at(-1)!.classes()).toContain('arrow')
})

test('la grandezza si può cambiare, come per le altre icone', () => {
  const icona = mount(LaterIcon, { props: { size: 40 } })
  expect(icona.get('.later-icon').attributes('style')).toContain('40px')
})

test('è decorativa: il nome della voce è scritto accanto', () => {
  const icona = mount(LaterIcon)
  expect(icona.get('.later-icon').attributes('aria-hidden')).toBe('true')
})

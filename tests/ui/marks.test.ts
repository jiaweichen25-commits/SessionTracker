/**
 * Il segno della categoria e le icone nuove (spec note-categorie-icone §7.1 e §7.6): la forma colorata prende il posto
 * del pallino nelle righe, nelle intestazioni di Più avanti e nei chip; nel menù Giornata ha il cerchio con la spunta
 * e Più avanti la stessa icona con la freccia.
 */
import { enableAutoUnmount, mount } from '@vue/test-utils'
import CategoryMark from '../../src/ui/components/CategoryMark.vue'
import { useLayers } from '../../src/ui/layers'
import { mountApp } from './helpers'

enableAutoUnmount(afterEach)
afterEach(() => useLayers().closeAll())

test('il segno della categoria: glifo della forma, colore della categoria, 16px', () => {
  const w = mount(CategoryMark, { props: { shape: 'triangle', colorIndex: 3 } })
  expect(w.text()).toBe('change_history')
  expect(w.attributes('data-shape')).toBe('triangle')
  expect(w.attributes('style')).toContain('var(--cat-3)')
  expect(w.attributes('style')).toContain('16px')
  expect(w.attributes('aria-hidden')).toBe('true')
})

test('le righe della giornata mostrano la forma della categoria, non più il pallino', async () => {
  const { wrapper, repo } = await mountApp()
  const [studio] = await repo.categories('task')
  await repo.updateCategory(studio.id, { shape: 'hexagon' })
  await vi.waitFor(() => expect(wrapper.find('.row .mark[data-shape="hexagon"]').exists()).toBe(true))
  expect(wrapper.find('.row .dot').exists()).toBe(false)
})

test('menù: Giornata con il cerchio e la spunta, Più avanti con la spunta e la freccia', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const item = (label: string) => wrapper.findAll('.nav-item').find(i => i.get('.nav-label').text() === label)!
  expect(item('Giornata').get('.ms').text()).toBe('task_alt')
  expect(item('Più avanti').find('.later-icon').exists()).toBe(true)
})

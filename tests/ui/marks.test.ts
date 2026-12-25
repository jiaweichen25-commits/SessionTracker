/**
 * Il segno della categoria e le icone nuove (spec note-categorie-icone §7.1 e §7.6): la forma colorata prende il posto
 * del pallino nelle righe, nelle intestazioni di Più avanti e nei chip; nel menù Giornata ha il cerchio con la spunta
 * e Più avanti la stessa icona con la freccia.
 */
import { readFileSync } from 'node:fs'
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

test('le forme disegnate: un tracciato pieno nel colore della categoria, grande uguale', () => {
  for (const shape of ['diamond', 'heart', 'moon', 'semicircle', 'bolt'] as const) {
    const w = mount(CategoryMark, { props: { shape, colorIndex: 12 } })
    expect(w.element.tagName.toLowerCase()).toBe('svg')
    expect(w.classes()).toContain('mark')
    expect(w.attributes('data-shape')).toBe(shape)
    expect(w.attributes('style')).toContain('var(--cat-12)')
    expect(w.attributes('style')).toContain('16px')
    expect(w.attributes('aria-hidden')).toBe('true')
    expect(w.get('path').attributes('d')).toMatch(/^M/)
  }
})

test('ogni colore di una categoria ha il suo valore nel tema chiaro e in quello scuro', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8')
  for (let i = 1; i <= 13; i++) expect(css.match(new RegExp(`--cat-${i}:#[0-9A-F]{6};`, 'g')), `--cat-${i}`).toHaveLength(2)
})

test('le righe della giornata mostrano la forma della categoria, non più il pallino', async () => {
  const { wrapper, repo } = await mountApp()
  const [studio] = await repo.categories('task')
  await repo.updateCategory(studio.id, { shape: 'hexagon' })
  await vi.waitFor(() => expect(wrapper.find('.row .mark[data-shape="hexagon"]').exists()).toBe(true))
  expect(wrapper.find('.row .dot').exists()).toBe(false)
})

test('menù: Giornata con il cerchio e la spunta, Più avanti con la sua icona, Archivio con lo scaffale', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const item = (label: string) => wrapper.findAll('.nav-item').find(i => i.get('.nav-label').text() === label)!
  expect(item('Giornata').get('.ms').text()).toBe('task_alt')
  expect(item('Più avanti').find('.later-icon').exists()).toBe(true)
  expect(item('Archivio').get('.ms').text()).toBe('shelves')
  expect(item('Note').get('.ms').text()).toBe('ink_pen')
})

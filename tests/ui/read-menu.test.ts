/**
 * La voce «Leggere» nel menù laterale (spec §7.1): dov'è, i suoi due divisori, la schermata che apre
 * e Indietro che la chiude.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { mountApp, openFromMenu, pressBack, screen, stack } from './helpers'

// L'app si smonta dopo ogni test: lasciata montata, finirebbe di disegnarsi quando l'ambiente del file non c'è più.
enableAutoUnmount(afterEach)
afterEach(() => useLayers().closeAll())

/** I nomi delle voci del menù, in ordine (il primo testo di ogni voce, senza la scritta sotto). */
const voci = (w: VueWrapper) => w.findAll('.nav-item').map(i => i.get('.nav-label').element.firstChild?.textContent)

test('il menù ha Leggere tra Archivio ed Esporta', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  expect(voci(wrapper)).toEqual(['Giornata', 'Più avanti', 'Note', 'Archivio', 'Leggere', 'Esporta', 'Impostazioni'])
})

test('Leggere ha un divisore sopra e uno sotto', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  // uno prima di Leggere, uno tra Leggere ed Esporta
  expect(wrapper.findAll('.drawer .divider')).toHaveLength(2)
})

test('Leggere ha l\'icona menu_book', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const voce = wrapper.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === 'Leggere')!
  expect(voce.get('.ms').text()).toBe('menu_book')
})

test('Leggere apre la sua schermata', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Leggere')
  expect(screen(wrapper, 'Leggere').text()).toContain('Leggere')
  expect(stack()).toContain('read')
})

test('Indietro chiude Leggere', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Leggere')
  pressBack()
  await nextTick()
  expect(stack()).not.toContain('read')
})

test('aperta Leggere, il menù la segna come schermata attuale', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Leggere')
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const voce = wrapper.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === 'Leggere')!
  expect(voce.attributes('aria-current')).toBe('page')
})

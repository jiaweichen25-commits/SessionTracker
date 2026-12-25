/**
 * Le voci «Leggere» e «Immagini» nel menù laterale (spec Leggere §7.1, spec Immagini §7.1): dove sono, i due divisori
 * attorno al gruppo, la schermata che aprono e Indietro che la chiude.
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

test('il menù ha Leggere, Immagini, Audio e Video tra Archivio ed Esporta', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  expect(voci(wrapper)).toEqual(['Giornata', 'Più avanti', 'Note', 'Archivio', 'Leggere', 'Immagini', 'Audio', 'Video', 'Esporta', 'Impostazioni'])
})

test('il gruppo dei media ha un divisore sopra e uno sotto', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  // uno prima di Leggere, uno tra Video ed Esporta
  expect(wrapper.findAll('.drawer .divider')).toHaveLength(2)
})

test('Leggere ha l\'icona auto_stories', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const voce = wrapper.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === 'Leggere')!
  expect(voce.get('.ms').text()).toBe('auto_stories')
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

test('Immagini ha l\'icona photo_library, apre la sua schermata e il menù la segna come attuale', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Immagini')
  expect(stack()).toEqual(['images'])
  expect(screen(wrapper, 'Immagini').get('.title').text()).toBe('Immagini')
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const voce = wrapper.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === 'Immagini')!
  expect(voce.get('.ms').text()).toBe('photo_library')
  expect(voce.attributes('aria-current')).toBe('page')
})

test('Indietro chiude Immagini', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Immagini')
  pressBack()
  await nextTick()
  expect(stack()).toEqual([])
})

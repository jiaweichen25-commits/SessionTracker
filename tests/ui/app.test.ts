/**
 * Prima prova dell'interfaccia (Task 1 del piano, "Progetto, token e guscio").
 * L'app intera si monta sui dati di esempio e la barra in alto mostra il titolo "Oggi".
 */

import { enableAutoUnmount } from '@vue/test-utils'
import { mountApp } from './helpers'

// Dopo ogni test smonta l'app, così il test seguente parte da zero.
enableAutoUnmount(afterEach)

test('mostra il titolo Oggi', async () => {
  const { wrapper } = await mountApp()
  expect(wrapper.get('h1').text()).toBe('Oggi')
})

/**
 * Prima prova dell'interfaccia (Task 1 del piano, "Progetto, token e guscio").
 * L'app intera si monta sui dati di esempio e la barra in alto mostra la data di oggi, "Mercoledì 9".
 */

import { enableAutoUnmount } from '@vue/test-utils'
import { mountApp } from './helpers'

// Dopo ogni test smonta l'app, così il test seguente parte da zero.
enableAutoUnmount(afterEach)

test('mostra come titolo la data di oggi', async () => {
  const { wrapper } = await mountApp()
  expect(wrapper.get('h1').text()).toBe('Mercoledì 9')
})

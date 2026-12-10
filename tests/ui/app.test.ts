import { enableAutoUnmount } from '@vue/test-utils'
import { mountApp } from './helpers'

enableAutoUnmount(afterEach)

test('mostra il titolo Oggi', async () => {
  const { wrapper } = await mountApp()
  expect(wrapper.get('h1').text()).toBe('Oggi')
})

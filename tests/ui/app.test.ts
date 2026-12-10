import { mount } from '@vue/test-utils'
import App from '../../src/App.vue'

test('mostra il titolo Oggi', () => {
  expect(mount(App).get('h1').text()).toBe('Oggi')
})

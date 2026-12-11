/**
 * L'animazione delle righe (src/ui/useFlip.ts): quando una lista cambia, le righe nuove lampeggiano e vengono mostrate.
 * Al primo caricamento, invece, nessuna riga è "nuova": aprendo Più avanti, Note o Cestino non deve lampeggiare tutto
 * né saltare in fondo alla lista.
 */
import { defineComponent, h, nextTick, shallowRef, useTemplateRef } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { useFlip } from '../../src/ui/useFlip'

enableAutoUnmount(afterEach)

/** Una lista minima che usa useFlip; `rows` parte da null come i risultati del database ancora in arrivo. */
function mountList() {
  const rows = shallowRef<string[] | null>(null)
  const List = defineComponent({
    setup() {
      const root = useTemplateRef<HTMLElement>('root')
      useFlip(root, rows)
      return () => h('ul', { ref: 'root' }, (rows.value ?? []).map(id => h('li', { key: id, 'data-id': id }, id)))
    },
  })
  return { wrapper: mount(List, { attachTo: document.body }), rows }
}

test('al primo caricamento nessuna riga lampeggia; dopo, solo quella nuova', async () => {
  const { wrapper, rows } = mountList()
  rows.value = ['a', 'b', 'c']
  await nextTick()
  expect(wrapper.findAll('li.flash')).toHaveLength(0)
  rows.value = ['a', 'b', 'c', 'd']
  await nextTick()
  expect(wrapper.findAll('li.flash').map(li => li.text())).toEqual(['d'])
})

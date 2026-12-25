/**
 * Un'icona dell'app (src/ui/components/AppIcon.vue): un glifo di Material Symbols, oppure uno dei disegni fatti per SessionTracker,
 * che si comporta allo stesso modo: stessa classe, grande quanto il carattere, pieno quando la voce del menù è attiva.
 */
import { mount } from '@vue/test-utils'
import AppIcon from '../../src/ui/components/AppIcon.vue'

test('un nome di Material Symbols resta un glifo', () => {
  const icon = mount(AppIcon, { props: { name: 'image' } })
  expect(icon.get('.ms').text()).toBe('image')
  expect(icon.find('svg').exists()).toBe(false)
  expect(icon.attributes('aria-hidden')).toBe('true')
})

test('«audio» è un disegno, grande quanto il carattere e nascosto allo screen reader', () => {
  const icon = mount(AppIcon, { props: { name: 'audio' } })
  expect(icon.element.tagName.toLowerCase()).toBe('svg')
  expect(icon.classes()).toContain('ms')
  expect(icon.attributes()).toMatchObject({ width: '1em', height: '1em', 'aria-hidden': 'true' })
  expect(icon.text()).toBe('')
})

test('piena quando la voce è attiva, a linee altrimenti', () => {
  expect(mount(AppIcon, { props: { name: 'audio', filled: true } }).get('path').attributes('fill')).toBe('currentColor')
  expect(mount(AppIcon, { props: { name: 'audio' } }).get('path').attributes('fill')).toBe('none')
})

test('Video: angoli e cerchio sono sempre linee, il pallino è sempre pieno', () => {
  for (const filled of [false, true]) {
    const icon = mount(AppIcon, { props: { name: 'video', filled } })
    expect(icon.element.tagName.toLowerCase()).toBe('svg')
    expect(icon.attributes('data-icon')).toBe('video')
    const fills = icon.findAll('path').map(p => p.attributes('fill'))
    expect(fills.filter(f => f === 'currentColor')).toHaveLength(1)
    expect(icon.get('path[fill="currentColor"]').attributes('stroke')).toBe('none')
    // il colore è quello del testo, come per tutte le icone: niente rosso
    expect(icon.attributes('stroke')).toBe('currentColor')
  }
})

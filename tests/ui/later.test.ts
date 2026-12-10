import { nextTick } from 'vue'
import { enableAutoUnmount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putTask } from '../db/helpers'
import { mountApp, pressBack } from './helpers'

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
})

const later = (w: VueWrapper) => w.get('section[aria-label="Più avanti"]')
const laterTitles = (w: VueWrapper) => later(w).findAll('.row .headline').map(h => h.text())
const laterRow = (w: VueWrapper, text: string) => later(w).findAll('.row').find(r => r.get('.headline').text() === text) as DOMWrapper<HTMLElement>
const dayTitles = (w: VueWrapper) => w.findAll('section[aria-label="Giornata"] .open-list .row .headline').map(h => h.text())

async function openLater(w: VueWrapper) {
  await w.get('[aria-label^="Apri il menù"]').trigger('click')
  await w.findAll('.nav-item').find(i => i.text().includes('Più avanti'))!.trigger('click')
  await nextTick()
}

test('gruppi per categoria con il conteggio, scadenza più vicina in alto e "Senza scadenza" in fondo', async () => {
  const { wrapper } = await mountApp()
  await openLater(wrapper)
  expect(useLayers().stack.value).toEqual(['later'])
  expect(later(wrapper).get('h1').text()).toBe('Più avanti')
  expect(later(wrapper).get('.topbar .icon-btn').attributes('aria-label')).toBe('Indietro')
  await vi.waitFor(() => expect(later(wrapper).findAll('.subhead')).toHaveLength(3))
  expect(later(wrapper).findAll('.subhead').map(h => `${h.element.firstChild?.nextSibling?.textContent} ${h.get('.count').text()}`)).toEqual([
    'Studio 3', 'Progetti 2', 'Distrazioni 2',
  ])
  expect(laterTitles(wrapper)).toEqual([
    "Iscrizione all'esame di inglese", 'Tesina di fine anno', 'Ripasso per Basi di dati',
    'ProgettoArcieri2: versione 1.0', 'Portfolio su GitHub',
    'Finire la serie Arcane', 'Zelda al 100%',
  ])
  const iscrizione = laterRow(wrapper, "Iscrizione all'esame di inglese")
  expect(iscrizione.text()).toContain('Entro dom 13')
  expect(iscrizione.find('.warn').exists()).toBe(false)
  expect(laterRow(wrapper, 'Portfolio su GitHub').get('.supporting').text()).toBe('Senza scadenza')
  expect(later(wrapper).get('.fab').attributes('aria-label')).toBe('Nuova task in Più avanti')
})

test('una scadenza entro 2 giorni ha il tono di avviso anche qui', async () => {
  const { wrapper } = await mountApp(async db => {
    await putTask(db, 'Consegna modulo', { location: 'later', due: '2026-12-11' })
  })
  await openLater(wrapper)
  await vi.waitFor(() => expect(laterRow(wrapper, 'Consegna modulo').get('.meta.warn').text()).toContain('Entro ven 11'))
  expect(later(wrapper).get('.subhead').text()).toContain('Senza categoria')
})

test('In oggi porta la task in fondo a oggi con la snackbar, e Annulla la riporta qui', async () => {
  const { wrapper } = await mountApp()
  await openLater(wrapper)
  await vi.waitFor(() => expect(laterTitles(wrapper)).toContain('Tesina di fine anno'))
  const bring = laterRow(wrapper, 'Tesina di fine anno').get('.btn.tonal')
  expect(bring.text()).toBe('In oggi')
  expect(bring.attributes('aria-label')).toBe('Porta in oggi: Tesina di fine anno')
  await bring.trigger('click')
  await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Portata in oggi'))
  await vi.waitFor(() => expect(laterTitles(wrapper)).not.toContain('Tesina di fine anno'))
  await vi.waitFor(() => expect(dayTitles(wrapper).at(-1)).toBe('Tesina di fine anno'))
  await wrapper.get('.snack-action').trigger('click')
  await vi.waitFor(() => expect(laterTitles(wrapper)).toContain('Tesina di fine anno'))
  expect(dayTitles(wrapper)).not.toContain('Tesina di fine anno')
})

test('toccando una riga si apre Modifica task con Porta in oggi; Indietro torna alla giornata', async () => {
  const { wrapper } = await mountApp()
  await openLater(wrapper)
  await vi.waitFor(() => expect(laterTitles(wrapper)).toContain('Zelda al 100%'))
  await laterRow(wrapper, 'Zelda al 100%').get('.row-main').trigger('click')
  expect(useLayers().stack.value).toEqual(['later', 'sheet'])
  expect(wrapper.get('.sheet h2').text()).toBe('Modifica task')
  await vi.waitFor(() => expect(wrapper.get('.sheet .act').text()).toContain('Porta in oggi'))
  pressBack()
  pressBack()
  await nextTick()
  expect(useLayers().stack.value).toEqual([])
  expect(wrapper.find('section[aria-label="Più avanti"]').exists()).toBe(false)
})

test('il FAB apre Nuova task in Più avanti e la task finisce nel suo gruppo', async () => {
  const { wrapper } = await mountApp()
  await openLater(wrapper)
  await later(wrapper).get('.fab').trigger('click')
  expect(wrapper.get('.sheet h2').text()).toBe('Nuova task in Più avanti')
  const input = wrapper.get('.sheet .field input')
  await input.setValue('Rinnovare la tessera')
  await input.trigger('keydown', { key: 'Enter' })
  await vi.waitFor(() => expect(laterTitles(wrapper).at(-1)).toBe('Rinnovare la tessera'))
  expect(later(wrapper).findAll('.subhead').at(-1)!.text()).toContain('Senza categoria')
})

test('stato vuoto', async () => {
  const { wrapper } = await mountApp(async () => {})
  await openLater(wrapper)
  await vi.waitFor(() => expect(later(wrapper).find('.empty h2').exists()).toBe(true))
  expect(later(wrapper).get('.empty h2').text()).toBe('Niente in programma')
  expect(later(wrapper).get('.empty p').text()).toBe(
    'Qui stanno le cose da fare più avanti, divise per categoria. Quando è il momento, le porti in oggi.',
  )
})

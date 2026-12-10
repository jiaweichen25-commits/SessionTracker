import { nextTick } from 'vue'
import { enableAutoUnmount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { useTaskSheet } from '../../src/ui/taskSheet'
import { mountApp, pressBack } from './helpers'

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
})

const rows = (w: VueWrapper, list?: 'open' | 'done') => w.findAll(list ? `.${list}-list .row` : '.row')
const titles = (w: VueWrapper, list?: 'open' | 'done') => rows(w, list).map(r => r.get('.headline').text())
const rowOf = (w: VueWrapper, text: string) => rows(w).find(r => r.get('.headline').text() === text) as DOMWrapper<HTMLElement>
const loaded = (w: VueWrapper) => vi.waitFor(() => expect(rows(w).length).toBeGreaterThan(0))
const sheet = (w: VueWrapper) => w.get('.sheet')
const chip = (w: VueWrapper, text: string) => sheet(w).findAll('.chip').find(c => c.text().includes(text)) as DOMWrapper<HTMLElement>
const button = (w: { findAll(selector: string): DOMWrapper<Element>[] }, text: string) => w.findAll('button').find(b => b.text() === text) as DOMWrapper<HTMLElement>
const actions = (w: VueWrapper) => sheet(w).findAll('.act').map(a => a.text().replace(/^\S+?(?=[A-Z])/, ''))
const stack = () => useLayers().stack.value

async function openNew(w: VueWrapper) {
  await w.get('.fab').trigger('click')
  await nextTick()
}

test('Salva è disabilitato col titolo vuoto e si abilita scrivendo; Invio salva in fondo alle da fare', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  await openNew(wrapper)
  expect(stack()).toEqual(['sheet'])
  expect(sheet(wrapper).get('h2').text()).toBe('Nuova task')
  expect(sheet(wrapper).get('.field span').text()).toBe('Titolo')
  expect(sheet(wrapper).findAll('.label').map(l => l.text())).toEqual(['Categoria', 'Scadenza'])
  const save = button(sheet(wrapper), 'Salva')
  expect(save.attributes('disabled')).toBeDefined()
  const input = sheet(wrapper).get('.field input')
  await input.setValue('   ')
  expect(save.attributes('disabled')).toBeDefined()
  await input.setValue('Leggere un capitolo')
  expect(save.attributes('disabled')).toBeUndefined()
  await input.trigger('keydown', { key: 'Enter' })
  await vi.waitFor(() => expect(titles(wrapper, 'open').at(-1)).toBe('Leggere un capitolo'))
  expect(stack()).toEqual([])
})

test('salvare con Progetti e Domani crea la task con quella categoria e scadenza', async () => {
  const { wrapper, repo } = await mountApp()
  await loaded(wrapper)
  await openNew(wrapper)
  await vi.waitFor(() =>
    expect(sheet(wrapper).findAll('.chip').map(c => c.text().replace(/^check|^add|^calendar_month/, ''))).toEqual([
      'Studio', 'Progetti', 'Distrazioni', 'Nuova', 'Domani', 'Lun 14', 'Scegli data',
    ]),
  )
  await sheet(wrapper).get('.field input').setValue('Commit del sito')
  await chip(wrapper, 'Progetti').trigger('click')
  await chip(wrapper, 'Domani').trigger('click')
  expect(chip(wrapper, 'Progetti').attributes('aria-pressed')).toBe('true')
  expect(chip(wrapper, 'Domani').attributes('aria-pressed')).toBe('true')
  await button(sheet(wrapper), 'Salva').trigger('click')
  const progetti = (await repo.categories()).find(c => c.name === 'Progetti')!
  await vi.waitFor(async () => {
    const [view] = (await repo.dayEntries('2026-12-09')).filter(v => v.task.title === 'Commit del sito')
    expect(view.task).toMatchObject({ categoryId: progetti.id, due: '2026-12-10', location: 'day' })
  })
})

test('Nuova → Sport → Aggiungi crea la categoria col colore 4 e la seleziona', async () => {
  const { wrapper, repo } = await mountApp()
  await loaded(wrapper)
  await openNew(wrapper)
  await chip(wrapper, 'Nuova').trigger('click')
  const name = sheet(wrapper).get('.newcat input')
  expect(name.attributes('placeholder')).toBe('Nome della categoria')
  await name.setValue('Sport')
  await button(sheet(wrapper), 'Aggiungi').trigger('click')
  await vi.waitFor(() => expect(chip(wrapper, 'Sport')?.attributes('aria-pressed')).toBe('true'))
  expect((await repo.categories()).find(c => c.name === 'Sport')?.colorIndex).toBe(4)
})

test('selettore di data: settimana da lunedì, giorni passati disabilitati, OK solo dopo una scelta', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  await openNew(wrapper)
  await chip(wrapper, 'Scegli data').trigger('click')
  expect(stack()).toEqual(['sheet', 'dialog'])
  const dp = wrapper.get('.dp')
  expect(dp.get('.dp-sup').text()).toBe('Scegli la scadenza')
  expect(dp.findAll('.dp-wd').map(w => w.text())).toEqual(['L', 'M', 'M', 'G', 'V', 'S', 'D'])
  expect(dp.get('[data-k="2026-12-08"]').attributes('disabled')).toBeDefined()
  expect(dp.get('[data-k="2026-12-18"]').attributes('disabled')).toBeUndefined()
  const ok = button(dp, 'OK')
  expect(ok.attributes('disabled')).toBeDefined()
  await dp.get('[data-k="2026-12-18"]').trigger('click')
  expect(dp.get('.dp-sel').text()).toBe('Ven 18 dic')
  expect(ok.attributes('disabled')).toBeUndefined()
  await ok.trigger('click')
  expect(stack()).toEqual(['sheet'])
  expect(chip(wrapper, 'Entro 18 dic').attributes('aria-pressed')).toBe('true')
})

test('Indietro chiude prima il selettore, poi il pannello', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  await openNew(wrapper)
  await chip(wrapper, 'Scegli data').trigger('click')
  pressBack()
  await nextTick()
  expect(stack()).toEqual(['sheet'])
  pressBack()
  await nextTick()
  expect(stack()).toEqual([])
})

test('titoli del pannello per un giorno passato e per Più avanti', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  await wrapper.findAll('[role=tab]')[1].trigger('click')
  await openNew(wrapper)
  expect(sheet(wrapper).get('h2').text()).toBe('Nuova task per martedì 8')
  useLayers().closeAll()
  useTaskSheet().open({ mode: 'new', dest: 'later', date: '2026-12-09', taskId: null })
  await nextTick()
  expect(sheet(wrapper).get('h2').text()).toBe('Nuova task in Più avanti')
})

test('modifica: il titolo cambia; Elimina mostra Task eliminata e Annulla la riporta', async () => {
  const { wrapper } = await mountApp()
  await loaded(wrapper)
  await rowOf(wrapper, 'Slide di storia, cap. 4').get('.row-main').trigger('click')
  expect(sheet(wrapper).get('h2').text()).toBe('Modifica task')
  await vi.waitFor(() => expect((sheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Slide di storia, cap. 4'))
  expect(actions(wrapper)).toEqual(['Rimanda a Più avanti', 'Elimina'])
  await sheet(wrapper).get('.field input').setValue('Slide di storia, cap. 5')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(() => expect(titles(wrapper)).toContain('Slide di storia, cap. 5'))

  await rowOf(wrapper, 'Slide di storia, cap. 5').get('.row-main').trigger('click')
  await sheet(wrapper).findAll('.act')[1].trigger('click')
  await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Task eliminata'))
  expect(stack()).toEqual([])
  await vi.waitFor(() => expect(titles(wrapper)).not.toContain('Slide di storia, cap. 5'))
  await wrapper.get('.snack-action').trigger('click')
  await vi.waitFor(() => expect(titles(wrapper)).toContain('Slide di storia, cap. 5'))
})

test('Rimanda a Più avanti sposta la task, con Annulla', async () => {
  const { wrapper, repo } = await mountApp()
  await loaded(wrapper)
  await rowOf(wrapper, 'Finire il video su Rust').get('.row-main').trigger('click')
  await sheet(wrapper).findAll('.act')[0].trigger('click')
  await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Spostata in Più avanti'))
  await vi.waitFor(() => expect(titles(wrapper)).not.toContain('Finire il video su Rust'))
  expect((await repo.laterTasks()).map(t => t.title)).toContain('Finire il video su Rust')
  await wrapper.get('.snack-action').trigger('click')
  await vi.waitFor(() => expect(titles(wrapper)).toContain('Finire il video su Rust'))
})

test('da Più avanti: Porta in oggi ed Elimina; Porta in oggi mostra Portata in oggi', async () => {
  const { wrapper, repo } = await mountApp()
  await loaded(wrapper)
  const tesina = (await repo.laterTasks()).find(t => t.title === 'Tesina di fine anno')!
  useTaskSheet().open({ mode: 'edit', dest: 'later', date: '2026-12-09', taskId: tesina.id })
  await vi.waitFor(() => expect(actions(wrapper)).toEqual(['Porta in oggi', 'Elimina']))
  await sheet(wrapper).findAll('.act')[0].trigger('click')
  await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Portata in oggi'))
  await vi.waitFor(() => expect(titles(wrapper, 'open').at(-1)).toBe('Tesina di fine anno'))
})

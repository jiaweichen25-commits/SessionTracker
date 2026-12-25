/**
 * Il pannello della categoria sopra il pannello della task (spec note-categorie-icone §7.2): «Nuova» chiede nome,
 * colore (obbligatorio) e forma; la pressione lunga su un chip apre la modifica, con Elimina. Indietro chiude prima
 * il pannello della categoria. Review Focus 1 (categoria scelta ed eliminata) e 2 (dito che si sposta).
 */

import { nextTick } from 'vue'
import { enableAutoUnmount } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { button, categorySheet, chip, dialog, longPress, mountApp, openNew, pressBack, sheet, stack } from './helpers'

// Dopo ogni test: smonta l'app e chiude livelli e snackbar, che restano condivisi da un test all'altro.
enableAutoUnmount(afterEach)
afterEach(() => {
  vi.useRealTimers()
  useLayers().closeAll()
  useSnackbar().hide()
})

test('Nuova: nome, colore obbligatorio e forma; la categoria creata è già scelta', async () => {
  const { wrapper, repo } = await mountApp()
  await openNew(wrapper)
  await sheet(wrapper).get('.field input').setValue('Allenamento')
  await vi.waitFor(() => expect(chip(wrapper, 'Nuova')).toBeTruthy())
  await chip(wrapper, 'Nuova').trigger('click')
  expect(stack()).toEqual(['sheet', 'categorySheet'])
  const cat = categorySheet(wrapper)
  expect(cat.get('h2').text()).toBe('Nuova categoria')
  await cat.get('.field input').setValue('Sport')
  // senza colore non si salva: nessun colore è scelto all'inizio
  expect(button(cat, 'Salva').attributes('disabled')).toBeDefined()
  expect(cat.findAll('.swatch[aria-checked="true"]')).toHaveLength(0)
  // la forma parte dalla stella
  expect(cat.find('[role="radio"][aria-checked="true"][aria-label="Stella"]').exists()).toBe(true)
  await cat.get('.swatch[data-color="12"]').trigger('click')
  await cat.get('[role="radio"][aria-label="Rombo"]').trigger('click')
  await button(cat, 'Salva').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['sheet']))
  await vi.waitFor(() => expect(chip(wrapper, 'Sport')?.attributes('aria-pressed')).toBe('true'))
  // il titolo scritto prima è ancora lì
  expect((sheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Allenamento')
  expect((await repo.categories('task')).at(-1)).toMatchObject({ name: 'Sport', colorIndex: 12, shape: 'diamond', kind: 'task' })
})

test('si scelgono 12 colori e 7 forme; quelli tolti non ci sono', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Nuova')).toBeTruthy())
  await chip(wrapper, 'Nuova').trigger('click')
  const labels = (selector: string) => categorySheet(wrapper).findAll(selector).map(b => b.attributes('aria-label'))
  expect(labels('.swatch')).toEqual(['Verde', 'Lime', 'Verde acqua', 'Ciano', 'Blu', 'Indaco', 'Viola', 'Fucsia', 'Rosa', 'Arancione', 'Grigio', 'Nero'])
  expect(labels('.shape')).toEqual(['Stella', 'Esagono', 'Rombo', 'Cuore', 'Mezzaluna', 'Semicerchio', 'Fulmine'])
})

test('una categoria con una forma e un colore tolti li tiene, anche salvando un nome nuovo', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addCategory({ name: 'Vecchia', kind: 'task', colorIndex: 6, shape: 'triangle' })
  await openNew(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Vecchia')).toBeTruthy())
  expect(chip(wrapper, 'Vecchia').get('.mark').attributes('data-shape')).toBe('triangle')
  await longPress(chip(wrapper, 'Vecchia'))
  const cat = categorySheet(wrapper)
  await vi.waitFor(() => expect((cat.get('.field input').element as HTMLInputElement).value).toBe('Vecchia'))
  expect(cat.findAll('[role="radio"][aria-checked="true"]')).toHaveLength(0)
  await cat.get('.field input').setValue('Rinominata')
  await button(cat, 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.categories('task')).at(-1)).toMatchObject({ name: 'Rinominata', colorIndex: 6, shape: 'triangle' }))
})

test('pressione lunga: modifica sopra il pannello; Indietro chiude prima quello della categoria', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Studio')).toBeTruthy())
  await longPress(chip(wrapper, 'Studio'))
  expect(stack()).toEqual(['sheet', 'categorySheet'])
  expect(categorySheet(wrapper).get('h2').text()).toBe('Modifica categoria')
  // la pressione lunga non ha scelto Studio
  expect(chip(wrapper, 'Studio').attributes('aria-pressed')).toBe('false')
  pressBack()
  await nextTick()
  expect(stack()).toEqual(['sheet'])
})

test('modifica di nome, colore e forma: il chip cambia subito', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Studio')).toBeTruthy())
  await longPress(chip(wrapper, 'Studio'))
  const cat = categorySheet(wrapper)
  // il pannello carica la categoria dal database
  await vi.waitFor(() => expect((cat.get('.field input').element as HTMLInputElement).value).toBe('Studio'))
  expect(cat.get('.swatch[aria-checked="true"]').attributes('data-color')).toBe('1')
  await cat.get('.field input').setValue('Scuola')
  await cat.get('.swatch[data-color="5"]').trigger('click')
  await cat.get('[role="radio"][aria-label="Esagono"]').trigger('click')
  await button(cat, 'Salva').trigger('click')
  await vi.waitFor(() => expect(chip(wrapper, 'Scuola')).toBeTruthy())
  const mark = chip(wrapper, 'Scuola').get('.mark')
  expect(mark.attributes('data-shape')).toBe('hexagon')
  expect(mark.attributes('style')).toContain('var(--cat-5)')
  expect(stack()).toEqual(['sheet'])
})

test('pressione con il dito che si sposta: niente pannello, nessuna scelta (Review Focus 2)', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Studio')).toBeTruthy())
  const studio = chip(wrapper, 'Studio')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await studio.trigger('pointerdown', { clientX: 10, clientY: 10 })
  await studio.trigger('pointermove', { clientX: 40, clientY: 10 })
  vi.advanceTimersByTime(600)
  vi.useRealTimers()
  // il dito si è spostato: è uno scorrimento della fila, e il browser non manda il clic
  await studio.trigger('pointerup', { clientX: 40, clientY: 10 })
  await nextTick()
  expect(stack()).toEqual(['sheet'])
  expect(chip(wrapper, 'Studio').attributes('aria-pressed')).toBe('false')
})

test('eliminare la categoria scelta: il chip sparisce e la task si salva senza categoria (Review Focus 1)', async () => {
  const { wrapper, repo } = await mountApp()
  await openNew(wrapper)
  await sheet(wrapper).get('.field input').setValue('Corsa')
  await vi.waitFor(() => expect(chip(wrapper, 'Progetti')).toBeTruthy())
  await chip(wrapper, 'Progetti').trigger('click')
  expect(chip(wrapper, 'Progetti').attributes('aria-pressed')).toBe('true')
  await longPress(chip(wrapper, 'Progetti'))
  await vi.waitFor(() => expect((categorySheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Progetti'))
  await categorySheet(wrapper).get('.act.danger').trigger('click')
  expect(stack()).toEqual(['sheet', 'categorySheet', 'dialog'])
  expect(dialog(wrapper).get('p').text()).toBe('Eliminare la categoria «Progetti»? Le sue task restano, senza categoria.')
  await button(dialog(wrapper), 'Elimina').trigger('click')
  await vi.waitFor(() => expect(chip(wrapper, 'Progetti')).toBeUndefined())
  expect(stack()).toEqual(['sheet'])
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => {
    const [view] = (await repo.dayEntries('2026-12-09')).filter(v => v.task.title === 'Corsa')
    expect(view.task.categoryId).toBeNull()
  })
})

test('la riga di aiuto sotto i chip', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await vi.waitFor(() => expect(sheet(wrapper).find('.chips-hint').exists()).toBe(true))
  expect(sheet(wrapper).get('.chips-hint').text()).toBe('Tieni premuta una categoria per modificarla.')
})

test('tra il pannello della task e quello della categoria c\'è un velo; toccarlo chiude solo il pannello della categoria', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Nuova')).toBeTruthy())
  expect(wrapper.get('.cat-scrim').classes()).not.toContain('show')
  await chip(wrapper, 'Nuova').trigger('click')
  expect(wrapper.get('.cat-scrim').classes()).toContain('show')
  await wrapper.get('.cat-scrim').trigger('click')
  expect(stack()).toEqual(['sheet'])
})

test('un tocco sul velo mentre il pannello della categoria sta scendendo non chiude il pannello della task', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await sheet(wrapper).get('.field input').setValue('Allenamento')
  await vi.waitFor(() => expect(chip(wrapper, 'Nuova')).toBeTruthy())
  await chip(wrapper, 'Nuova').trigger('click')
  await button(categorySheet(wrapper), 'Annulla').trigger('click')
  expect(stack()).toEqual(['sheet'])
  // il velo sta ancora sfumando: un tocco lì non deve chiudere il pannello della task (e quello che c'è scritto)
  await wrapper.get('.cat-scrim').trigger('click')
  expect(stack()).toEqual(['sheet'])
})

test('doppio tocco su Salva di una categoria nuova: una sola categoria', async () => {
  const { wrapper, repo } = await mountApp()
  await openNew(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Nuova')).toBeTruthy())
  await chip(wrapper, 'Nuova').trigger('click')
  const cat = categorySheet(wrapper)
  await cat.get('.field input').setValue('Sport')
  await cat.get('.swatch[data-color="9"]').trigger('click')
  const save = button(cat, 'Salva')
  await Promise.all([save.trigger('click'), save.trigger('click')])
  await vi.waitFor(() => expect(stack()).toEqual(['sheet']))
  await new Promise(resolve => setTimeout(resolve, 50))
  expect((await repo.categories('task')).filter(c => c.name === 'Sport')).toHaveLength(1)
})


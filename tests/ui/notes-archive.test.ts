/**
 * Schermate Note e Archivio (Task 12 del piano; spec §7.7 e §7.9).
 * Note: una nota nuova compare in alto con la sua data, si modifica, eliminata va nel Cestino e Annulla la riporta; stato vuoto.
 * Archivio: le giornate più vecchie delle tab con i conteggi, l'apertura in sola lettura e lo stato vuoto.
 */

import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import type { SessionDb } from '../../src/db/schema'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putEntry, putTask } from '../db/helpers'
import { mountApp, pressBack } from './helpers'

// Dopo ogni test: smonta l'app e chiude livelli e snackbar, che restano condivisi da un test all'altro.
enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
})

// La schermata con quell'aria-label (per esempio "Note" o "Archivio").
const screen = (w: VueWrapper, label: string) => w.get(`section[aria-label="${label}"]`)
// I livelli aperti, dal più basso al più alto.
const stack = () => useLayers().stack.value

/** Apre una voce del menù laterale, cercandola per nome (il primo testo della voce, senza la scritta sotto). */
async function openFromMenu(w: VueWrapper, label: string) {
  await w.get('[aria-label^="Apri il menù"]').trigger('click')
  await w.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === label)!.trigger('click')
  await nextTick()
}

/** Scrive una nota direttamente nel database, con la data di creazione scelta (in ms). */
async function putNote(db: SessionDb, text: string, createdAt: number) {
  await db.notes.add({ id: crypto.randomUUID(), title: '', text, categoryId: null, reserved: false, createdAt, updatedAt: createdAt, deletedAt: null })
}

describe('Note', () => {
  // Le righe della schermata Note.
  const notes = (w: VueWrapper) => screen(w, 'Note').findAll('.row')
  // I testi delle note, in ordine.
  const noteTexts = (w: VueWrapper) => notes(w).map(r => r.get('.headline').text())

  test('una nota nuova compare in alto con la sua data; quelle di altri anni mostrano l\'anno', async () => {
    // Due note: una del 1° dicembre di quest'anno e una del 2025.
    const { wrapper } = await mountApp(async db => {
      await putNote(db, 'Portare la chiavetta', +new Date(2026, 11, 1, 9))
      await putNote(db, 'Idea per la tesina', +new Date(2025, 10, 20, 8))
    })
    await openFromMenu(wrapper, 'Note')
    expect(stack()).toEqual(['notes'])
    expect(screen(wrapper, 'Note').get('h1').text()).toBe('Note')
    // Le note arrivano dal database dopo l'apertura: vi.waitFor ripete il controllo finché passa.
    await vi.waitFor(() => expect(noteTexts(wrapper)).toEqual(['Portare la chiavetta', 'Idea per la tesina']))
    const fab = screen(wrapper, 'Note').get('.fab')
    expect(fab.attributes('aria-label')).toBe('Nuova nota')
    await fab.trigger('click')
    expect(wrapper.get('.sheet h2').text()).toBe('Nuova nota')
    expect(wrapper.findAll('.sheet .field span').map(x => x.text())).toContain('Nota')
    const save = wrapper.findAll('.sheet button').find(b => b.text() === 'Salva')!
    expect(save.attributes('disabled')).toBeDefined()
    await wrapper.get('.sheet .field textarea').setValue('Chiedere al prof la data della verifica')
    await save.trigger('click')
    await vi.waitFor(() => expect(noteTexts(wrapper)[0]).toBe('Chiedere al prof la data della verifica'))
    expect(notes(wrapper).map(r => r.get('.supporting').text())).toEqual(['mer 9 dic', 'mar 1 dic', 'gio 20 nov 2025'])
    expect(stack()).toEqual(['notes'])
  })

  test('modifica ed eliminazione: Nota eliminata va nel Cestino e Annulla la riporta', async () => {
    const { wrapper, repo } = await mountApp(async db => putNote(db, 'Portare la chiavetta', +new Date(2026, 11, 1, 9)))
    await openFromMenu(wrapper, 'Note')
    await vi.waitFor(() => expect(noteTexts(wrapper)).toEqual(['Portare la chiavetta']))
    await notes(wrapper)[0].get('.row-main').trigger('click')
    expect(wrapper.get('.sheet h2').text()).toBe('Modifica nota')
    const field = wrapper.get('.sheet .field textarea')
    // Il pannello carica il testo della nota dal database.
    await vi.waitFor(() => expect((field.element as HTMLTextAreaElement).value).toBe('Portare la chiavetta'))
    await field.setValue('Portare la chiavetta USB')
    await wrapper.findAll('.sheet button').find(b => b.text() === 'Salva')!.trigger('click')
    await vi.waitFor(() => expect(noteTexts(wrapper)).toEqual(['Portare la chiavetta USB']))

    // Elimina dal pannello: compare la snackbar, la nota sparisce e finisce nel Cestino.
    await notes(wrapper)[0].get('.row-main').trigger('click')
    await wrapper.get('.sheet .act.danger').trigger('click')
    await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Nota eliminata'))
    await vi.waitFor(() => expect(noteTexts(wrapper)).toEqual([]))
    expect((await repo.trash()).map(i => [i.kind, i.label])).toEqual([['note', 'Portare la chiavetta USB']])
    await wrapper.get('.snack-action').trigger('click')
    await vi.waitFor(() => expect(noteTexts(wrapper)).toEqual(['Portare la chiavetta USB']))
  })

  test('stato vuoto', async () => {
    // Nessun dato di esempio.
    const { wrapper } = await mountApp(async () => {})
    await openFromMenu(wrapper, 'Note')
    await vi.waitFor(() => expect(screen(wrapper, 'Note').find('.empty h2').exists()).toBe(true))
    expect(screen(wrapper, 'Note').get('.empty h2').text()).toBe('Nessuna nota')
    expect(screen(wrapper, 'Note').get('.empty p').text()).toBe('Scrivi qui brevi osservazioni: restano solo sul telefono.')
  })
})

describe('Archivio', () => {
  /**
   * Giornate più vecchie delle tab (oggi è il 9, quindi le tab vanno dal 7 al 9): il 5 dicembre con 3 fatte e 1 non fatta,
   * il 1° dicembre con 2 fatte. La voce del 7 dicembre è ancora nelle tab, quindi non finisce in Archivio.
   */
  async function fillArchive(db: SessionDb) {
    const titles = ['Quiz di fisica', 'Lettura cap. 2', 'Esercizi p. 80', 'Ripasso di inglese']
    const tasks = await Promise.all(titles.map(t => putTask(db, t)))
    for (const [i, t] of tasks.entries()) await putEntry(db, t, '2026-12-05', i < 3 ? { done: true, doneAt: 10 - i, position: i } : { position: i })
    await putEntry(db, tasks[0], '2026-12-01', { done: true, doneAt: 1 })
    await putEntry(db, tasks[1], '2026-12-01', { done: true, doneAt: 2 })
    await putEntry(db, tasks[3], '2026-12-07')
  }
  // Le righe dell'Archivio.
  const archiveRows = (w: VueWrapper) => screen(w, 'Archivio').findAll('.archive-list .row')

  test('elenca le giornate più vecchie delle tab, con fatte e non fatte', async () => {
    const { wrapper } = await mountApp(fillArchive)
    await openFromMenu(wrapper, 'Archivio')
    expect(screen(wrapper, 'Archivio').get('h1').text()).toBe('Archivio')
    await vi.waitFor(() => expect(archiveRows(wrapper)).toHaveLength(2))
    expect(archiveRows(wrapper).map(r => [r.get('.headline').text(), r.get('.supporting').text()])).toEqual([
      ['Sabato 5 dicembre', '3 fatte, 1 non fatta'],
      ['Martedì 1 dicembre', '2 fatte'],
    ])
  })

  test('una giornata archiviata si apre in sola lettura, e Indietro torna all\'elenco', async () => {
    const { wrapper } = await mountApp(fillArchive)
    await openFromMenu(wrapper, 'Archivio')
    await vi.waitFor(() => expect(archiveRows(wrapper)).toHaveLength(2))
    await archiveRows(wrapper)[0].get('.row-main').trigger('click')
    // La giornata aperta ha come aria-label il suo titolo.
    const day = () => screen(wrapper, 'Sabato 5 dicembre')
    expect(day().get('h1').text()).toBe('Sabato 5 dicembre')
    await vi.waitFor(() => expect(day().findAll('.row')).toHaveLength(4))
    // Sola lettura: caselle disattivate, righe che non si toccano, niente FAB.
    expect(day().findAll('.check').every(c => c.attributes('disabled') !== undefined)).toBe(true)
    expect(day().find('button.row-main').exists()).toBe(false)
    expect(day().find('.fab').exists()).toBe(false)
    pressBack()
    await nextTick()
    expect(stack()).toEqual(['archive'])
    expect(wrapper.find('section[aria-label="Sabato 5 dicembre"]').exists()).toBe(false)
  })

  test('stato vuoto', async () => {
    // Nessun dato di esempio.
    const { wrapper } = await mountApp(async () => {})
    await openFromMenu(wrapper, 'Archivio')
    await vi.waitFor(() => expect(screen(wrapper, 'Archivio').find('.empty h2').exists()).toBe(true))
    expect(screen(wrapper, 'Archivio').get('.empty h2').text()).toBe('Archivio vuoto')
    expect(screen(wrapper, 'Archivio').get('.empty p').text()).toBe('Qui finiscono le giornate più vecchie di quelle nelle tab.')
  })
})

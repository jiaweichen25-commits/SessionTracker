/**
 * Guscio dell'app (Task 8 del piano; spec §7.4, §7.6 e §7.11): menù laterale con le sue voci e la data dell'ultimo backup,
 * livelli che Indietro chiude dal più alto, pallino delle scadenze di Più avanti e snackbar con Annulla.
 * Controlla anche useLiveQuery, che segue il database e smette quando il componente viene smontato.
 */

import { defineComponent, h, nextTick } from 'vue'
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils'
import Snackbar from '../../src/ui/components/Snackbar.vue'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { useLiveQuery } from '../../src/ui/useLiveQuery'
import { freshRepo } from '../db/helpers'
import { mountApp, pressBack, settle } from './helpers'

// Dopo ogni test: smonta l'app, chiude livelli e snackbar (condivisi tra i test) e rimette i timer veri.
enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  vi.useRealTimers()
})

// Il pulsante del menù nella barra in alto.
const menuButton = (w: VueWrapper) => w.get('[aria-label^="Apri il menù"]')
// Vero se il menù laterale è aperto.
const drawerOpen = (w: VueWrapper) => w.get('nav.drawer').classes().includes('open')
/** Il nome di una voce del menù, senza la scritta che sta sotto ("Ultimo backup: …"). */
const navLabel = (item: { get(s: string): { element: Element } }) => item.get('.nav-label').element.firstChild?.textContent?.trim()
// La voce del menù con quel nome.
const navItem = (w: VueWrapper, label: string) => w.findAll('.nav-item').find(i => navLabel(i) === label)!

test('il menù si apre col pulsante e si chiude col velo grigio e con Indietro', async () => {
  const { wrapper } = await mountApp()
  expect(drawerOpen(wrapper)).toBe(false)
  await menuButton(wrapper).trigger('click')
  expect(drawerOpen(wrapper)).toBe(true)
  expect(wrapper.get('.scrim').classes()).toContain('show')
  await wrapper.get('.scrim').trigger('click')
  expect(drawerOpen(wrapper)).toBe(false)
  expect(wrapper.get('.scrim').classes()).not.toContain('show')
  await menuButton(wrapper).trigger('click')
  pressBack()
  await nextTick()
  expect(drawerOpen(wrapper)).toBe(false)
})

test('voci del menù in ordine, con la data dell\'ultimo backup sotto Esporta', async () => {
  const { wrapper } = await mountApp()
  expect(wrapper.findAll('.nav-item').map(navLabel)).toEqual(['Giornata', 'Più avanti', 'Note', 'Archivio', 'Leggere', 'Esporta', 'Impostazioni'])
  const backup = () => navItem(wrapper, 'Esporta').get('small')
  // Nei dati di esempio l'ultimo backup è di 3 giorni fa; la data arriva dal database, quindi vi.waitFor riprova finché c'è.
  await vi.waitFor(() => expect(backup().text()).toBe('Ultimo backup: 3 giorni fa'))
  expect(backup().classes()).not.toContain('stale')
})

test('senza backup la scritta è evidenziata, e si aggiorna dopo un backup', async () => {
  // Nessun dato di esempio, quindi nessun backup.
  const { wrapper, repo } = await mountApp(async () => {})
  const backup = () => navItem(wrapper, 'Esporta').get('small')
  // la risposta del database arriva dopo il montaggio: si aspetta la scritta vera
  await vi.waitFor(() => expect(backup().text()).toBe('Nessun backup ancora'))
  expect(backup().classes()).toContain('stale')
  // Un backup adesso: la scritta si aggiorna da sola.
  await repo.markBackup()
  await vi.waitFor(() => expect(backup().text()).toBe('Ultimo backup: oggi'))
  expect(backup().classes()).not.toContain('stale')
})

test('le voci del menù aprono la loro schermata e Giornata torna alla giornata', async () => {
  const { wrapper } = await mountApp()
  const layers = useLayers()
  await menuButton(wrapper).trigger('click')
  expect(navItem(wrapper, 'Giornata').attributes('aria-current')).toBe('page')
  await navItem(wrapper, 'Giornata').trigger('click')
  expect(layers.stack.value).toEqual([])
  await menuButton(wrapper).trigger('click')
  await navItem(wrapper, 'Note').trigger('click')
  expect(layers.stack.value).toEqual(['notes'])
  // Con Note aperta il pulsante del menù è coperto: il menù si riapre direttamente.
  layers.open('drawer')
  await nextTick()
  expect(navItem(wrapper, 'Note').classes()).toContain('active')
  await navItem(wrapper, 'Archivio').trigger('click')
  expect(layers.stack.value).toEqual(['archive'])
  layers.open('drawer')
  await nextTick()
  await navItem(wrapper, 'Giornata').trigger('click')
  expect(layers.stack.value).toEqual([])
})

test('con menù e pannello aperti, Indietro chiude solo il pannello', async () => {
  const { wrapper } = await mountApp()
  const layers = useLayers()
  layers.open('drawer')
  layers.open('sheet')
  await nextTick()
  pressBack()
  await nextTick()
  expect(layers.stack.value).toEqual(['drawer'])
  expect(drawerOpen(wrapper)).toBe(true)
  pressBack()
  await nextTick()
  expect(layers.stack.value).toEqual([])
  expect(drawerOpen(wrapper)).toBe(false)
})

test('il pallino segue le scadenze di Più avanti entro 7 giorni', async () => {
  const { wrapper, repo } = await mountApp()
  // nel campione "Iscrizione all'esame di inglese" scade il 13 dicembre, tra 4 giorni
  await vi.waitFor(() => expect(wrapper.find('.topbar .badge-dot').exists()).toBe(true))
  expect(navItem(wrapper, 'Più avanti').find('.badge-dot').exists()).toBe(true)
  expect(menuButton(wrapper).attributes('aria-label')).toBe('Apri il menù, una scadenza in Più avanti entro 7 giorni')
  const near = (await repo.laterTasks()).find(t => t.title === "Iscrizione all'esame di inglese")!
  await repo.updateTask(near.id, { due: '2026-12-17' }) // tra 8 giorni
  await vi.waitFor(() => expect(wrapper.findAll('.badge-dot')).toHaveLength(0))
  expect(menuButton(wrapper).attributes('aria-label')).toBe('Apri il menù')
})

test('snackbar: mostra il testo, Annulla chiama undo e la chiude; intanto il FAB sale', async () => {
  const { wrapper } = await mountApp()
  // undo finto, per vedere se Annulla lo chiama.
  const undo = vi.fn(async () => {})
  useSnackbar().show('Task eliminata', undo)
  await nextTick()
  const bar = wrapper.get('.snackbar')
  expect(bar.classes()).toContain('show')
  expect(bar.text()).toContain('Task eliminata')
  // La classe has-snack sull'app è quella che fa salire il FAB.
  expect(wrapper.classes()).toContain('has-snack')
  await bar.get('.snack-action').trigger('click')
  expect(undo).toHaveBeenCalledOnce()
  expect(bar.classes()).not.toContain('show')
  expect(wrapper.classes()).not.toContain('has-snack')
})

test('snackbar senza undo: niente Annulla, sparisce dopo 4500 ms', async () => {
  // Timer finti: i 4500 ms della snackbar si fanno passare a mano. Si monta solo la snackbar, senza l'app.
  vi.useFakeTimers()
  const bar = mount(Snackbar)
  useSnackbar().show('Spostata in Più avanti')
  await nextTick()
  expect(bar.classes()).toContain('show')
  expect(bar.find('.snack-action').exists()).toBe(false)
  vi.advanceTimersByTime(4499)
  await nextTick()
  expect(bar.classes()).toContain('show')
  vi.advanceTimersByTime(1)
  await nextTick()
  expect(bar.classes()).not.toContain('show')
})

test('useLiveQuery segue il database e smette all\'unmount', async () => {
  const { repo } = await freshRepo()
  // La query è spiata, per contare quante volte Dexie la riesegue.
  const query = vi.fn(() => repo.laterTasks())
  const Titles = defineComponent({
    setup() {
      const tasks = useLiveQuery(query, [])
      return () => h('p', tasks.value.map(t => t.title).join(','))
    },
  })
  const wrapper = mount(Titles)
  await repo.addTask({ title: 'A', categoryId: null, due: null, important: false }, 'later')
  await vi.waitFor(() => expect(wrapper.text()).toBe('A'))
  // Dopo lo smontaggio, un cambiamento nel database non deve più rieseguire la query.
  wrapper.unmount()
  const calls = query.mock.calls.length
  await repo.addTask({ title: 'B', categoryId: null, due: null, important: false }, 'later')
  // Non c'è nulla da aspettare: si lascia solo a Dexie il tempo di rispondere, se lo facesse.
  await settle()
  expect(query).toHaveBeenCalledTimes(calls)
})

test('nel menù, finché la data del backup non arriva, non compare "Nessun backup ancora"', async () => {
  const { wrapper } = await mountApp()
  const backup = () => navItem(wrapper, 'Esporta').get('small')
  expect(backup().text()).toBe('')
  expect(backup().classes()).not.toContain('stale')
  await vi.waitFor(() => expect(backup().text()).toBe('Ultimo backup: 3 giorni fa'))
})

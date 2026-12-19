/**
 * Importante, la categoria speciale delle task (spec 1.1 §7.3, §7.5): l'interruttore nel pannello, la campanella nella riga
 * della Giornata e di Più avanti, l'invito ad aggiungere la scadenza, il permesso delle notifiche e il dialog di
 * «Non disturbare», che compare una volta sola. Il modulo degli avvisi è finto.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putEntry, putTask } from '../db/helpers'
import { button, dialog, mountApp, openFromMenu, openNew, sheet } from './helpers'

// Gli avvisi finti: di base notifiche concesse e «Non disturbare» non autorizzato.
const env = vi.hoisted(() => ({
  notificationsAllowed: vi.fn(async () => true),
  requestNotifications: vi.fn(async () => true),
  dndAllowed: vi.fn(async () => false),
  openDndSettings: vi.fn(async () => {}),
}))
vi.mock('../../src/platform/reminders', () => ({
  IMPORTANT_CHANNEL: 'important',
  scheduleReminders: vi.fn(async () => {}),
  onReminderTapped: () => () => {},
  ensureChannel: vi.fn(async () => {}),
  openNotificationSettings: vi.fn(async () => {}),
  ...env,
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
  env.notificationsAllowed.mockResolvedValue(true)
  env.requestNotifications.mockResolvedValue(true)
  env.dndAllowed.mockResolvedValue(false)
})

const DND_TEXT = 'Per ricevere l\'avviso anche con Non disturbare, autorizza SessionTracker nelle Impostazioni di Android.'

// L'interruttore «Importante» del pannello.
const importantSwitch = (w: VueWrapper) => sheet(w).findAll('[role="switch"]').find(s => s.text().startsWith('Importante')) as DOMWrapper<HTMLElement>
// La riga della Giornata con quel titolo, e il testo delle sue parti della riga di supporto.
const rowOf = (w: VueWrapper, title: string) => w.findAll('.row').find(r => r.get('.headline').text() === title) as DOMWrapper<HTMLElement>
const metas = (row: DOMWrapper<Element>) => row.findAll('.meta').map(m => m.text())

/** Apre il pannello di una task della Giornata toccando la sua riga. */
async function openTask(w: VueWrapper, title: string): Promise<void> {
  await vi.waitFor(() => expect(rowOf(w, title)).toBeDefined())
  await rowOf(w, title).get('.row-main').trigger('click')
  // il pannello carica la task: aspetta il titolo prima di toccare altro
  await vi.waitFor(() => expect((sheet(w).get('.field input').element as HTMLInputElement).value).toBe(title))
}

/** Accende o spegne l'interruttore e lascia finire permessi e dialog. */
async function toggle(w: VueWrapper): Promise<void> {
  await importantSwitch(w).trigger('click')
  await vi.waitFor(() => expect(env.notificationsAllowed).toHaveBeenCalled())
  await new Promise(resolve => setTimeout(resolve, 20))
}

test('interruttore Importante: si salva, e la riga mostra campanella e Importante per prima', async () => {
  const { wrapper, repo } = await mountApp()
  await openTask(wrapper, 'Esercizi di matematica p. 112')
  expect(importantSwitch(wrapper).attributes('aria-checked')).toBe('false')
  await toggle(wrapper)
  expect(importantSwitch(wrapper).attributes('aria-checked')).toBe('true')
  await dialog(wrapper).findAll('button').find(b => b.text() === 'Non ora')!.trigger('click')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(() => expect(metas(rowOf(wrapper, 'Esercizi di matematica p. 112'))[0]).toMatch(/Importante$/))
  const first = rowOf(wrapper, 'Esercizi di matematica p. 112').get('.meta')
  expect(first.classes()).toContain('important')
  expect(first.get('.ms').text()).toBe('notification_important')
  // poi, come prima, la categoria e la scadenza
  expect(metas(rowOf(wrapper, 'Esercizi di matematica p. 112')).slice(1)).toEqual([expect.stringContaining('Studio'), expect.stringContaining('Entro domani')])
  const task = (await repo.dayEntries('2026-12-09')).find(v => v.task.title === 'Esercizi di matematica p. 112')!.task
  expect(task.important).toBe(true)
})

test('senza scadenza compare l\'invito ad aggiungerla', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  expect(sheet(wrapper).find('.hint').exists()).toBe(false)
  await toggle(wrapper)
  expect(sheet(wrapper).get('p.field-help.hint').text()).toBe('Aggiungi una scadenza per ricevere l\'avviso')
  // con una scadenza l'invito sparisce
  await sheet(wrapper).findAll('.chip').find(c => c.text().includes('Domani'))!.trigger('click')
  expect(sheet(wrapper).find('.hint').exists()).toBe(false)
})

test('task fatta: Importante sparisce dalla riga ma resta salvato', async () => {
  let entryId = ''
  const { wrapper, repo } = await mountApp(async db => {
    const t = await putTask(db, 'Consegna tesina', { important: true, due: '2026-12-14' })
    entryId = (await putEntry(db, t, '2026-12-09')).id
  })
  await vi.waitFor(() => expect(metas(rowOf(wrapper, 'Consegna tesina'))[0]).toMatch(/Importante$/))
  const undo = await repo.setDone(entryId, true)
  await vi.waitFor(() => expect(rowOf(wrapper, 'Consegna tesina').classes()).toContain('done-row'))
  expect(metas(rowOf(wrapper, 'Consegna tesina')).join()).not.toContain('Importante')
  // togliendo la spunta (Annulla) ricompare
  await undo()
  await vi.waitFor(() => expect(metas(rowOf(wrapper, 'Consegna tesina'))[0]).toMatch(/Importante$/))
})

test('prima accensione: permesso, poi il dialog con Non ora e Apri Impostazioni; la seconda volta niente dialog', async () => {
  env.notificationsAllowed.mockResolvedValue(false)
  const { wrapper, repo } = await mountApp()
  await openNew(wrapper)
  await toggle(wrapper)
  expect(env.requestNotifications).toHaveBeenCalled()
  await vi.waitFor(() => expect(dialog(wrapper).get('.dialog-text').text()).toBe(DND_TEXT))
  expect(dialog(wrapper).findAll('button').map(b => b.text())).toEqual(['Non ora', 'Apri Impostazioni'])
  await dialog(wrapper).findAll('button').find(b => b.text() === 'Apri Impostazioni')!.trigger('click')
  await vi.waitFor(() => expect(env.openDndSettings).toHaveBeenCalled())
  expect(await repo.getSetting('dndPromptShown', false)).toBe(true)
  expect(importantSwitch(wrapper).attributes('aria-checked')).toBe('true')
  // una seconda task importante: niente dialog
  useLayers().closeAll()
  await nextTick()
  await openNew(wrapper)
  await toggle(wrapper)
  expect(wrapper.find('.dialog').exists()).toBe(false)
})

test('«Non ora» non apre niente, ma il dialog non torna', async () => {
  const { wrapper, repo } = await mountApp()
  await openNew(wrapper)
  await toggle(wrapper)
  await vi.waitFor(() => expect(wrapper.find('.dialog').exists()).toBe(true))
  await dialog(wrapper).findAll('button').find(b => b.text() === 'Non ora')!.trigger('click')
  await vi.waitFor(() => expect(wrapper.find('.dialog').exists()).toBe(false))
  expect(env.openDndSettings).not.toHaveBeenCalled()
  expect(await repo.getSetting('dndPromptShown', false)).toBe(true)
})

test('«Non disturbare» già autorizzato: niente dialog', async () => {
  env.dndAllowed.mockResolvedValue(true)
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await toggle(wrapper)
  expect(wrapper.find('.dialog').exists()).toBe(false)
})

test('notifiche negate: l\'interruttore resta acceso e compare Notifiche spente', async () => {
  env.notificationsAllowed.mockResolvedValue(false)
  env.requestNotifications.mockResolvedValue(false)
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await toggle(wrapper)
  expect(importantSwitch(wrapper).attributes('aria-checked')).toBe('true')
  await vi.waitFor(() => expect(sheet(wrapper).text()).toContain('Notifiche spente: attivale per ricevere l\'avviso'))
  // senza notifiche il dialog di «Non disturbare» non serve
  expect(wrapper.find('.dialog').exists()).toBe(false)
})

test('Più avanti: la campanella nella riga, prima della scadenza', async () => {
  const { wrapper } = await mountApp(async db => {
    await putTask(db, 'Iscrizione esame', { important: true, location: 'later', due: '2026-12-13' })
  })
  await openFromMenu(wrapper, 'Più avanti')
  const row = () => wrapper.get('section[aria-label="Più avanti"] .later-row')
  await vi.waitFor(() => expect(row().findAll('.meta').map(m => m.text())[0]).toMatch(/^notification_important\s*Importante$/))
  expect(row().findAll('.meta')).toHaveLength(2)
})

describe('scadenza scelta dal calendario e Importante si salvano insieme, in qualunque ordine', () => {
  /** Sceglie il giorno `k` nel selettore di data e conferma con OK. */
  async function pickDay(w: VueWrapper, k: string): Promise<void> {
    await sheet(w).findAll('.chip').find(c => c.text().includes('Scegli data'))!.trigger('click')
    await w.get(`.dp [data-k="${k}"]`).trigger('click')
    await button(w.get('.dp'), 'OK').trigger('click')
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  /** Risponde «Non ora» al dialog di «Non disturbare». */
  async function notNow(w: VueWrapper): Promise<void> {
    await vi.waitFor(() => expect(w.find('.dialog').exists()).toBe(true))
    await dialog(w).findAll('button').find(b => b.text() === 'Non ora')!.trigger('click')
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  const saved = async (repo: Awaited<ReturnType<typeof mountApp>>['repo']) =>
    (await repo.dayEntries('2026-12-09')).find(v => v.task.title === 'Torta')?.task

  test('prima la data, poi Importante', async () => {
    const { wrapper, repo } = await mountApp()
    await openNew(wrapper)
    await sheet(wrapper).get('.field input').setValue('Torta')
    await pickDay(wrapper, '2026-12-09')
    await toggle(wrapper)
    await notNow(wrapper)
    await button(sheet(wrapper), 'Salva').trigger('click')
    await vi.waitFor(async () => expect(await saved(repo)).toMatchObject({ due: '2026-12-09', important: true }))
  })

  test('prima Importante, poi la data', async () => {
    const { wrapper, repo } = await mountApp()
    await openNew(wrapper)
    await sheet(wrapper).get('.field input').setValue('Torta')
    await toggle(wrapper)
    await notNow(wrapper)
    await pickDay(wrapper, '2026-12-09')
    expect(importantSwitch(wrapper).attributes('aria-checked')).toBe('true')
    await button(sheet(wrapper), 'Salva').trigger('click')
    await vi.waitFor(async () => expect(await saved(repo)).toMatchObject({ due: '2026-12-09', important: true }))
  })
})

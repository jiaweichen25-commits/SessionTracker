/**
 * Schermate Impostazioni, Cestino ed Esporta (Task 13 del piano; spec §7.5 e §7.10–7.12).
 * Impostazioni: sezioni (le categorie si gestiscono dai chip dei pannelli), pulizia automatica dell'Archivio, import di un backup valido o rotto.
 * Cestino: ripristina ed elimina per sempre. Esporta: PDF, CSV e JSON, con "Ultimo backup" aggiornato solo se il file è stato consegnato.
 */

import { nextTick } from 'vue'
import { enableAutoUnmount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { toJson } from '../../src/core/export/backup'
import { saveAndShare } from '../../src/platform/files'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { freshRepo, putImageRow, putTask } from '../db/helpers'
import { SAMPLE_LAST_BACKUP } from '../fixtures/sample'
import { mountApp, pressBack } from './helpers'

// saveAndShare finto: nessun file viene salvato o condiviso davvero, si controlla solo con quali argomenti viene chiamato.
vi.mock('../../src/platform/files', () => ({ saveAndShare: vi.fn(async () => {}) }))
// Impronta e PIN finti: di base riconosciuti. vi.hoisted perché vi.mock sale in cima al file.
const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(async () => true), unlock: vi.fn(async () => true), setSecureScreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => lock)
// Gli avvisi finti: di base notifiche concesse e «Non disturbare» non autorizzato.
const reminders = vi.hoisted(() => ({
  notificationsAllowed: vi.fn(async () => true),
  dndAllowed: vi.fn(async () => false),
  openDndSettings: vi.fn(async () => {}),
  openNotificationSettings: vi.fn(async () => {}),
}))
vi.mock('../../src/platform/reminders', () => ({
  IMPORTANT_CHANNEL: 'important',
  scheduleReminders: vi.fn(async () => {}),
  onReminderTapped: () => () => {},
  ensureChannel: vi.fn(async () => {}),
  requestNotifications: vi.fn(async () => true),
  ...reminders,
}))

// Dopo ogni test: smonta l'app, chiude livelli e snackbar (condivisi tra i test) e azzera le chiamate registrate dai finti.
enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
  reminders.notificationsAllowed.mockResolvedValue(true)
  reminders.dndAllowed.mockResolvedValue(false)
})

// La schermata con quell'aria-label.
const screen = (w: VueWrapper, label: string) => w.get(`section[aria-label="${label}"]`)
// I livelli aperti, dal più basso al più alto.
const stack = () => useLayers().stack.value
// Il primo elemento che corrisponde a `selector` e contiene `text`.
const byText = (root: { findAll(s: string): DOMWrapper<Element>[] }, selector: string, text: string) =>
  root.findAll(selector).find(el => el.text().includes(text)) as DOMWrapper<HTMLElement>
// La finestra di conferma.
const dialog = (w: VueWrapper) => w.get('.dialog')

/** Apre una voce del menù laterale, cercandola per nome (il primo testo della voce, senza la scritta sotto). */
async function openFromMenu(w: VueWrapper, label: string) {
  await w.get('[aria-label^="Apri il menù"]').trigger('click')
  await w.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === label)!.trigger('click')
  await nextTick()
}

/** Sceglie `content` nel campo file nascosto, come farebbe la finestra di scelta dei file del sistema. */
async function chooseFile(w: VueWrapper, content: string) {
  const input = w.get('input[type="file"]')
  expect(input.attributes('accept')).toBe('application/json')
  // I file di un campo non si possono assegnare a mano: si sostituisce la proprietà `files`.
  Object.defineProperty(input.element, 'files', { value: [new File([content], 'backup.json', { type: 'application/json' })], configurable: true })
  await input.trigger('change')
}

describe('Impostazioni', () => {
  test('sezioni in ordine, senza le categorie (si gestiscono dai chip dei pannelli)', async () => {
    const { wrapper } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    expect(stack()).toEqual(['settings'])
    const settings = screen(wrapper, 'Impostazioni')
    expect(settings.findAll('.subhead').map(h => h.text())).toEqual([
      'Avvisi', 'Cestino', 'Importa backup', "Pulizia automatica dell'Archivio", 'Informazioni',
    ])
    expect(settings.find('.cat-row').exists()).toBe(false)
    // La versione è quella di package.json.
    expect(settings.text()).toContain('Versione 0.1.0')
  })

  test('orario degli avvisi: 09:00 di base, si cambia e si salva', async () => {
    const { wrapper, repo } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    const input = () => screen(wrapper, 'Impostazioni').get('input[type="time"]')
    expect(input().attributes('aria-label')).toBe('Orario degli avvisi')
    await vi.waitFor(() => expect((input().element as HTMLInputElement).value).toBe('09:00'))
    expect(byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Orario degli avvisi')).toBeDefined()
    await input().setValue('08:30')
    await vi.waitFor(async () => expect(await repo.getSetting('reminderTime', '09:00')).toBe('08:30'))
    // un campo svuotato non cambia l'orario
    await input().setValue('')
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(await repo.getSetting('reminderTime', '09:00')).toBe('08:30')
  })

  test('Non disturbare: stato e apertura delle impostazioni', async () => {
    const { wrapper } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    const row = () => byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Avvisi con Non disturbare')
    await vi.waitFor(() => expect(row().text()).toContain('Non consentiti'))
    await row().trigger('click')
    expect(reminders.openDndSettings).toHaveBeenCalled()
    // tornando dalle Impostazioni di Android lo stato si rilegge
    reminders.dndAllowed.mockResolvedValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(row().text()).toMatch(/Consentiti$/))
  })

  test('Notifiche spente compare solo se le notifiche sono negate', async () => {
    const { wrapper } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    await vi.waitFor(() => expect(byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Avvisi con Non disturbare').text()).toContain('Non consentiti'))
    expect(byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Notifiche spente')).toBeUndefined()
    pressBack()
    await nextTick()
    reminders.notificationsAllowed.mockResolvedValue(false)
    await openFromMenu(wrapper, 'Impostazioni')
    await vi.waitFor(() => expect(byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Notifiche spente')).toBeDefined())
    await byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Notifiche spente').trigger('click')
    expect(reminders.openNotificationSettings).toHaveBeenCalled()
  })

  test('pulizia automatica dell\'Archivio: Mai di predefinito, poi la scelta resta salvata', async () => {
    const { wrapper, repo } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    const radios = () => screen(wrapper, 'Impostazioni').findAll('input[type="radio"]')
    await vi.waitFor(() => expect(radios().map(r => (r.element as HTMLInputElement).checked)).toEqual([true, false, false, false]))
    expect(screen(wrapper, 'Impostazioni').findAll('label.radio').map(l => l.text())).toEqual(['Mai', 'Dopo 1 mese', 'Dopo 3 mesi', 'Dopo 1 anno'])
    // Sceglie "Dopo 3 mesi": nelle impostazioni finisce '3m'.
    await radios()[2].setValue(true)
    await vi.waitFor(async () => expect(await repo.getSetting('archiveAutoClean', 'off')).toBe('3m'))
  })

  test('importare un backup valido sostituisce i dati, dopo la conferma', async () => {
    // Prepara il backup da un altro database, con una sola task oggi.
    const other = await freshRepo()
    await other.repo.addTask({ title: 'Dal backup', categoryId: null, due: null, important: false }, { day: '2026-12-09' })
    const backup = toJson(await other.repo.exportData())
    const { wrapper, repo } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    await chooseFile(wrapper, backup)
    await vi.waitFor(() => expect(stack()).toEqual(['settings', 'dialog']))
    expect(dialog(wrapper).get('p').text()).toBe('Sostituire tutti i dati con quelli del backup del 9 dicembre 2026?')
    await byText(dialog(wrapper), 'button', 'Sostituisci').trigger('click')
    await vi.waitFor(async () => expect((await repo.dayEntries('2026-12-09')).map(v => v.task.title)).toEqual(['Dal backup']))
    expect(await repo.laterTasks()).toEqual([])
  })

  test('se la scrittura del backup fallisce lo dice, e i dati restano quelli di prima', async () => {
    const other = await freshRepo()
    await other.repo.addTask({ title: 'Dal backup', categoryId: null, due: null, important: false }, 'later')
    const data = await other.repo.exportData()
    // due task con lo stesso id: il file passa i controlli, ma il database rifiuta la scrittura
    const backup = toJson({ ...data, tasks: [...data.tasks, ...data.tasks] })
    const { wrapper, repo } = await mountApp()
    const before = (await repo.exportData()).tasks.length
    await openFromMenu(wrapper, 'Impostazioni')
    await chooseFile(wrapper, backup)
    await vi.waitFor(() => expect(stack()).toEqual(['settings', 'dialog']))
    await byText(dialog(wrapper), 'button', 'Sostituisci').trigger('click')
    await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Import non riuscito: i dati non sono cambiati.'))
    expect((await repo.exportData()).tasks.length).toBe(before)
  })

  test('un file rotto mostra "Il file è danneggiato." e non cambia nulla', async () => {
    const { wrapper, repo } = await mountApp()
    const before = (await repo.exportData()).tasks.length
    await openFromMenu(wrapper, 'Impostazioni')
    // '{' non è un JSON valido.
    await chooseFile(wrapper, '{')
    await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Il file è danneggiato.'))
    expect(stack()).toEqual(['settings'])
    expect((await repo.exportData()).tasks.length).toBe(before)
  })
})

describe('Cestino', () => {
  test('ripristina ed elimina per sempre, con conferma', async () => {
    // Nel Cestino: una task eliminata ieri (scritta direttamente nel database) e una nota eliminata oggi.
    const { wrapper, repo } = await mountApp(async db => {
      await putTask(db, 'Relazione vecchia', { deletedAt: +new Date(2026, 11, 8, 9) })
    })
    const note = await repo.addNote({ title: '', text: 'Idea scartata', categoryId: null, reserved: false })
    await repo.deleteNote(note.id)
    await openFromMenu(wrapper, 'Impostazioni')
    await byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Cestino').trigger('click')
    expect(stack()).toEqual(['settings', 'trash'])
    const trash = () => screen(wrapper, 'Cestino')
    await vi.waitFor(() => expect(trash().findAll('.row .headline').map(h => h.text())).toEqual(['Idea scartata', 'Relazione vecchia']))
    expect(trash().get('.trash-note').text()).toBe('Gli elementi vengono eliminati per sempre dopo 30 giorni.')

    // Ripristina: la task esce dal Cestino e non risulta più eliminata.
    await byText(trash(), '.row', 'Relazione vecchia').get('.btn.tonal').trigger('click')
    await vi.waitFor(() => expect(trash().findAll('.row .headline').map(h => h.text())).toEqual(['Idea scartata']))
    expect((await repo.exportData()).tasks.find(t => t.title === 'Relazione vecchia')?.deletedAt).toBeNull()

    // Elimina per sempre: chiede conferma, poi la nota sparisce anche dal database.
    const forever = byText(trash(), '.row', 'Idea scartata').get('[aria-label^="Elimina per sempre"]')
    await forever.trigger('click')
    expect(dialog(wrapper).get('p').text()).toBe('Eliminare per sempre? Non si può annullare.')
    await byText(dialog(wrapper), 'button', 'Elimina').trigger('click')
    await vi.waitFor(() => expect(trash().find('.empty h2').exists()).toBe(true))
    expect(await repo.trash()).toEqual([])
    expect((await repo.exportData()).notes).toEqual([])
  })
})

describe('Esporta', () => {
  test('voci, nomi dei file e backup JSON che aggiorna "Ultimo backup" nel menù', async () => {
    const { wrapper } = await mountApp()
    await openFromMenu(wrapper, 'Esporta')
    expect(stack()).toEqual(['export'])
    const items = screen(wrapper, 'Esporta').findAll('.set-row')
    expect(items.map(i => i.get('.set-text').element.firstChild?.textContent)).toEqual(['PDF', 'CSV (Excel, Fogli Google)', 'Backup completo (JSON)'])

    // CSV, poi PDF: saveAndShare riceve nome, tipo e contenuto del file.
    await items[1].trigger('click')
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalledWith('sessiontracker-2026-12-09.csv', 'text/csv', expect.stringContaining('Giorno;Task')))
    await items[0].trigger('click')
    // il PDF carica jsPDF e si costruisce: con il computer carico può volerci più del secondo di vi.waitFor
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalledWith('sessiontracker-2026-12-09.pdf', 'application/pdf', expect.any(Blob)), { timeout: 5000 })

    // Backup JSON: dopo, "Ultimo backup: oggi" compare qui e nel menù.
    await items[2].trigger('click')
    await vi.waitFor(() =>
      expect(saveAndShare).toHaveBeenCalledWith('sessiontracker-2026-12-09.json', 'application/json', expect.stringContaining('"app": "SessionTracker"')),
    )
    await vi.waitFor(() => expect(items[2].text()).toContain('Ultimo backup: oggi'))
    pressBack()
    await nextTick()
    await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
    const exportItem = wrapper.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === 'Esporta')!
    expect(exportItem.get('small').text()).toBe('Ultimo backup: oggi')
  })

  test('se la condivisione non va a buon fine, il backup non risulta fatto', async () => {
    // La prossima condivisione fallisce, come quando si chiude il menù Condividi senza scegliere.
    vi.mocked(saveAndShare).mockRejectedValueOnce(new Error('Share canceled'))
    const { wrapper, repo } = await mountApp(async () => {})
    await openFromMenu(wrapper, 'Esporta')
    await screen(wrapper, 'Esporta').findAll('.set-row')[2].trigger('click')
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalled())
    // Lascia tempo a un eventuale markBackup, che non deve arrivare.
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(await repo.getSetting('lastBackupAt', null)).toBeNull()
  })

  test('backup JSON con note riservate: chiede impronta o PIN; annullando non si fa', async () => {
    const { wrapper, repo } = await mountApp()
    await repo.addNote({ title: 'Wi-Fi casa', text: 'p', categoryId: null, reserved: true })
    await openFromMenu(wrapper, 'Esporta')
    lock.unlock.mockResolvedValueOnce(false)
    await byText(screen(wrapper, 'Esporta'), '.set-row', 'Backup completo (JSON)').trigger('click')
    await vi.waitFor(() => expect(lock.unlock).toHaveBeenCalledWith('Crea il backup con i contenuti riservati'))
    // Lascia tempo a un eventuale file o markBackup, che non devono arrivare.
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(saveAndShare).not.toHaveBeenCalled()
    expect(await repo.getSetting('lastBackupAt', null)).toBe(SAMPLE_LAST_BACKUP)
    expect(useSnackbar().state.visible).toBe(false)
    // Riconosciuti: il backup si fa.
    await byText(screen(wrapper, 'Esporta'), '.set-row', 'Backup completo (JSON)').trigger('click')
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalledWith('sessiontracker-2026-12-09.json', 'application/json', expect.any(String)))
  })

  test('backup JSON con un solo file riservato: chiede impronta o PIN; annullando non si fa', async () => {
    const { wrapper, db, repo } = await mountApp()
    await putImageRow(db, { reserved: true })
    await openFromMenu(wrapper, 'Esporta')
    lock.unlock.mockResolvedValueOnce(false)
    await byText(screen(wrapper, 'Esporta'), '.set-row', 'Backup completo (JSON)').trigger('click')
    await vi.waitFor(() => expect(lock.unlock).toHaveBeenCalledWith('Crea il backup con i contenuti riservati'))
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(saveAndShare).not.toHaveBeenCalled()
    expect(await repo.getSetting('lastBackupAt', null)).toBe(SAMPLE_LAST_BACKUP)
  })

  test('backup JSON senza note riservate, PDF e CSV: nessuna richiesta', async () => {
    const { wrapper } = await mountApp()
    await openFromMenu(wrapper, 'Esporta')
    await byText(screen(wrapper, 'Esporta'), '.set-row', 'Backup completo (JSON)').trigger('click')
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalledTimes(1))
    await byText(screen(wrapper, 'Esporta'), '.set-row', 'CSV').trigger('click')
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalledTimes(2))
    expect(lock.unlock).not.toHaveBeenCalled()
  })
})

test('la riga "Scegli un file JSON" è un pulsante, raggiungibile anche da tastiera, che apre la scelta del file', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Impostazioni')
  const row = byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Scegli un file JSON')
  expect(row.element.tagName).toBe('BUTTON')
  // il clic sul campo file nascosto aprirebbe la finestra di sistema: qui si controlla solo che parta
  const pick = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
  await row.trigger('click')
  expect(pick).toHaveBeenCalledOnce()
  pick.mockRestore()
})

test('finché i dati non arrivano, sotto Cestino e Backup non compare un testo provvisorio', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Impostazioni')
  // appena aperta: il conteggio del Cestino non c'è ancora, quindi niente "Vuoto" provvisorio
  const trashRow = () => byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Apri il Cestino')
  expect(trashRow().get('small').text()).toBe('')
  await vi.waitFor(() => expect(trashRow().get('small').text()).toBe('Vuoto'))
  pressBack()
  await nextTick()
  await openFromMenu(wrapper, 'Esporta')
  const json = () => screen(wrapper, 'Esporta').findAll('.set-row')[2].get('small')
  expect(json().text()).toBe('')
  expect(json().classes()).not.toContain('stale')
  await vi.waitFor(() => expect(json().text()).toBe('Ultimo backup: 3 giorni fa'))
})

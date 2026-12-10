import { nextTick } from 'vue'
import { enableAutoUnmount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { toJson } from '../../src/core/export/backup'
import { saveAndShare } from '../../src/platform/files'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { freshRepo, putTask } from '../db/helpers'
import { mountApp, pressBack } from './helpers'

vi.mock('../../src/platform/files', () => ({ saveAndShare: vi.fn(async () => {}) }))

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

const screen = (w: VueWrapper, label: string) => w.get(`section[aria-label="${label}"]`)
const stack = () => useLayers().stack.value
const byText = (root: { findAll(s: string): DOMWrapper<Element>[] }, selector: string, text: string) =>
  root.findAll(selector).find(el => el.text().includes(text)) as DOMWrapper<HTMLElement>
const dialog = (w: VueWrapper) => w.get('.dialog')

async function openFromMenu(w: VueWrapper, label: string) {
  await w.get('[aria-label^="Apri il menù"]').trigger('click')
  await w.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === label)!.trigger('click')
  await nextTick()
}

/** Picks `content` in the hidden file input, as the system file chooser would. */
async function chooseFile(w: VueWrapper, content: string) {
  const input = w.get('input[type="file"]')
  expect(input.attributes('accept')).toBe('application/json')
  Object.defineProperty(input.element, 'files', { value: [new File([content], 'backup.json', { type: 'application/json' })], configurable: true })
  await input.trigger('change')
}

describe('Impostazioni', () => {
  test('sezioni e categorie in ordine', async () => {
    const { wrapper } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    expect(stack()).toEqual(['settings'])
    const settings = screen(wrapper, 'Impostazioni')
    expect(settings.findAll('.subhead').map(h => h.text())).toEqual([
      'Categorie', 'Cestino', 'Importa backup', "Pulizia automatica dell'Archivio", 'Informazioni',
    ])
    await vi.waitFor(() => expect(settings.findAll('.cat-row').map(r => r.text())).toEqual(['Studio', 'Progetti', 'Distrazioni']))
    expect(settings.text()).toContain('Versione 0.1.0')
  })

  test('rinominare e cambiare colore si vede subito nelle chip del pannello', async () => {
    const { wrapper } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    await vi.waitFor(() => expect(screen(wrapper, 'Impostazioni').findAll('.cat-row')).toHaveLength(3))
    await byText(screen(wrapper, 'Impostazioni'), '.cat-row', 'Studio').trigger('click')
    expect(wrapper.get('.sheet h2').text()).toBe('Modifica categoria')
    const name = wrapper.get('.sheet .field input')
    await vi.waitFor(() => expect((name.element as HTMLInputElement).value).toBe('Studio'))
    await name.setValue('Scuola')
    expect(wrapper.findAll('.sheet .swatch')).toHaveLength(8)
    await wrapper.get('.sheet .swatch[data-color="5"]').trigger('click')
    await byText(wrapper.get('.sheet'), 'button', 'Salva').trigger('click')
    await vi.waitFor(() => expect(screen(wrapper, 'Impostazioni').findAll('.cat-row').map(r => r.text())).toContain('Scuola'))

    pressBack()
    await nextTick()
    await wrapper.get('section[aria-label="Giornata"] .fab').trigger('click')
    await vi.waitFor(() => expect(byText(wrapper.get('.sheet'), '.chip', 'Scuola')).toBeTruthy())
    expect(byText(wrapper.get('.sheet'), '.chip', 'Scuola').get('.dot').attributes('style')).toContain('var(--cat-5)')
  })

  test('eliminare una categoria chiede conferma, poi le sue task restano senza categoria', async () => {
    const { wrapper, repo } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    await vi.waitFor(() => expect(screen(wrapper, 'Impostazioni').findAll('.cat-row')).toHaveLength(3))
    await byText(screen(wrapper, 'Impostazioni'), '.cat-row', 'Progetti').trigger('click')
    await vi.waitFor(() => expect((wrapper.get('.sheet .field input').element as HTMLInputElement).value).toBe('Progetti'))
    await wrapper.get('.sheet .act.danger').trigger('click')
    expect(stack()).toEqual(['settings', 'sheet', 'dialog'])
    expect(dialog(wrapper).get('p').text()).toBe('Eliminare la categoria «Progetti»? Le sue task restano, senza categoria.')
    await byText(dialog(wrapper), 'button', 'Annulla').trigger('click')
    expect(stack()).toEqual(['settings', 'sheet'])
    expect((await repo.categories()).map(c => c.name)).toContain('Progetti')

    await wrapper.get('.sheet .act.danger').trigger('click')
    await byText(dialog(wrapper), 'button', 'Elimina').trigger('click')
    await vi.waitFor(() => expect(screen(wrapper, 'Impostazioni').findAll('.cat-row').map(r => r.text())).toEqual(['Studio', 'Distrazioni']))
    expect(stack()).toEqual(['settings'])
    const portfolio = (await repo.laterTasks()).find(t => t.title === 'Portfolio su GitHub')!
    expect(portfolio.categoryId).toBeNull()
  })

  test('pulizia automatica dell\'Archivio: Mai di predefinito, poi la scelta resta salvata', async () => {
    const { wrapper, repo } = await mountApp()
    await openFromMenu(wrapper, 'Impostazioni')
    const radios = () => screen(wrapper, 'Impostazioni').findAll('input[type="radio"]')
    await vi.waitFor(() => expect(radios().map(r => (r.element as HTMLInputElement).checked)).toEqual([true, false, false, false]))
    expect(screen(wrapper, 'Impostazioni').findAll('label.radio').map(l => l.text())).toEqual(['Mai', 'Dopo 1 mese', 'Dopo 3 mesi', 'Dopo 1 anno'])
    await radios()[2].setValue(true)
    await vi.waitFor(async () => expect(await repo.getSetting('archiveAutoClean', 'off')).toBe('3m'))
  })

  test('importare un backup valido sostituisce i dati, dopo la conferma', async () => {
    const other = await freshRepo()
    await other.repo.addTask({ title: 'Dal backup', categoryId: null, due: null }, { day: '2026-12-09' })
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

  test('un file rotto mostra "Il file è danneggiato." e non cambia nulla', async () => {
    const { wrapper, repo } = await mountApp()
    const before = (await repo.exportData()).tasks.length
    await openFromMenu(wrapper, 'Impostazioni')
    await chooseFile(wrapper, '{')
    await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Il file è danneggiato.'))
    expect(stack()).toEqual(['settings'])
    expect((await repo.exportData()).tasks.length).toBe(before)
  })
})

describe('Cestino', () => {
  test('ripristina ed elimina per sempre, con conferma', async () => {
    const { wrapper, repo } = await mountApp(async db => {
      await putTask(db, 'Relazione vecchia', { deletedAt: +new Date(2026, 11, 8, 9) })
    })
    const note = await repo.addNote('Idea scartata')
    await repo.deleteNote(note.id)
    await openFromMenu(wrapper, 'Impostazioni')
    await byText(screen(wrapper, 'Impostazioni'), '.set-row', 'Cestino').trigger('click')
    expect(stack()).toEqual(['settings', 'trash'])
    const trash = () => screen(wrapper, 'Cestino')
    await vi.waitFor(() => expect(trash().findAll('.row .headline').map(h => h.text())).toEqual(['Idea scartata', 'Relazione vecchia']))
    expect(trash().get('.trash-note').text()).toBe('Gli elementi vengono eliminati per sempre dopo 30 giorni.')

    await byText(trash(), '.row', 'Relazione vecchia').get('.btn.tonal').trigger('click')
    await vi.waitFor(() => expect(trash().findAll('.row .headline').map(h => h.text())).toEqual(['Idea scartata']))
    expect((await repo.exportData()).tasks.find(t => t.title === 'Relazione vecchia')?.deletedAt).toBeNull()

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

    await items[1].trigger('click')
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalledWith('sessiontracker-2026-12-09.csv', 'text/csv', expect.stringContaining('Giorno;Task')))
    await items[0].trigger('click')
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalledWith('sessiontracker-2026-12-09.pdf', 'application/pdf', expect.any(Blob)))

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
    vi.mocked(saveAndShare).mockRejectedValueOnce(new Error('Share canceled'))
    const { wrapper, repo } = await mountApp(async () => {})
    await openFromMenu(wrapper, 'Esporta')
    await screen(wrapper, 'Esporta').findAll('.set-row')[2].trigger('click')
    await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(await repo.getSetting('lastBackupAt', null)).toBeNull()
  })
})

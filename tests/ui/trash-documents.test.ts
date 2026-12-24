/**
 * I file dei PDF cancellati solo quando non servono più (spec §7.7 e §8): il repository non tocca il filesystem,
 * restituisce i `fileName`, e chi lo chiama li passa a deleteDocuments. Tre punti: «Elimina per sempre» nel Cestino,
 * la pulizia dei 30 giorni all'avvio e l'import di un backup, che riconcilia invece di cancellare prima.
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { toJson } from '../../src/core/export/backup'
import { deleteDocuments } from '../../src/platform/documentFiles'
import { bootstrap } from '../../src/ui/bootstrap'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { freshRepo, putAudioRow, putDocumentRow, putImageRow } from '../db/helpers'
import { mountApp, openFromMenu, screen } from './helpers'

vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['d1.pdf', 'd2.pdf', 'd3.pdf']),
  pickPdf: vi.fn(async () => null),
  copyToPrivate: vi.fn(async () => {}),
  readDocument: vi.fn(async () => new Uint8Array()),
  documentSource: vi.fn(async (fileName: string) => ({ url: `https://localhost/_capacitor_file_/${fileName}`, data: async () => new Uint8Array() })),
  deleteDocuments: vi.fn(async () => {}),
  DOCUMENTS_DIR: 'documents',
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

// un giorno in millisecondi, e l'ora fissa dei test (9 dicembre 2026, 10:00)
const DAY = 86_400_000
const NOW = new Date(2026, 11, 9, 10).getTime()

const trashScreen = (w: VueWrapper) => screen(w, 'Cestino')

test('finché è nel Cestino il file resta e il PDF si riapre', async () => {
  const { repo, db } = await freshRepo()
  await putDocumentRow(db, { id: 'a', fileName: 'd1.pdf', name: 'Reti' })
  await repo.deleteDocument('a')
  await bootstrap(repo)
  expect(deleteDocuments).not.toHaveBeenCalled()
  // e si ripristina
  await repo.restore((await repo.trash())[0])
  expect((await repo.documents('pdf')).map(d => d.id)).toEqual(['a'])
})

test('la pulizia dei 30 giorni cancella i file scaduti', async () => {
  const { repo, db } = await freshRepo(() => new Date(NOW))
  await putDocumentRow(db, { id: 'vecchio', fileName: 'vecchio.pdf', deletedAt: NOW - 40 * DAY })
  await putDocumentRow(db, { id: 'recente', fileName: 'recente.pdf', deletedAt: NOW - DAY })
  await bootstrap(repo)
  expect(deleteDocuments).toHaveBeenCalledWith(['vecchio.pdf'])
  expect((await repo.trash()).map(i => i.id)).toEqual(['recente'])
})

test('svuotando il Cestino i file dei PDF vengono cancellati', async () => {
  const { wrapper, db } = await mountApp()
  await putDocumentRow(db, { id: 'a', fileName: 'd1.pdf', name: 'Reti', deletedAt: NOW - DAY })
  await openFromMenu(wrapper, 'Impostazioni')
  await screen(wrapper, 'Impostazioni').findAll('button').find(b => b.text().includes('Cestino'))!.trigger('click')
  await vi.waitFor(() => expect(trashScreen(wrapper).findAll('.row').length).toBe(1))
  await trashScreen(wrapper).get('[aria-label^="Elimina per sempre"]').trigger('click')
  // la conferma
  await vi.waitFor(() => expect(wrapper.find('.dialog').exists()).toBe(true))
  await wrapper.findAll('.dialog button').find(b => b.text() === 'Elimina')!.trigger('click')
  await vi.waitFor(() => expect(deleteDocuments).toHaveBeenCalledWith(['d1.pdf']))
})

test('nel Cestino un PDF, un\'immagine e un audio hanno ognuno la sua icona e la sua etichetta', async () => {
  const { wrapper, db } = await mountApp()
  await putDocumentRow(db, { id: 'a', name: 'Reti', deletedAt: NOW - DAY })
  await putImageRow(db, { id: 'b', name: 'Porte TCP', deletedAt: NOW - 2 * DAY })
  await putAudioRow(db, { id: 'c', name: 'Podcast', deletedAt: NOW - 3 * DAY })
  await openFromMenu(wrapper, 'Impostazioni')
  await screen(wrapper, 'Impostazioni').findAll('button').find(b => b.text().includes('Cestino'))!.trigger('click')
  await vi.waitFor(() => expect(trashScreen(wrapper).findAll('.row').length).toBe(3))
  // il primo pezzo della riga di supporto: il glifo e l'etichetta
  expect(trashScreen(wrapper).findAll('.row').map(r => r.get('.supporting .meta').text())).toEqual(['picture_as_pdfPDF', 'imageImmagine', 'Audio'])
  expect(trashScreen(wrapper).findAll('.row')[2].find('.supporting svg.ms').exists()).toBe(true)
})

test('eliminando per sempre una task non si cancella nessun file', async () => {
  const { wrapper, repo } = await mountApp()
  const t = await repo.addTask({ title: 'Slide', categoryId: null, due: null, important: false }, 'later')
  await repo.deleteTask(t.id, null)
  await openFromMenu(wrapper, 'Impostazioni')
  await screen(wrapper, 'Impostazioni').findAll('button').find(b => b.text().includes('Cestino'))!.trigger('click')
  await vi.waitFor(() => expect(trashScreen(wrapper).findAll('.row').length).toBe(1))
  await trashScreen(wrapper).get('[aria-label^="Elimina per sempre"]').trigger('click')
  await vi.waitFor(() => expect(wrapper.find('.dialog').exists()).toBe(true))
  await wrapper.findAll('.dialog button').find(b => b.text() === 'Elimina')!.trigger('click')
  await vi.waitFor(async () => expect(await repo.trash()).toHaveLength(0))
  expect(deleteDocuments).not.toHaveBeenCalledWith(expect.arrayContaining([expect.anything()]))
})

/** Carica un backup nelle Impostazioni e conferma la sostituzione (o si ferma alla domanda, con `conferma` falso). */
async function importBackup(wrapper: VueWrapper, json: string, conferma = true) {
  await openFromMenu(wrapper, 'Impostazioni')
  const input = screen(wrapper, 'Impostazioni').get('input[type="file"]')
  const file = new File([json], 'backup.json', { type: 'application/json' })
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await vi.waitFor(() => expect(wrapper.find('.dialog').exists()).toBe(true))
  if (!conferma) return
  await wrapper.findAll('.dialog button').find(b => b.text() === 'Sostituisci')!.trigger('click')
}

test('importando un backup si cancellano solo i file rimasti senza scheda', async () => {
  const { wrapper, db, repo } = await mountApp()
  await putDocumentRow(db, { id: 'vecchio', fileName: 'vecchio.pdf', name: 'Vecchio' })
  // un backup che contiene un altro PDF
  const { repo: altro, db: dbAltro } = await freshRepo()
  await putDocumentRow(dbAltro, { id: 'nuovo', fileName: 'nuovo.pdf', name: 'Nuovo' })
  await importBackup(wrapper, toJson(await altro.exportData()))
  await vi.waitFor(() => expect(deleteDocuments).toHaveBeenCalledWith(['vecchio.pdf']))
  expect((await repo.documents('pdf')).map(d => d.name)).toEqual(['Nuovo'])
})

test('reimportando un backup fatto dallo stesso telefono non si perde nessun PDF', async () => {
  // L'anti-obiettivo della spec §4: le schede si riscrivono, ma i file restano tutti.
  const { wrapper, db, repo } = await mountApp()
  await putDocumentRow(db, { id: 'a', fileName: 'd1.pdf', name: 'Reti', createdAt: 1 })
  await putDocumentRow(db, { id: 'b', fileName: 'd2.pdf', name: 'Analisi', createdAt: 2 })
  await putDocumentRow(db, { id: 'c', fileName: 'd3.pdf', name: 'Appunti', createdAt: 3 })
  const backup = toJson(await repo.exportData())
  await importBackup(wrapper, backup)
  await vi.waitFor(() => expect(deleteDocuments).toHaveBeenCalledWith([]))
  expect(await repo.documents('pdf')).toHaveLength(3)
})

test('reimportando un backup dello stesso telefono non si perde nessuna immagine', async () => {
  const { wrapper, db, repo } = await mountApp()
  await putImageRow(db, { id: 'a', fileName: 'a.png' })
  await putImageRow(db, { id: 'b', fileName: 'b.jpg' })
  await importBackup(wrapper, toJson(await repo.exportData()))
  await vi.waitFor(() => expect(deleteDocuments).toHaveBeenCalledWith([]))
  expect(await repo.documents('image')).toHaveLength(2)
})

test.each([
  [1, 'Sostituire tutti i dati con quelli del backup del 9 dicembre 2026? 1 file importato dopo verrà eliminato.'],
  [3, 'Sostituire tutti i dati con quelli del backup del 9 dicembre 2026? 3 file importati dopo verranno eliminati.'],
])('la conferma dice quanti file il backup non conosce: %i', async (quanti, frase) => {
  const { wrapper, db, repo } = await mountApp()
  const backup = toJson(await repo.exportData())
  for (let i = 0; i < quanti; i++) await putImageRow(db, { id: `n${i}`, fileName: `n${i}.png` })
  await importBackup(wrapper, backup, false)
  expect(wrapper.get('.dialog p').text()).toBe(frase)
  expect(deleteDocuments).not.toHaveBeenCalled()
})

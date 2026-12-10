import { type BackupData } from '../../src/core/export/backup'
import { toCsv } from '../../src/core/export/csv'
import { buildPdf } from '../../src/core/export/pdf'
import type { Category, Entry, Note, Task } from '../../src/core/model'

const stamp = { createdAt: 0, updatedAt: 0, deletedAt: null }
const studio: Category = { id: 'c1', name: 'Studio', colorIndex: 1, order: 0, ...stamp }
const task = (id: string, title: string, over: Partial<Task> = {}): Task => ({ id, title, categoryId: null, due: null, location: 'day', ...stamp, ...over })
const entry = (id: string, taskId: string, date: string, over: Partial<Entry> = {}): Entry =>
  ({ id, taskId, date, position: 0, done: false, doneAt: null, since: date, ...stamp, ...over })

/** One open task today (the title under test), one done yesterday, one in Più avanti, one deleted, one note. */
function withTitle(title: string): BackupData {
  const note: Note = { id: 'n1', text: 'Nota di prova', ...stamp, createdAt: 5 }
  return {
    app: 'SessionTracker',
    schemaVersion: 1,
    exportedAt: 0,
    categories: [studio],
    tasks: [
      task('t1', title, { categoryId: 'c1', due: '2026-12-14' }),
      task('t2', 'Esercizi'),
      task('t3', 'Tesina', { categoryId: 'c1', due: '2027-03-03', location: 'later' }),
      task('t4', 'Eliminata', { deletedAt: 1 }),
    ],
    entries: [entry('e1', 't1', '2026-12-09'), entry('e2', 't2', '2026-12-08', { done: true, doneAt: 3 }), entry('e4', 't4', '2026-12-09')],
    notes: [note],
    settings: [],
  }
}

test('CSV: intestazione, giornate dalla più recente, poi Più avanti, senza eliminati', () => {
  expect(toCsv(withTitle('Slide di storia'), '2026-12-09')).toBe(
    '\uFEFFGiorno;Task;Categoria;Scadenza;Stato\r\n' +
      '09/12/2026;Slide di storia;Studio;14/12/2026;da fare\r\n' +
      '08/12/2026;Esercizi;;;fatta\r\n' +
      'Più avanti;Tesina;Studio;03/03/2027;da fare\r\n',
  )
})

test('CSV con caratteri difficili (Review Focus 4)', () => {
  const csv = toCsv(withTitle('Relazione; "finale"\nparte 2 🎯'), '2026-12-09')
  expect(csv.startsWith('\uFEFFGiorno;Task;Categoria;Scadenza;Stato\r\n')).toBe(true)
  expect(csv).toContain('"Relazione; ""finale""\nparte 2 🎯"')
})

test('PDF valido anche con emoji', async () => {
  const blob = await buildPdf(withTitle('Gioco 🎮'), '2026-12-09')
  expect(new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 4))).toBe('%PDF')
})

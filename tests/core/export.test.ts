/**
 * Controlla l'export in CSV e in PDF partendo dai dati di un backup.
 * Il CSV ha intestazione, BOM e righe CRLF, elenca le giornate dalla più recente, poi Più avanti, e salta ciò che è eliminato.
 * Con titoli pieni di ";", virgolette, a capo ed emoji il CSV resta corretto e il PDF si crea lo stesso (Review Focus 4).
 */
import { type BackupData, hasReserved, SCHEMA_VERSION } from '../../src/core/export/backup'
import { toCsv } from '../../src/core/export/csv'
import { buildPdf } from '../../src/core/export/pdf'
import { noteRows } from '../../src/core/export/rows'
import type { Category, Entry, Note, Task } from '../../src/core/model'
import { docRow, imageRow } from '../db/helpers'

// campi comuni a ogni record; deletedAt null vuol dire "non eliminato"
const stamp = { createdAt: 0, updatedAt: 0, deletedAt: null }
const studio: Category = { id: 'c1', kind: 'task', name: 'Studio', colorIndex: 1, shape: 'star', order: 0, ...stamp }
// una task della giornata, senza categoria né scadenza; `over` cambia i campi che servono
const task = (id: string, title: string, over: Partial<Task> = {}): Task => ({ id, title, categoryId: null, due: null, location: 'day', important: false, remindedDue: null, remindedAt: null, ...stamp, ...over })
// una voce del giorno da fare, comparsa quel giorno stesso (since = date)
const entry = (id: string, taskId: string, date: string, over: Partial<Entry> = {}): Entry =>
  ({ id, taskId, date, position: 0, done: false, doneAt: null, since: date, ...stamp, ...over })

/** Una task da fare oggi (con il titolo da provare), una fatta ieri, una in Più avanti, una eliminata e una nota. Oggi è il 2026-12-09. */
function withTitle(title: string): BackupData {
  const note: Note = { id: 'n1', title: '', text: 'Nota di prova', categoryId: null, reserved: false, ...stamp, createdAt: 5 }
  return {
    app: 'SessionTracker',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: 0,
    categories: [studio],
    documents: [],
    tasks: [
      task('t1', title, { categoryId: 'c1', due: '2026-12-14' }),
      task('t2', 'Esercizi'),
      task('t3', 'Tesina', { categoryId: 'c1', due: '2027-03-03', location: 'later' }),
      task('t4', 'Eliminata', { deletedAt: 1 }),
    ],
    // e4 è la voce della task eliminata: non deve finire nell'export
    entries: [entry('e1', 't1', '2026-12-09'), entry('e2', 't2', '2026-12-08', { done: true, doneAt: 3 }), entry('e4', 't4', '2026-12-09')],
    notes: [note],
    settings: [],
  }
}

test('CSV: intestazione, giornate dalla più recente, poi Più avanti, senza eliminati', () => {
  // il primo carattere (U+FEFF) è il BOM: con lui e con il ";" Excel in italiano apre il file come tabella. Ogni riga finisce con \r\n.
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
  // il titolo finisce tra virgolette, con quelle interne raddoppiate; ";", a capo ed emoji restano com'erano
  expect(csv).toContain('"Relazione; ""finale""\nparte 2 🎯"')
})

test('CSV: un titolo che inizia con = + - @ resta testo in Excel, non diventa una formula', () => {
  // "- comprare latte" aperto in Excel darebbe #NOME?; con l'apostrofo davanti Excel lo tiene come testo
  expect(toCsv(withTitle('- comprare latte'), '2026-12-09')).toContain(";'- comprare latte;")
  expect(toCsv(withTitle('+39 chiamare'), '2026-12-09')).toContain(";'+39 chiamare;")
  expect(toCsv(withTitle('@mario'), '2026-12-09')).toContain(";'@mario;")
  // con il separatore dentro: prima l'apostrofo, poi le virgolette
  expect(toCsv(withTitle('=SOMMA(1;2)'), '2026-12-09')).toContain(';"\'=SOMMA(1;2)";')
})

test('PDF valido anche con emoji', async () => {
  // Review Focus 4, lato PDF: i font del PDF non hanno le emoji (diventano "?"), ma il file deve crearsi e iniziare con "%PDF"
  const blob = await buildPdf(withTitle('Gioco 🎮'), '2026-12-09')
  expect(new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 4))).toBe('%PDF')
})

/** Un backup vuoto, a cui `over` sostituisce le tabelle che servono. */
const backupWith = (over: Partial<BackupData>): BackupData => ({
  app: 'SessionTracker', schemaVersion: SCHEMA_VERSION, exportedAt: 0, categories: [], tasks: [], entries: [], notes: [], documents: [], settings: [], ...over,
})

test('righe delle note: titolo e categoria, senza riservate né eliminate', () => {
  const pensieri: Category = { ...studio, id: 'c9', name: 'Pensieri', kind: 'note' }
  const data = backupWith({
    categories: [studio, pensieri],
    notes: [
      { ...stamp, id: 'n1', createdAt: +new Date(2026, 11, 9, 9), title: 'Idea', text: 'Le fonti', categoryId: 'c9', reserved: false },
      { ...stamp, id: 'n2', createdAt: +new Date(2026, 11, 8, 9), title: 'Wi-Fi', text: 'password123', categoryId: null, reserved: true },
      { ...stamp, id: 'n3', createdAt: +new Date(2026, 11, 7, 9), title: '', text: 'Senza titolo', categoryId: null, reserved: false },
      { ...stamp, id: 'n4', createdAt: +new Date(2026, 11, 6, 9), deletedAt: 5, title: '', text: 'Eliminata', categoryId: null, reserved: false },
    ],
  })
  expect(noteRows(data)).toEqual([['09/12/2026', 'Idea', 'Pensieri', 'Le fonti'], ['07/12/2026', '', '', 'Senza titolo']])
  expect(hasReserved(data)).toBe(true)
})

test('note riservate nel backup: contano anche quelle nel Cestino', () => {
  const plain = { ...stamp, id: 'n1', title: '', text: 'a', categoryId: null, reserved: false }
  expect(hasReserved(backupWith({ notes: [plain] }))).toBe(false)
  expect(hasReserved(backupWith({ notes: [plain, { ...plain, id: 'n2', reserved: true, deletedAt: 3 }] }))).toBe(true)
})

test('contenuti riservati nel backup: anche un file solo, anche nel Cestino', () => {
  expect(hasReserved(backupWith({ documents: [docRow(), imageRow()] }))).toBe(false)
  expect(hasReserved(backupWith({ documents: [docRow(), imageRow({ reserved: true })] }))).toBe(true)
  expect(hasReserved(backupWith({ documents: [docRow({ reserved: true, deletedAt: 3 })] }))).toBe(true)
})

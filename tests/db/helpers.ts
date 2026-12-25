/**
 * Strumenti per i test del database (tests/db) e dell'interfaccia (tests/ui).
 * freshRepo prepara un database vuoto con l'orologio fermo a mercoledì 9 dicembre 2026, ore 10;
 * putTask, putEntry, putNoteRow, putDocumentRow (un PDF), putImageRow, putAudioRow e putVideoRow scrivono righe direttamente, per situazioni che l'app non crea in un passo solo;
 * docRow, imageRow, audioRow e videoRow preparano la scheda di un PDF, di un'immagine, di un audio e di un video senza scriverla, per i backup dei test.
 */
import type { AudioDocument, Entry, ImageDocument, Note, PdfDocument, Task, VideoDocument } from '../../src/core/model'
import { createRepo } from '../../src/db/repo'
import { SessionDb } from '../../src/db/schema'

/** Un database nuovo e un repository con l'orologio fermo al 2026-12-09 alle 10:00 (un mercoledì), oppure che segue `clock`. */
export async function freshRepo(clock: () => Date = () => new Date(2026, 11, 9, 10)) {
  // nome casuale: ogni chiamata ha il suo database, vuoto
  const db = new SessionDb('t-' + crypto.randomUUID())
  const repo = createRepo(db, clock)
  // crea le categorie predefinite: Studio, Progetti, Distrazioni
  await repo.ensureDefaults()
  return { db, repo }
}

/**
 * Scrive direttamente la riga di una task, per gli stati che l'API pubblica non sa creare con una chiamata sola.
 * Di base è una task della giornata, senza categoria né scadenza; `over` cambia i campi che servono.
 */
export async function putTask(db: SessionDb, title: string, over: Partial<Task> = {}): Promise<Task> {
  const task: Task = { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, title, categoryId: null, due: null, location: 'day', important: false, remindedDue: null, remindedAt: null, ...over }
  await db.tasks.add(task)
  return task
}

/**
 * Scrive direttamente una voce del giorno: la task `task` nel giorno `date`.
 * Di base è da fare, in posizione 0 e comparsa quel giorno (since = date); `over` cambia i campi che servono.
 */
export async function putEntry(db: SessionDb, task: Task, date: string, over: Partial<Entry> = {}): Promise<Entry> {
  const entry: Entry = { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, taskId: task.id, date, position: 0, done: false, doneAt: null, since: date, ...over }
  await db.entries.add(entry)
  return entry
}

/**
 * Scrive direttamente una nota. Di base è senza titolo, con il testo 'Nota', senza categoria e non riservata,
 * creata al tempo 0; `over` cambia i campi che servono (per esempio una nota riservata o una data di creazione).
 */
export async function putNoteRow(db: SessionDb, over: Partial<Note> = {}): Promise<Note> {
  const note: Note = { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, title: '', text: 'Nota', categoryId: null, reserved: false, ...over }
  await db.notes.add(note)
  return note
}

/**
 * La scheda di un PDF, senza scriverla nel database: serve ai backup dei test.
 * Di base è un PDF di 32 pagine chiamato «Reti», creato al tempo 0; `over` cambia i campi che servono.
 */
export function docRow(over: Partial<PdfDocument> = {}): PdfDocument {
  return { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, kind: 'pdf', name: 'Reti', fileName: 'd.pdf', size: 1024, pageCount: 32, lastPage: 1, categoryId: null, reserved: false, ...over }
}

/** Scrive direttamente la scheda di un PDF; stessi valori di partenza di docRow. */
export async function putDocumentRow(db: SessionDb, over: Partial<PdfDocument> = {}): Promise<PdfDocument> {
  const doc = docRow(over)
  await db.documents.add(doc)
  return doc
}

/** La scheda di un'immagine, senza scriverla nel database: di base un PNG chiamato «Schema» con un'anteprima finta; `over` cambia i campi che servono. */
export function imageRow(over: Partial<ImageDocument> = {}): ImageDocument {
  return { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, kind: 'image', name: 'Schema', fileName: 'i.png', size: 2048, categoryId: null, reserved: false, thumb: 'data:image/webp;base64,AAAA', ...over }
}

/** Scrive direttamente la scheda di un'immagine; stessi valori di partenza di imageRow. */
export async function putImageRow(db: SessionDb, over: Partial<ImageDocument> = {}): Promise<ImageDocument> {
  const doc = imageRow(over)
  await db.documents.add(doc)
  return doc
}

/** La scheda di un audio, senza scriverla nel database: di base un MP3 di un minuto chiamato «Podcast», mai ascoltato; `over` cambia i campi che servono. */
export function audioRow(over: Partial<AudioDocument> = {}): AudioDocument {
  return { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, kind: 'audio', name: 'Podcast', fileName: 'a.mp3', size: 4096, categoryId: null, reserved: false, durationMs: 60_000, lastPositionMs: 0, speed: 1, ...over }
}

/** Scrive direttamente la scheda di un audio; stessi valori di partenza di audioRow. */
export async function putAudioRow(db: SessionDb, over: Partial<AudioDocument> = {}): Promise<AudioDocument> {
  const doc = audioRow(over)
  await db.documents.add(doc)
  return doc
}

/** La scheda di un video, senza scriverla nel database: di base un MP4 di un minuto chiamato «Lezione», con un'anteprima finta e mai guardato; `over` cambia i campi che servono. */
export function videoRow(over: Partial<VideoDocument> = {}): VideoDocument {
  return { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, kind: 'video', name: 'Lezione', fileName: 'v.mp4', size: 8192, categoryId: null, reserved: false, thumb: 'data:image/webp;base64,BBBB', durationMs: 60_000, lastPositionMs: 0, speed: 1, ...over }
}

/** Scrive direttamente la scheda di un video; stessi valori di partenza di videoRow. */
export async function putVideoRow(db: SessionDb, over: Partial<VideoDocument> = {}): Promise<VideoDocument> {
  const doc = videoRow(over)
  await db.documents.add(doc)
  return doc
}

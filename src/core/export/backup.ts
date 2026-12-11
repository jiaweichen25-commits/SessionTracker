/**
 * Il formato del backup JSON: cosa contiene, come si scrive e come si controlla un file prima di importarlo.
 * Lo usano il repository (exportData, importData), Esporta (toJson) e Impostazioni → Importa backup (parseBackup).
 */
import type { Category, Entry, Note, Setting, Task } from '../model'

/** La versione del formato: va alzata quando cambia la forma dei dati, così un'app vecchia rifiuta i backup più nuovi. */
export const SCHEMA_VERSION = 1

/** Un backup: tutte le tabelle, record eliminati compresi. */
export interface BackupData {
  app: 'SessionTracker'
  schemaVersion: typeof SCHEMA_VERSION
  exportedAt: number
  categories: Category[]
  tasks: Task[]
  entries: Entry[]
  notes: Note[]
  settings: Setting[]
}

/** Un errore con il messaggio già pronto per l'utente: le Impostazioni lo mostrano nella snackbar. */
export class BackupError extends Error {
  override name = 'BackupError'
}

const DAMAGED = 'Il file è danneggiato.'
const TABLES = ['categories', 'tasks', 'entries', 'notes', 'settings'] as const

/** Il backup come testo JSON, indentato perché resti leggibile. */
export function toJson(data: BackupData): string {
  return JSON.stringify(data, null, 2)
}

/** Controlla, in ordine: JSON valido, la nostra app, uno schema che questa versione sa leggere, tutte le tabelle presenti. Al primo problema lancia BackupError; i singoli record non vengono controllati. */
export function parseBackup(text: string): BackupData {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError(DAMAGED)
  }
  const record = raw as Record<string, unknown> | null
  if (!record || typeof record !== 'object' || record.app !== 'SessionTracker') {
    throw new BackupError('Questo file non è un backup di SessionTracker.')
  }
  if (typeof record.schemaVersion !== 'number' || record.schemaVersion < 1) throw new BackupError(DAMAGED)
  if (record.schemaVersion > SCHEMA_VERSION) throw new BackupError("Questo backup viene da una versione più nuova dell'app.")
  if (!TABLES.every(table => Array.isArray(record[table]))) throw new BackupError(DAMAGED)
  return record as unknown as BackupData
}

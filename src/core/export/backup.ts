import type { Category, Entry, Note, Setting, Task } from '../model'

export const SCHEMA_VERSION = 1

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

export class BackupError extends Error {
  override name = 'BackupError'
}

const DAMAGED = 'Il file è danneggiato.'
const TABLES = ['categories', 'tasks', 'entries', 'notes', 'settings'] as const

export function toJson(data: BackupData): string {
  return JSON.stringify(data, null, 2)
}

/** Checks, in order: valid JSON, our app, a schema this version can read, all tables present. */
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

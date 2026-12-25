/**
 * Il formato del backup JSON: cosa contiene, come si scrive e come si controlla un file prima di importarlo.
 * Lo usano il repository (exportData, importData), Esporta (toJson) e Impostazioni → Importa backup (parseBackup).
 */
import type { Category, Document, Entry, Note, Setting, Task } from '../model'
import { splitMediaCategories, upgradeCategory, upgradeDocument, upgradeNote, upgradeTask } from '../upgrade'

/**
 * La versione del formato: va alzata quando cambia la forma dei dati, così un'app vecchia rifiuta i backup più nuovi.
 * 2: categorie con tipo e forma, note con titolo, categoria e "riservata".
 * 3: task con "importante" e la scadenza già avvisata.
 * 4: le schede dei PDF di «Leggere» (i file veri non viaggiano con il backup).
 * 5: le schede delle immagini, con la loro anteprima.
 * 6: le schede degli audio, con il punto raggiunto e la velocità.
 * 7: Leggere, Immagini e Audio hanno ognuna le sue categorie.
 * 8: «Riservata» anche per i PDF, le immagini e gli audio.
 * 9: le schede dei video. I backup da 1 a 8 si leggono ancora.
 */
export const SCHEMA_VERSION = 9

/** Le impostazioni che restano sul telefono: non si esportano e un backup non le porta. Il permesso di «Non disturbare» non viaggia con i dati, quindi il suo dialog deve ricomparire. */
export const LOCAL_SETTINGS: ReadonlyArray<string> = ['dndPromptShown']

/** Le impostazioni senza quelle che restano sul telefono. */
export const portableSettings = (settings: Setting[]): Setting[] => settings.filter(s => !LOCAL_SETTINGS.includes(s.key))

/** Un backup: tutte le tabelle, record eliminati compresi. */
export interface BackupData {
  app: 'SessionTracker'
  schemaVersion: typeof SCHEMA_VERSION
  exportedAt: number
  categories: Category[]
  tasks: Task[]
  entries: Entry[]
  notes: Note[]
  /** Le schede dei PDF, delle immagini, degli audio e dei video: solo i dati e le anteprime, non i file, che restano sul telefono. */
  documents: Document[]
  settings: Setting[]
}

/** Un errore con il messaggio già pronto per l'utente: le Impostazioni lo mostrano nella snackbar. */
export class BackupError extends Error {
  override name = 'BackupError'
}

const DAMAGED = 'Il file è danneggiato.'
/** Le tabelle che ogni backup deve avere, da sempre. */
const TABLES = ['categories', 'tasks', 'entries', 'notes', 'settings'] as const
/** Le tabelle arrivate dopo: un backup le deve avere solo se dichiara quella versione dello schema o una più nuova. */
const TABLES_SINCE: ReadonlyArray<readonly [number, string]> = [[4, 'documents']]

/** Il backup come testo JSON, indentato perché resti leggibile. */
export function toJson(data: BackupData): string {
  return JSON.stringify(data, null, 2)
}

/**
 * Controlla, in ordine: JSON valido, la nostra app, uno schema che questa versione sa leggere, tutte le tabelle presenti.
 * Al primo problema lancia BackupError; i singoli record non vengono controllati.
 * Un backup da 1 a 8 esce aggiornato alla versione 9, con i valori di partenza di core/upgrade.ts e le categorie dei media divise.
 * Le impostazioni che restano sul telefono (LOCAL_SETTINGS) si scartano, di qualunque versione sia il backup.
 */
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
  // Le tabelle nate dopo si pretendono solo dai backup abbastanza nuovi da averle: quelli vecchi le ricevono vuote qui sotto.
  for (const [since, table] of TABLES_SINCE) {
    if (record.schemaVersion >= since && !Array.isArray(record[table])) throw new BackupError(DAMAGED)
  }
  const data = record as unknown as BackupData
  const settings = portableSettings(data.settings)
  if (record.schemaVersion === SCHEMA_VERSION) return { ...data, settings }
  const split = splitMediaCategories(
    (record.categories as Array<Record<string, unknown>>).map(upgradeCategory),
    ((record.documents as Array<Record<string, unknown>> | undefined) ?? []).map(upgradeDocument),
  )
  return {
    ...data,
    ...split,
    schemaVersion: SCHEMA_VERSION,
    notes: (record.notes as Array<Record<string, unknown>>).map(upgradeNote),
    tasks: (record.tasks as Array<Record<string, unknown>>).map(upgradeTask),
    settings,
  }
}

/** Vero se il backup contiene almeno una nota o un file riservati, anche nel Cestino: prima di crearlo l'app chiede impronta o PIN. */
export function hasReserved(data: BackupData): boolean {
  return [...data.notes, ...data.documents].some(r => r.reserved)
}

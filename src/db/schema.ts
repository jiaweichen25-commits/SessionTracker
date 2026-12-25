/**
 * Il database IndexedDB dell'app, tramite Dexie: le tabelle e i campi su cui si cerca.
 * Lo crea main.ts e lo passa a createRepo (db/repo.ts); i test ne creano uno nuovo, con un altro nome, per ogni prova.
 */
import Dexie, { type Table } from 'dexie'
import type { Category, Document, Entry, Note, Setting, Task } from '../core/model'
import { splitMediaCategories, upgradeCategory, upgradeDocument, upgradeNote, upgradeTask } from '../core/upgrade'

/** Il database: categorie, task, voci del giorno, note, schede dei documenti e impostazioni. */
export class SessionDb extends Dexie {
  // `declare` dà solo il tipo a TypeScript (la chiave è una stringa): le tabelle le crea Dexie da stores() qui sotto.
  declare categories: Table<Category, string>
  declare tasks: Table<Task, string>
  declare entries: Table<Entry, string>
  declare notes: Table<Note, string>
  declare documents: Table<Document, string>
  declare settings: Table<Setting, string>

  // Il nome cambia solo nei test, per avere ogni volta un database vuoto.
  constructor(name = 'sessiontracker') {
    super(name)
    // Per ogni tabella: prima la chiave primaria, poi i campi indicizzati (quelli usati da where() e orderBy()).
    // Per cambiare le tabelle serve una versione nuova (version(2)): così Dexie aggiorna il database già sul telefono.
    this.version(1).stores({
      categories: 'id, order',
      tasks: 'id, location, categoryId',
      entries: 'id, date, taskId',
      notes: 'id, createdAt',
      settings: 'key',
    })
    // Versione 2: le categorie hanno un tipo (task o nota) e una forma; le note un titolo, una categoria e "riservata".
    // L'aggiornamento dà ai dati già salvati i valori di partenza (core/upgrade.ts); le altre tabelle non cambiano.
    this.version(2)
      .stores({ categories: 'id, order, kind', notes: 'id, createdAt, categoryId' })
      .upgrade(async tx => {
        await tx.table('categories').toCollection().modify((c: Record<string, unknown>) => {
          Object.assign(c, upgradeCategory(c))
        })
        await tx.table('notes').toCollection().modify((n: Record<string, unknown>) => {
          Object.assign(n, upgradeNote(n))
        })
      })
    // Versione 3 (1.1): le task hanno "importante", la scadenza già avvisata e il momento del suo avviso. Nessun indice nuovo, solo i valori di partenza.
    this.version(3)
      .stores({})
      .upgrade(async tx => {
        await tx.table('tasks').toCollection().modify((t: Record<string, unknown>) => {
          Object.assign(t, upgradeTask(t))
        })
      })
    // Versione 4 (1.1, «Leggere»): la tabella delle schede dei PDF, che nasce vuota. Le categorie hanno già il loro kind, quindi non serve nessun upgrade().
    this.version(4).stores({ documents: 'id, createdAt, categoryId, kind' })
    // Versione 5 (1.1, dopo «Audio»): Leggere, Immagini e Audio hanno ognuna le sue categorie. Quelle condivise si dividono.
    this.version(5)
      .stores({})
      .upgrade(async tx => {
        const documents = (await tx.table('documents').toArray()) as Document[]
        const split = splitMediaCategories((await tx.table('categories').toArray()) as Category[], documents)
        await tx.table('categories').bulkPut(split.categories)
        await tx.table('documents').bulkPut(split.documents.filter((d, i) => d !== documents[i]))
      })
    // Versione 6 (1.1, «Riservata» nei file): i PDF, le immagini e gli audio già importati non sono riservati. Nessun indice nuovo.
    this.version(6)
      .stores({})
      .upgrade(async tx => {
        await tx.table('documents').toCollection().modify((d: Record<string, unknown>) => {
          Object.assign(d, upgradeDocument(d))
        })
      })
  }
}

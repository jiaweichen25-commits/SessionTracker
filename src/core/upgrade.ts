/**
 * I valori di partenza per i dati scritti da una versione più vecchia dell'app: dalla v1 le categorie diventano
 * categorie delle task con la stella e le note restano senza titolo, senza categoria e non riservate; dalla 1.0 le task
 * non sono importanti e non hanno avvisi già gestiti; dalla 1.1 prima parte non ci sono PDF. Le categorie dei
 * media, che erano un elenco solo, si dividono tra Leggere, Immagini e Audio. I file importati prima di «Riservata» non sono riservati.
 * Li usano l'aggiornamento del database (db/schema.ts, versioni 2, 3, 5 e 6) e l'import di un backup vecchio (export/backup.ts).
 */
import type { Category, Document, Note, Task } from './model'

/** Una categoria con tipo e forma: quelli che mancano diventano 'task' e 'star'; il resto resta com'è. */
export function upgradeCategory(c: Record<string, unknown>): Category {
  return { kind: 'task', shape: 'star', ...c } as Category
}

/** Una nota con titolo, categoria e "riservata": quelli che mancano diventano '', null e false; il resto resta com'è. */
export function upgradeNote(n: Record<string, unknown>): Note {
  return { title: '', categoryId: null, reserved: false, ...n } as Note
}

/** Una task con "importante" e l'avviso gestito: quelli che mancano diventano false, null e null; il resto resta com'è. */
export function upgradeTask(t: Record<string, unknown>): Task {
  return { important: false, remindedDue: null, remindedAt: null, ...t } as Task
}

/**
 * La scheda di un documento con i campi che un backup vecchio non aveva: quelli che mancano prendono i valori di partenza; il resto
 * resta com'è. Senza `kind` è un PDF, perché i backup fino al 4 hanno solo quelli; pagine e pagina raggiunta vanno solo ai PDF.
 */
export function upgradeDocument(d: Record<string, unknown>): Document {
  const kind = d.kind ?? 'pdf'
  return { size: 0, categoryId: null, reserved: false, ...(kind === 'pdf' ? { pageCount: 0, lastPage: 1 } : {}), ...d, kind } as Document
}

/** Le sezioni che si dividono le categorie condivise. «Video» non c'era ancora, quindi parte senza. */
const SHARED_KINDS = ['pdf', 'image', 'audio'] as const

/**
 * Divide le categorie condivise dei media (`kind` 'media', fino al backup 6 e al database 4) tra le sezioni. Ognuna va dove ha dei
 * file, anche nel Cestino; una mai usata va in tutte, così l'utente sceglie dove tenerla; una eliminata resta una sola. La prima
 * sezione tiene l'id, le altre ne ricevono una copia, e i loro file passano a quella. Il resto torna com'è.
 */
export function splitMediaCategories<C extends object, D extends object>(categories: C[], documents: D[], newId: () => string = () => crypto.randomUUID()): { categories: C[]; documents: D[] } {
  /** Per ogni categoria sdoppiata e ogni sezione, l'id della copia. */
  const copies = new Map<string, string>()
  const key = (id: unknown, kind: unknown): string => `${String(kind)} ${String(id)}`
  const field = (record: object, name: string): unknown => (record as Record<string, unknown>)[name]
  const split = categories.flatMap(c => {
    if (field(c, 'kind') !== 'media') return [c]
    const id = field(c, 'id')
    const used = SHARED_KINDS.filter(kind => documents.some(d => field(d, 'categoryId') === id && field(d, 'kind') === kind))
    const kinds = used.length > 0 ? used : field(c, 'deletedAt') === null ? SHARED_KINDS : SHARED_KINDS.slice(0, 1)
    return kinds.map((kind, i) => {
      if (i === 0) return { ...c, kind }
      const copy = newId()
      copies.set(key(id, kind), copy)
      return { ...c, id: copy, kind }
    })
  })
  return {
    categories: split,
    documents: documents.map(d => {
      const copy = copies.get(key(field(d, 'categoryId'), field(d, 'kind')))
      return copy ? { ...d, categoryId: copy } : d
    }),
  }
}

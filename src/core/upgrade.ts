/**
 * I valori di partenza per i dati scritti da una versione più vecchia dell'app: dalla v1 le categorie diventano
 * categorie delle task con la stella e le note restano senza titolo, senza categoria e non riservate; dalla 1.0 le task
 * non sono importanti e non hanno avvisi già gestiti.
 * Li usano l'aggiornamento del database (db/schema.ts, versioni 2 e 3) e l'import di un backup vecchio (export/backup.ts).
 */
import type { Category, Note, Task } from './model'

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

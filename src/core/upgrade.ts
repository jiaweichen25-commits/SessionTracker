/**
 * I valori di partenza per i dati scritti da una versione più vecchia dell'app (v1): le categorie diventano
 * categorie delle task con la stella; le note restano senza titolo, senza categoria e non riservate.
 * Li usano l'aggiornamento del database (db/schema.ts, versione 2) e l'import di un backup vecchio (export/backup.ts).
 */
import type { Category, Note } from './model'

/** Una categoria con tipo e forma: quelli che mancano diventano 'task' e 'star'; il resto resta com'è. */
export function upgradeCategory(c: Record<string, unknown>): Category {
  return { kind: 'task', shape: 'star', ...c } as Category
}

/** Una nota con titolo, categoria e "riservata": quelli che mancano diventano '', null e false; il resto resta com'è. */
export function upgradeNote(n: Record<string, unknown>): Note {
  return { title: '', categoryId: null, reserved: false, ...n } as Note
}

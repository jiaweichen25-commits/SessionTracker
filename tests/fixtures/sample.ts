/**
 * Dati di esempio per i test dell'interfaccia: mountApp (tests/ui/helpers.ts) li carica di default.
 * Sono le stesse task e giornate del mockup, con oggi mercoledì 9 dicembre 2026.
 */
import type { Entry, Task } from '../../src/core/model'
import type { SessionDb } from '../../src/db/schema'

/**
 * I dati di esempio del mockup (seed() in mockup/index.html), per un repository il cui orologio segna il 2026-12-09.
 * Le righe si scrivono direttamente: giorni passati, voci fatte e valori `since` di task riportate non sono cose che addTask sa creare.
 * loadSample va chiamata dopo ensureDefaults, che crea le tre categorie a cui questi dati si riferiscono per nome.
 */
type CatName = 'Studio' | 'Progetti' | 'Distrazioni'
// una task di esempio: titolo, nome della categoria e, se c'è, la scadenza
const T = (title: string, cat: CatName, due: string | null = null) => ({ title, cat, due })

// chiavi t…: task della giornata; chiavi l…: task di Più avanti (vedi `location` in loadSample)
const TASKS = {
  t1: T('Relazione di laboratorio', 'Studio', '2026-12-08'),
  t2: T('Esercizi di matematica p. 112', 'Studio', '2026-12-10'),
  t3: T('Slide di storia, cap. 4', 'Studio', '2026-12-14'),
  t4: T('ProgettoArcieri2: schermata di login con validazione dei campi e messaggi di errore', 'Progetti'),
  t5: T('Finire il video su Rust', 'Distrazioni'),
  t6: T('Elden Ring: boss del castello', 'Distrazioni'),
  t7: T('Ripasso di inglese', 'Studio'),
  t8: T('Commit su ProgettoArcieri2', 'Progetti'),
  t9: T('Quiz di fisica', 'Studio', '2026-12-08'),
  t10: T('Sistemare il README', 'Progetti'),
  t11: T('Partita a Rocket League', 'Distrazioni'),
  t12: T('Lettura cap. 3 di storia', 'Studio'),
  t13: T('Database di ProgettoArcieri2', 'Progetti'),
  t14: T('Esercizi di inglese, unit 5', 'Studio', '2026-12-07'),
  l1: T("Iscrizione all'esame di inglese", 'Studio', '2026-12-13'),
  l2: T('Tesina di fine anno', 'Studio', '2027-03-03'),
  l3: T('Ripasso per Basi di dati', 'Studio', '2027-05-20'),
  l4: T('ProgettoArcieri2: versione 1.0', 'Progetti', '2027-01-31'),
  l5: T('Portfolio su GitHub', 'Progetti'),
  l6: T('Finire la serie Arcane', 'Distrazioni'),
  l7: T('Zelda al 100%', 'Distrazioni'),
}
type Key = keyof typeof TASKS

/**
 * Ogni giorno elenca le sue voci come le mostra il mockup: prima le da fare, poi le fatte, dalla fatta più di recente.
 * Ogni voce è [task, fatta, since]: un since più vecchio del giorno vuol dire che la task è stata riportata.
 */
const DAYS: Record<string, Array<[Key, boolean, string]>> = {
  '2026-12-07': [['t6', false, '2026-12-06'], ['t12', true, '2026-12-07'], ['t13', true, '2026-12-07'], ['t14', true, '2026-12-07']],
  '2026-12-08': [
    ['t1', false, '2026-12-08'], ['t5', false, '2026-12-08'], ['t6', false, '2026-12-06'],
    ['t9', true, '2026-12-08'], ['t10', true, '2026-12-08'], ['t11', true, '2026-12-08'],
  ],
  '2026-12-09': [
    ['t1', false, '2026-12-08'], ['t2', false, '2026-12-09'], ['t3', false, '2026-12-09'], ['t4', false, '2026-12-09'],
    ['t5', false, '2026-12-08'], ['t6', false, '2026-12-06'], ['t7', true, '2026-12-09'], ['t8', true, '2026-12-09'],
  ],
}

/** L'ultimo backup dei dati di esempio: 6 dicembre 2026 alle 20 (mese 11 = dicembre), cioè "3 giorni fa" visto dal 9. */
export const SAMPLE_LAST_BACKUP = +new Date(2026, 11, 6, 20)

/** Scrive nel database i dati di esempio: task, voci dei tre giorni e impostazioni (riporto di oggi già fatto, ultimo backup). */
export async function loadSample(db: SessionDb): Promise<void> {
  // nome della categoria → id, dalle categorie create da ensureDefaults
  const categoryId = new Map((await db.categories.toArray()).map(c => [c.name, c.id]))
  const taskId = new Map<Key, string>()
  // createdAt segue l'ordine di TASKS: a pari scadenza, Più avanti le mostra in quest'ordine
  const tasks: Task[] = (Object.keys(TASKS) as Key[]).map((key, i) => {
    const t = TASKS[key]
    const id = crypto.randomUUID()
    taskId.set(key, id)
    return {
      id, createdAt: i, updatedAt: i, deletedAt: null,
      title: t.title, categoryId: categoryId.get(t.cat) ?? null, due: t.due, location: key.startsWith('l') ? 'later' : 'day',
    }
  })
  const entries: Entry[] = Object.entries(DAYS).flatMap(([date, rows]) => {
    const [y, m, d] = date.split('-').map(Number)
    // doneAt: le 18 di quel giorno, un minuto prima per ogni posto più in basso, così le fatte restano nell'ordine scritto in DAYS
    const evening = +new Date(y, m - 1, d, 18)
    return rows.map(([key, done, since], position) => ({
      id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null,
      taskId: taskId.get(key)!, date, position, done, doneAt: done ? evening - position * 60_000 : null, since,
    }))
  })
  await db.transaction('rw', db.tasks, db.entries, db.settings, async () => {
    await db.tasks.bulkAdd(tasks)
    await db.entries.bulkAdd(entries)
    // il riporto di oggi risulta già fatto, e l'ultimo backup è quello di SAMPLE_LAST_BACKUP
    await db.settings.bulkPut([
      { key: 'lastRolloverDate', value: '2026-12-09' },
      { key: 'lastBackupAt', value: SAMPLE_LAST_BACKUP },
    ])
  })
}

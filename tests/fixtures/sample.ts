import type { Entry, Task } from '../../src/core/model'
import type { SessionDb } from '../../src/db/schema'

/**
 * The sample data of the mockup (seed() in mockup/index.html), for a repository whose clock says 2026-12-09.
 * Rows are written directly: past days, done entries and carried `since` values are not something addTask can create.
 * Run it after ensureDefaults, which creates the three categories it refers to by name.
 */
type CatName = 'Studio' | 'Progetti' | 'Distrazioni'
const T = (title: string, cat: CatName, due: string | null = null) => ({ title, cat, due })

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

/** Each day lists its entries as the mockup shows them: open ones first, then done ones, newest done first. */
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

export const SAMPLE_LAST_BACKUP = +new Date(2026, 11, 6, 20)

export async function loadSample(db: SessionDb): Promise<void> {
  const categoryId = new Map((await db.categories.toArray()).map(c => [c.name, c.id]))
  const taskId = new Map<Key, string>()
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
    const evening = +new Date(y, m - 1, d, 18)
    return rows.map(([key, done, since], position) => ({
      id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null,
      taskId: taskId.get(key)!, date, position, done, doneAt: done ? evening - position * 60_000 : null, since,
    }))
  })
  await db.transaction('rw', db.tasks, db.entries, db.settings, async () => {
    await db.tasks.bulkAdd(tasks)
    await db.entries.bulkAdd(entries)
    await db.settings.bulkPut([
      { key: 'lastRolloverDate', value: '2026-12-09' },
      { key: 'lastBackupAt', value: SAMPLE_LAST_BACKUP },
    ])
  })
}

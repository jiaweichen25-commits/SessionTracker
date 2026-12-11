/**
 * Controlla il piano del riporto (planRollover in src/core/rollover.ts), senza database:
 * quali task dell'ultimo giorno passano a oggi e in che ordine.
 * Passano solo le non fatte che sono ancora nella giornata e che oggi non ci sono già, ognuna con il suo since.
 */
import type { Entry } from '../../src/core/model'
import { planRollover } from '../../src/core/rollover'

// una voce del giorno con i soli campi che il riporto guarda (il resto manca, da qui `as Entry`); since è il primo giorno in lista
const e = (taskId: string, position: number, done = false, since = '2026-12-08') => ({ taskId, position, done, since }) as Entry

test("porta le non fatte nell'ordine, salta fatte, spostate, eliminate e già presenti", () => {
  // Argomenti: le voci dell'ultimo giorno (b è fatta), le voci già in oggi (d)
  // e le task ancora nella giornata (manca x: spostata in Più avanti o eliminata).
  const plan = planRollover([e('c', 2), e('a', 0), e('b', 1, true), e('x', 3), e('d', 4)], [e('d', 0)], new Set(['a', 'c', 'd']))
  // passano a e c, nell'ordine di position, con il since di prima
  expect(plan).toEqual([{ taskId: 'a', since: '2026-12-08' }, { taskId: 'c', since: '2026-12-08' }])
})

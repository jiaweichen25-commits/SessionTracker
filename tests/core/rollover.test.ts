import type { Entry } from '../../src/core/model'
import { planRollover } from '../../src/core/rollover'

const e = (taskId: string, position: number, done = false, since = '2026-12-08') => ({ taskId, position, done, since }) as Entry

test("porta le non fatte nell'ordine, salta fatte, spostate, eliminate e già presenti", () => {
  const plan = planRollover([e('c', 2), e('a', 0), e('b', 1, true), e('x', 3), e('d', 4)], [e('d', 0)], new Set(['a', 'c', 'd']))
  expect(plan).toEqual([{ taskId: 'a', since: '2026-12-08' }, { taskId: 'c', since: '2026-12-08' }])
})

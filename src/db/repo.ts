import { type DateKey, todayKey } from '../core/dates'
import type { Category, ColorIndex, EntryView, SettingKey, Task } from '../core/model'
import { planRollover } from '../core/rollover'
import type { SessionDb } from './schema'

export interface NewTask {
  title: string
  categoryId: string | null
  due: DateKey | null
}

export type Where = { day: DateKey } | 'later'

const DEFAULT_CATEGORIES: ReadonlyArray<[string, ColorIndex]> = [
  ['Studio', 1],
  ['Progetti', 2],
  ['Distrazioni', 3],
]

const alive = <T extends { deletedAt: number | null }>(r: T | undefined): r is T => !!r && r.deletedAt === null

export function createRepo(db: SessionDb, clock: () => Date) {
  const now = () => clock().getTime()
  const stamp = () => {
    const t = now()
    return { id: crypto.randomUUID(), createdAt: t, updatedAt: t, deletedAt: null }
  }

  /** Position after the last open entry of a day. */
  async function nextOpenPosition(date: DateKey): Promise<number> {
    const open = (await db.entries.where('date').equals(date).toArray()).filter(e => alive(e) && !e.done)
    return open.reduce((max, e) => Math.max(max, e.position), -1) + 1
  }

  return {
    today: (): DateKey => todayKey(clock()),

    async ensureDefaults(): Promise<void> {
      await db.transaction('rw', db.categories, async () => {
        if ((await db.categories.count()) > 0) return
        await db.categories.bulkAdd(
          DEFAULT_CATEGORIES.map(([name, colorIndex], order) => ({ ...stamp(), name, colorIndex, order })),
        )
      })
    },

    async categories(): Promise<Category[]> {
      return (await db.categories.orderBy('order').toArray()).filter(alive)
    },

    async addTask(input: NewTask, where: Where): Promise<Task> {
      const task: Task = {
        ...stamp(),
        title: input.title,
        categoryId: input.categoryId,
        due: input.due,
        location: where === 'later' ? 'later' : 'day',
      }
      await db.transaction('rw', db.tasks, db.entries, async () => {
        await db.tasks.add(task)
        if (where === 'later') return
        const position = await nextOpenPosition(where.day)
        await db.entries.add({ ...stamp(), taskId: task.id, date: where.day, position, done: false, doneAt: null, since: where.day })
      })
      return task
    },

    async updateTask(id: string, patch: Partial<Pick<Task, 'title' | 'categoryId' | 'due'>>): Promise<void> {
      await db.tasks.update(id, { ...patch, updatedAt: now() })
    },

    /** Open entries by position, then done entries, most recently done first. */
    async dayEntries(date: DateKey): Promise<EntryView[]> {
      const entries = (await db.entries.where('date').equals(date).toArray()).filter(alive)
      const tasks = new Map((await db.tasks.bulkGet(entries.map(e => e.taskId))).filter(alive).map(t => [t.id, t]))
      const categories = new Map((await db.categories.toArray()).filter(alive).map(c => [c.id, c]))
      const laterDays = (await db.entries.where('date').above(date).toArray()).filter(alive)
      const carried = new Set(laterDays.map(e => e.taskId))
      const views: EntryView[] = entries.flatMap(e => {
        const task = tasks.get(e.taskId)
        if (!task) return []
        const category = task.categoryId ? (categories.get(task.categoryId) ?? null) : null
        return [{ ...e, task, category, carriedForward: carried.has(e.taskId) }]
      })
      const open = views.filter(v => !v.done).sort((a, b) => a.position - b.position)
      const done = views.filter(v => v.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
      return [...open, ...done]
    },

    async laterTasks(): Promise<Task[]> {
      return (await db.tasks.where('location').equals('later').toArray()).filter(alive)
    },

    /**
     * Carries yesterday's open tasks into today, ahead of anything already added today.
     * The "last day" is the latest recorded day before today, so a long absence lands straight on today.
     */
    async runRollover(): Promise<number> {
      const today = todayKey(clock())
      return db.transaction('rw', db.entries, db.tasks, db.settings, async () => {
        const last = await db.settings.get('lastRolloverDate')
        if (last?.value === today) return 0
        const before = (await db.entries.where('date').below(today).toArray()).filter(alive)
        let created = 0
        if (before.length > 0) {
          const lastDay = before.reduce((max, e) => (e.date > max ? e.date : max), before[0].date)
          const lastDayEntries = before.filter(e => e.date === lastDay)
          const todayEntries = (await db.entries.where('date').equals(today).toArray()).filter(alive)
          const tasks = (await db.tasks.bulkGet([...new Set(lastDayEntries.map(e => e.taskId))])).filter(alive)
          const live = new Set(tasks.filter(t => t.location === 'day').map(t => t.id))
          const plan = planRollover(lastDayEntries, todayEntries, live)
          if (plan.length > 0) {
            const t = now()
            await db.entries.bulkPut(todayEntries.map(e => ({ ...e, position: e.position + plan.length, updatedAt: t })))
            await db.entries.bulkAdd(
              plan.map((p, position) => ({ ...stamp(), taskId: p.taskId, date: today, position, done: false, doneAt: null, since: p.since })),
            )
            created = plan.length
          }
        }
        await db.settings.put({ key: 'lastRolloverDate', value: today })
        return created
      })
    },

    async getSetting<T>(key: SettingKey, fallback: T): Promise<T> {
      const setting = await db.settings.get(key)
      return setting === undefined ? fallback : (setting.value as T)
    },

    async setSetting(key: SettingKey, value: unknown): Promise<void> {
      await db.settings.put({ key, value })
    },
  }
}

export type Repo = ReturnType<typeof createRepo>

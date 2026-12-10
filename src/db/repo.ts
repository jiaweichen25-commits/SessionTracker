import { type DateKey, todayKey } from '../core/dates'
import type { Category, ColorIndex, Entry, EntryView, SettingKey, Task, Undo } from '../core/model'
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

const COLOR_INDEXES: readonly ColorIndex[] = [1, 2, 3, 4, 5, 6, 7, 8]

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

  async function liveTask(taskId: string): Promise<Task> {
    const task = await db.tasks.get(taskId)
    if (!alive(task)) throw new Error(`Task ${taskId} not found`)
    return task
  }

  /** Open entries of a task from a day onwards: the copies a move or a delete takes away. */
  async function openEntriesFrom(taskId: string, fromDate: DateKey): Promise<Entry[]> {
    return (await db.entries.where('taskId').equals(taskId).toArray()).filter(e => alive(e) && !e.done && e.date >= fromDate)
  }

  /** Undo puts back the rows exactly as they were before the action and removes the rows it created. */
  function undoFor(before: { tasks?: Task[]; entries?: Entry[]; createdEntryIds?: string[] }): Undo {
    return async () => {
      await db.transaction('rw', db.tasks, db.entries, async () => {
        if (before.createdEntryIds?.length) await db.entries.bulkDelete(before.createdEntryIds)
        if (before.tasks?.length) await db.tasks.bulkPut(before.tasks)
        if (before.entries?.length) await db.entries.bulkPut(before.entries)
      })
    }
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

    /**
     * Ticking moves the entry to the top of "Completate". Ticking on a past day also removes the copies
     * carried into later days, because the task was in fact done that day. Unticking sends it to the end of the open list.
     */
    async setDone(entryId: string, done: boolean): Promise<Undo> {
      return db.transaction('rw', db.entries, async () => {
        const entry = await db.entries.get(entryId)
        if (!alive(entry)) throw new Error(`Entry ${entryId} not found`)
        const t = now()
        if (!done) {
          const position = await nextOpenPosition(entry.date)
          await db.entries.put({ ...entry, done: false, doneAt: null, position, updatedAt: t })
          return undoFor({ entries: [entry] })
        }
        const laterCopies = (await db.entries.where('taskId').equals(entry.taskId).toArray()).filter(
          e => alive(e) && !e.done && e.date > entry.date,
        )
        await db.entries.put({ ...entry, done: true, doneAt: t, updatedAt: t })
        await db.entries.bulkPut(laterCopies.map(e => ({ ...e, deletedAt: t, updatedAt: t })))
        return undoFor({ entries: [entry, ...laterCopies] })
      })
    },

    /** Moves an open entry to `toIndex` among the open entries of its day; positions become 0…n−1. */
    async reorder(date: DateKey, entryId: string, toIndex: number): Promise<void> {
      await db.transaction('rw', db.entries, async () => {
        const open = (await db.entries.where('date').equals(date).toArray())
          .filter(e => alive(e) && !e.done)
          .sort((a, b) => a.position - b.position)
        const from = open.findIndex(e => e.id === entryId)
        if (from < 0) return
        const [moved] = open.splice(from, 1)
        open.splice(Math.max(0, Math.min(toIndex, open.length)), 0, moved)
        const t = now()
        await db.entries.bulkPut(open.map((e, position) => ({ ...e, position, updatedAt: t })))
      })
    },

    /** The task leaves the day lists from `fromDate` on; done entries and earlier days stay as history. */
    async moveToLater(taskId: string, fromDate: DateKey): Promise<Undo> {
      return db.transaction('rw', db.tasks, db.entries, async () => {
        const task = await liveTask(taskId)
        const open = await openEntriesFrom(taskId, fromDate)
        const t = now()
        await db.tasks.put({ ...task, location: 'later', updatedAt: t })
        await db.entries.bulkPut(open.map(e => ({ ...e, deletedAt: t, updatedAt: t })))
        return undoFor({ tasks: [task], entries: open })
      })
    },

    /** The task joins today at the end of the open list, counting from today. */
    async bringToday(taskId: string): Promise<Undo> {
      const today = todayKey(clock())
      return db.transaction('rw', db.tasks, db.entries, async () => {
        const task = await liveTask(taskId)
        const position = await nextOpenPosition(today)
        const entry: Entry = { ...stamp(), taskId, date: today, position, done: false, doneAt: null, since: today }
        await db.tasks.put({ ...task, location: 'day', updatedAt: now() })
        await db.entries.add(entry)
        return undoFor({ tasks: [task], createdEntryIds: [entry.id] })
      })
    },

    /** Soft delete: the task and its open entries from `fromDate` share one deletedAt, so the trash restores them together. */
    async deleteTask(taskId: string, fromDate: DateKey | null): Promise<Undo> {
      return db.transaction('rw', db.tasks, db.entries, async () => {
        const task = await liveTask(taskId)
        const open = fromDate === null ? [] : await openEntriesFrom(taskId, fromDate)
        const t = now()
        await db.tasks.put({ ...task, deletedAt: t, updatedAt: t })
        await db.entries.bulkPut(open.map(e => ({ ...e, deletedAt: t, updatedAt: t })))
        return undoFor({ tasks: [task], entries: open })
      })
    },

    /** New categories take the first free colour, then cycle through the eight. */
    async addCategory(name: string): Promise<Category> {
      return db.transaction('rw', db.categories, async () => {
        const cats = (await db.categories.toArray()).filter(alive)
        const used = new Set(cats.map(c => c.colorIndex))
        const free = COLOR_INDEXES.find(c => !used.has(c))
        const colorIndex = free ?? (((cats.length % 8) + 1) as ColorIndex)
        const order = cats.reduce((max, c) => Math.max(max, c.order), -1) + 1
        const category: Category = { ...stamp(), name, colorIndex, order }
        await db.categories.add(category)
        return category
      })
    },

    async renameCategory(id: string, name: string): Promise<void> {
      await db.categories.update(id, { name, updatedAt: now() })
    },

    async setCategoryColor(id: string, colorIndex: ColorIndex): Promise<void> {
      await db.categories.update(id, { colorIndex, updatedAt: now() })
    },

    /** The category goes; its tasks stay, without a category. */
    async deleteCategory(id: string): Promise<void> {
      await db.transaction('rw', db.categories, db.tasks, async () => {
        const t = now()
        await db.categories.update(id, { deletedAt: t, updatedAt: t })
        const tasks = await db.tasks.where('categoryId').equals(id).toArray()
        await db.tasks.bulkPut(tasks.map(task => ({ ...task, categoryId: null, updatedAt: t })))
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

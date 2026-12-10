import type { Entry, Task } from '../../src/core/model'
import { createRepo } from '../../src/db/repo'
import { SessionDb } from '../../src/db/schema'

/** A fresh database and a repository whose clock is fixed at 2026-12-09 10:00 (a Wednesday), or follows `clock`. */
export async function freshRepo(clock: () => Date = () => new Date(2026, 11, 9, 10)) {
  const db = new SessionDb('t-' + crypto.randomUUID())
  const repo = createRepo(db, clock)
  await repo.ensureDefaults()
  return { db, repo }
}

/** Writes a task row directly, for states the public API cannot create in one call. */
export async function putTask(db: SessionDb, title: string, over: Partial<Task> = {}): Promise<Task> {
  const task: Task = { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, title, categoryId: null, due: null, location: 'day', ...over }
  await db.tasks.add(task)
  return task
}

export async function putEntry(db: SessionDb, task: Task, date: string, over: Partial<Entry> = {}): Promise<Entry> {
  const entry: Entry = { id: crypto.randomUUID(), createdAt: 0, updatedAt: 0, deletedAt: null, taskId: task.id, date, position: 0, done: false, doneAt: null, since: date, ...over }
  await db.entries.add(entry)
  return entry
}

import Dexie, { type Table } from 'dexie'
import type { Category, Entry, Note, Setting, Task } from '../core/model'

export class SessionDb extends Dexie {
  declare categories: Table<Category, string>
  declare tasks: Table<Task, string>
  declare entries: Table<Entry, string>
  declare notes: Table<Note, string>
  declare settings: Table<Setting, string>

  constructor(name = 'sessiontracker') {
    super(name)
    this.version(1).stores({
      categories: 'id, order',
      tasks: 'id, location, categoryId',
      entries: 'id, date, taskId',
      notes: 'id, createdAt',
      settings: 'key',
    })
  }
}

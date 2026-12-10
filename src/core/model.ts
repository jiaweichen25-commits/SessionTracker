import type { DateKey } from './dates'

export type ColorIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

/** Every record carries a local id and timestamps so a future sync can merge them; deletion is soft. */
interface Stamped {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface Category extends Stamped {
  name: string
  colorIndex: ColorIndex
  order: number
}

export interface Task extends Stamped {
  title: string
  categoryId: string | null
  due: DateKey | null
  location: 'day' | 'later'
}

/** A task's presence in one day ("voce del giorno"). */
export interface Entry extends Stamped {
  taskId: string
  date: DateKey
  position: number
  done: boolean
  doneAt: number | null
  /** The first day this task appeared in a day list; carried copies keep it. */
  since: DateKey
  /** Set when the archive auto-clean sent the whole day to the trash, so the trash can show and restore the day. */
  trashedAsDay?: boolean
}

export interface Note extends Stamped {
  text: string
}

export type SettingKey = 'lastRolloverDate' | 'lastBackupAt' | 'archiveAutoClean'

export interface Setting {
  key: SettingKey
  value: unknown
}

export type EntryView = Entry & { task: Task; category: Category | null; carriedForward: boolean }

export type Undo = () => Promise<void>

import { readonly, shallowRef } from 'vue'
import type { DateKey } from '../core/dates'
import { useLayers } from './layers'

export interface SheetRequest {
  mode: 'new' | 'edit'
  /** Where the task lives: a day list or "Più avanti". */
  dest: 'day' | 'later'
  /** The day the sheet was opened from (the day a new task goes to). */
  date: DateKey
  taskId: string | null
}

type Request =
  | ({ kind: 'task' } & SheetRequest)
  | { kind: 'note'; noteId: string | null }
  | { kind: 'category'; categoryId: string }

/** The one bottom sheet of the app: a task, a note or a category. Each opening gets a new id, so the form starts fresh. */
const request = shallowRef<(Request & { id: number }) | null>(null)
let nextId = 1

function openSheet(r: Request): void {
  request.value = { ...r, id: nextId++ }
  useLayers().open('sheet')
}

export function useTaskSheet() {
  return {
    request: readonly(request),
    open: (r: SheetRequest): void => openSheet({ kind: 'task', ...r }),
  }
}

export function useNoteSheet() {
  return {
    open: (noteId: string | null): void => openSheet({ kind: 'note', noteId }),
  }
}

export function useCategorySheet() {
  return {
    open: (categoryId: string): void => openSheet({ kind: 'category', categoryId }),
  }
}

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

const request = shallowRef<(SheetRequest & { id: number }) | null>(null)
let nextId = 1

/** Opens the task sheet; the app draws it from `request`, and each opening starts from a fresh form. */
export function useTaskSheet() {
  const layers = useLayers()
  return {
    request: readonly(request),
    open(r: SheetRequest): void {
      request.value = { ...r, id: nextId++ }
      layers.open('sheet')
    },
  }
}

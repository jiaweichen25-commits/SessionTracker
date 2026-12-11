/**
 * Apre il pannello dal basso con il contenuto richiesto: una task, una nota o una categoria.
 * Le schermate lo aprono con useTaskSheet, useNoteSheet o useCategorySheet; App.vue legge la richiesta e monta il pannello giusto.
 */

import { readonly, shallowRef } from 'vue'
import type { DateKey } from '../core/dates'
import { useLayers } from './layers'

/** La richiesta per il pannello della task. */
export interface SheetRequest {
  /** 'new': una task nuova; 'edit': la modifica di una task esistente. */
  mode: 'new' | 'edit'
  /** Dove vive la task: una lista del giorno o "Più avanti". */
  dest: 'day' | 'later'
  /** Il giorno da cui si è aperto il pannello (quello in cui va una task nuova). */
  date: DateKey
  /** La task da modificare; null per una task nuova. */
  taskId: string | null
}

/** Una richiesta per il pannello, di uno dei tre tipi; per la nota, null vuol dire una nota nuova. */
type Request =
  | ({ kind: 'task' } & SheetRequest)
  | { kind: 'note'; noteId: string | null }
  | { kind: 'category'; categoryId: string }

/**
 * L'unico pannello dal basso dell'app: una task, una nota o una categoria. Ogni apertura ha un id nuovo, così i campi ripartono da zero.
 * La richiesta resta impostata anche dopo la chiusura, così il pannello può scendere con la sua animazione.
 */
const request = shallowRef<(Request & { id: number }) | null>(null)
let nextId = 1

/** Imposta il contenuto e apre il livello 'sheet'. */
function openSheet(r: Request): void {
  request.value = { ...r, id: nextId++ }
  useLayers().open('sheet')
}

/** Il pannello della task. `request` è la richiesta corrente di qualunque tipo: la legge App.vue. */
export function useTaskSheet() {
  return {
    request: readonly(request),
    open: (r: SheetRequest): void => openSheet({ kind: 'task', ...r }),
  }
}

/** Il pannello di una nota (dalla schermata Note); null apre una nota nuova. */
export function useNoteSheet() {
  return {
    open: (noteId: string | null): void => openSheet({ kind: 'note', noteId }),
  }
}

/** Il pannello di modifica di una categoria (dalle Impostazioni). */
export function useCategorySheet() {
  return {
    open: (categoryId: string): void => openSheet({ kind: 'category', categoryId }),
  }
}

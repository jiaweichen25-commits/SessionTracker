/**
 * Apre il pannello dal basso con il contenuto richiesto: una task, una nota, un documento, o un'immagine, un audio o un video
 * che si sta importando (useTaskSheet, useNoteSheet, useDocumentSheet, useNewMediaSheet).
 * Il pannello della categoria (useCategorySheet) è a parte: si apre sopra quello della task o della nota, dai chip.
 * App.vue legge le richieste e monta i pannelli giusti.
 */

import { readonly, shallowRef } from 'vue'
import type { DateKey } from '../core/dates'
import type { CategoryKind, DocumentKind } from '../core/model'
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

/** Un'immagine, un audio o un video che si sta importando, da mostrare nel pannello «Nuova immagine», «Nuovo audio» o «Nuovo video». */
export interface MediaDraft {
  kind: 'image' | 'audio' | 'video'
  /** L'anteprima di un'immagine o di un video; null se non c'è, e per un audio. */
  thumb: string | null
  /** Il nome che resta se l'utente non ne scrive uno: quello del file, senza estensione, o la data dell'import se è solo un numero. */
  fallbackName: string
  /** La categoria già scelta: quella del filtro attivo, o null. */
  categoryId: string | null
  /** Vero se si importa dal filtro «Riservata»: l'interruttore parte acceso. */
  reserved: boolean
}

/** Quello che l'utente ha deciso in quel pannello; `name` è senza spazi ai lati, e vuoto vuol dire «resta il nome del file». */
export interface MediaChoice {
  name: string
  categoryId: string | null
  reserved: boolean
}

/** Una richiesta per il pannello, di uno dei quattro tipi; per la nota, null vuol dire una nota nuova. */
type Request =
  | ({ kind: 'task' } & SheetRequest)
  | { kind: 'note'; noteId: string | null; categoryId: string | null; reserved: boolean }
  | { kind: 'document'; documentId: string; documentKind: DocumentKind }
  | { kind: 'newMedia'; draft: MediaDraft }

/**
 * Il pannello dal basso dell'app: una task, una nota, un documento. Ogni apertura ha un id nuovo, così i campi ripartono da zero.
 * La richiesta resta impostata anche dopo la chiusura, così il pannello può scendere con la sua animazione.
 */
const request = shallowRef<(Request & { id: number }) | null>(null)
let nextId = 1

/** Imposta il contenuto e apre il livello 'sheet'. */
function openSheet(r: Request): void {
  // Il pannello è uno solo: se si apriva «Nuova immagine» o «Nuovo audio», questo ne prende il posto e chi la aspettava riceve null.
  mediaDone(null)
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

/**
 * Il pannello di una nota (dalla schermata Note); null apre una nota nuova, che parte nella categoria `opts.categoryId`
 * (il filtro attivo), oppure con «Riservata» già acceso se `opts.reserved` (il filtro «Riservata»).
 */
export function useNoteSheet() {
  return {
    open: (noteId: string | null, opts: { categoryId?: string | null; reserved?: boolean } = {}): void =>
      openSheet({ kind: 'note', noteId, categoryId: opts.categoryId ?? null, reserved: opts.reserved ?? false }),
  }
}

/** Il pannello di un PDF, di un'immagine o di un audio (dalla pressione lunga su una riga dell'elenco): rinomina, categoria, elimina. Il tipo dà subito il titolo giusto, prima che la scheda arrivi. */
export function useDocumentSheet() {
  return {
    open: (documentId: string, documentKind: DocumentKind): void => openSheet({ kind: 'document', documentId, documentKind }),
  }
}

/** Chi aspetta la risposta di «Nuova immagine» o «Nuovo audio» (l'import). */
let mediaWaiter: ((choice: MediaChoice | null) => void) | null = null

/** Chiude quell'attesa: con la scelta dell'utente, o null. Una seconda chiamata non fa niente. */
function mediaDone(choice: MediaChoice | null): void {
  const waiter = mediaWaiter
  mediaWaiter = null
  waiter?.(choice)
}

/**
 * Il pannello «Nuova immagine» o «Nuovo audio», durante l'import di un file solo. `open` si risolve una volta sola: con la scelta dopo «Salva»,
 * con null in ogni altro caso (Annulla, Indietro, il velo, un altro pannello aperto al suo posto). `done` lo chiama App.vue.
 */
export function useNewMediaSheet() {
  return {
    open(draft: MediaDraft): Promise<MediaChoice | null> {
      openSheet({ kind: 'newMedia', draft })
      return new Promise(resolve => {
        mediaWaiter = resolve
      })
    },
    done: mediaDone,
  }
}

/** Il pannello della categoria: una nuova, di un tipo ("Nuova" nei chip), o la modifica di una esistente (pressione lunga sul chip). */
export type CategoryRequest = { mode: 'new'; kind: CategoryKind } | { mode: 'edit'; categoryId: string }

/** La richiesta del pannello della categoria; resta impostata dopo la chiusura, così il pannello scende con la sua animazione. */
const categoryRequest = shallowRef<(CategoryRequest & { id: number }) | null>(null)
/** Chi aspetta la chiusura del pannello della categoria (il chip che l'ha aperto). */
let categoryWaiter: ((createdId: string | null) => void) | null = null

/** Chiude l'attesa del pannello della categoria: con l'id della categoria creata, o null. Una seconda chiamata non fa niente. */
function categoryDone(createdId: string | null): void {
  const waiter = categoryWaiter
  categoryWaiter = null
  waiter?.(createdId)
}

/**
 * Il pannello della categoria, sopra quello della task o della nota. `open` si risolve quando il pannello si chiude:
 * con l'id della categoria appena creata (solo "Nuova" seguita da Salva), altrimenti con null. `done` lo chiama App.vue.
 */
export function useCategorySheet() {
  return {
    request: readonly(categoryRequest),
    open(r: CategoryRequest): Promise<string | null> {
      categoryDone(null)
      categoryRequest.value = { ...r, id: nextId++ }
      useLayers().open('categorySheet')
      return new Promise(resolve => {
        categoryWaiter = resolve
      })
    },
    done: categoryDone,
  }
}

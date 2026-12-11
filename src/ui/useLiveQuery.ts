/**
 * Collega una lettura del database (Dexie) a un valore reattivo di Vue, che si aggiorna da solo quando i dati cambiano.
 * La usano App.vue, le schermate e alcuni componenti (ArchiveDay, CategoryChips) per mostrare dati sempre attuali.
 */

import { liveQuery } from 'dexie'
import { onScopeDispose, shallowRef, type Ref } from 'vue'

/**
 * Il risultato di `query`, tenuto aggiornato da Dexie ogni volta che cambiano le tabelle che ha letto; si ferma con il componente.
 * Finché arriva la prima risposta (sempre dopo, in modo asincrono) vale `initial`.
 */
export function useLiveQuery<T>(query: () => Promise<T>, initial: T): Ref<T> {
  const value = shallowRef(initial) as Ref<T>
  const subscription = liveQuery(query).subscribe({
    next: result => {
      value.value = result
    },
    // Se una lettura fallisce, il valore resta quello di prima e l'errore va nella console.
    error: err => console.error(err),
  })
  onScopeDispose(() => subscription.unsubscribe())
  return value
}

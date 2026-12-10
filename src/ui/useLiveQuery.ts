import { liveQuery } from 'dexie'
import { onScopeDispose, shallowRef, type Ref } from 'vue'

/** The result of `query`, kept up to date by Dexie whenever the tables it read change; stops with the component. */
export function useLiveQuery<T>(query: () => Promise<T>, initial: T): Ref<T> {
  const value = shallowRef(initial) as Ref<T>
  const subscription = liveQuery(query).subscribe({
    next: result => {
      value.value = result
    },
    error: err => console.error(err),
  })
  onScopeDispose(() => subscription.unsubscribe())
  return value
}

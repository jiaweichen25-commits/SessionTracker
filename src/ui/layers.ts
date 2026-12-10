import { readonly, ref } from 'vue'
import { popBackEntries, pushBackEntry } from '../platform/backButton'

/** Everything that opens above the day and closes with Back, topmost last. */
export type LayerName = 'drawer' | 'sheet' | 'dialog' | 'later' | 'notes' | 'archive' | 'archiveDay' | 'export' | 'settings' | 'trash'

/** Where the menu leads: the day, or a full screen that opens above it. */
export type Destination = 'day' | 'later' | 'notes' | 'archive' | 'export' | 'settings'

const DESTINATIONS: readonly LayerName[] = ['later', 'notes', 'archive', 'export', 'settings']
export const isDestination = (n: LayerName): n is Exclude<Destination, 'day'> => DESTINATIONS.includes(n)

/** Full screens that open above the day (the trash opens from the settings). */
export type ScreenLayer = Exclude<Destination, 'day'> | 'trash'
export const isScreen = (n: LayerName): n is ScreenLayer => isDestination(n) || n === 'trash'

const stack = ref<LayerName[]>([])

function open(n: LayerName): void {
  if (stack.value.includes(n)) return
  stack.value.push(n)
  pushBackEntry()
}

function close(): void {
  if (stack.value.length === 0) return
  stack.value.pop()
  popBackEntries(1)
}

function closeAll(): void {
  const n = stack.value.length
  if (n === 0) return
  stack.value = []
  popBackEntries(n)
}

const isOpen = (n: LayerName): boolean => stack.value.includes(n)

export function useLayers() {
  return { stack: readonly(stack), open, close, closeAll, isOpen }
}

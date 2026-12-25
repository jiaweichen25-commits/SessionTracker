/**
 * La pila dei livelli aperti sopra la giornata: menù, pannello, dialog e schermate. Indietro chiude sempre quello in cima.
 * La usano App.vue, le schermate e i componenti tramite useLayers(). Sul web ogni livello ha anche una voce
 * nella cronologia del browser (vedi platform/backButton.ts).
 */

import { readonly, ref } from 'vue'
import { popBackEntries, pushBackEntry } from '../platform/backButton'

/** Tutto ciò che si apre sopra la giornata e si chiude con Indietro; nella pila, quello in cima è l'ultimo. 'categorySheet' è il pannello della categoria, che si apre sopra quello della task o della nota. */
export type LayerName = 'drawer' | 'sheet' | 'categorySheet' | 'dialog' | 'later' | 'notes' | 'archive' | 'archiveDay' | 'read' | 'reader' | 'images' | 'viewer' | 'audio' | 'player' | 'export' | 'settings' | 'trash'

/** Dove porta il menù: la giornata, o una schermata intera che si apre sopra di lei. */
export type Destination = 'day' | 'later' | 'notes' | 'archive' | 'read' | 'images' | 'audio' | 'export' | 'settings'

const DESTINATIONS: readonly LayerName[] = ['later', 'notes', 'archive', 'read', 'images', 'audio', 'export', 'settings']
/** Vero per i livelli che sono voci del menù. */
export const isDestination = (n: LayerName): n is Exclude<Destination, 'day'> => DESTINATIONS.includes(n)

/** Le schermate intere che si aprono sopra la giornata (il Cestino si apre dalle Impostazioni, il lettore da «Leggere», un'immagine da «Immagini», il lettore degli audio da «Audio» o dalla barretta). */
export type ScreenLayer = Exclude<Destination, 'day'> | 'trash' | 'reader' | 'viewer' | 'player'
/** Vero per i livelli che sono schermate intere. La giornata dell'Archivio ('archiveDay') non conta: la gestisce ArchiveScreen. */
export const isScreen = (n: LayerName): n is ScreenLayer => isDestination(n) || n === 'trash' || n === 'reader' || n === 'viewer' || n === 'player'

/** La pila, condivisa da tutta l'app: l'ultimo elemento è il livello in cima. */
const stack = ref<LayerName[]>([])

/** Apre un livello in cima (se è già aperto non fa nulla); sul web aggiunge la voce di cronologia che Indietro toglierà. */
function open(n: LayerName): void {
  if (stack.value.includes(n)) return
  stack.value.push(n)
  pushBackEntry()
}

/** Chiude il livello in cima, come Indietro. */
function close(): void {
  if (stack.value.length === 0) return
  stack.value.pop()
  popBackEntries(1)
}

/** Chiude tutti i livelli insieme (es. quando dal menù si va in un'altra schermata). */
function closeAll(): void {
  const n = stack.value.length
  if (n === 0) return
  stack.value = []
  popBackEntries(n)
}

/** Vero se il livello è aperto, anche se non è in cima. */
const isOpen = (n: LayerName): boolean => stack.value.includes(n)

/** Chiude un livello con tutto quello che ha sopra; se non è aperto non fa niente. */
function closeFrom(n: LayerName): void {
  while (isOpen(n)) close()
}

/** Accesso alla pila: `stack` è in sola lettura e cambia solo con open, close, closeFrom e closeAll. */
export function useLayers() {
  return { stack: readonly(stack), open, close, closeFrom, closeAll, isOpen }
}

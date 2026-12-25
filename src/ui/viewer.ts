/**
 * Quali immagini sta scorrendo lo schermo intero. La schermata «Immagini» lo imposta con `open(items, start)`, che apre anche
 * il livello 'viewer'; App.vue monta ImageViewerScreen. L'elenco si fissa all'apertura (spec Immagini §7.6): un import che
 * finisce intanto non sposta le immagini sotto il dito.
 */
import { readonly, type Ref, shallowRef } from 'vue'
import { useLayers } from './layers'

/** Un'immagine da scorrere: il nome da mostrare e il suo file nella cartella privata. */
export interface ViewerItem {
  name: string
  fileName: string
}

/** Restano impostate dopo la chiusura, così la schermata può uscire con la sua animazione. */
const items = shallowRef<readonly ViewerItem[]>([])
const start = shallowRef(1)
/** Vero se sono riservate: normali e riservate non si scorrono mai insieme, quindi vale per tutte. */
const reserved = shallowRef(false)

/** Le immagini a schermo intero: `items` nell'ordine in cui si scorrono, `start` quella da cui si parte (da 1), `reserved` se sono riservate. */
export function useViewer() {
  return {
    items: items as Readonly<Ref<readonly ViewerItem[]>>,
    start: readonly(start),
    reserved: readonly(reserved),
    open(list: ViewerItem[], first: number, areReserved: boolean): void {
      items.value = list
      start.value = first
      reserved.value = areReserved
      useLayers().open('viewer')
    },
  }
}

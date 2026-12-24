/**
 * Quale PDF sta leggendo il lettore. La schermata «Leggere» lo imposta con `open(id)`, che apre anche il livello
 * 'reader'; App.vue monta PdfReaderScreen su quel PDF. È un file a parte, non in sheets.ts, perché il lettore
 * è una schermata intera, non un pannello dal basso.
 */
import { readonly, shallowRef } from 'vue'
import { useLayers } from './layers'

/** Il PDF aperto nel lettore; resta impostato dopo la chiusura, così la schermata può uscire con la sua animazione. */
const documentId = shallowRef<string | null>(null)

/** Vero mentre il PDF è a schermo intero: lo cambia PdfReaderScreen, e App.vue toglie la barretta dell'audio. */
const full = shallowRef(false)

/** Il lettore: `open(id)` apre il PDF, `documentId` dice quale sta leggendo, `full` se è a schermo intero. */
export function useReader() {
  return {
    documentId: readonly(documentId),
    full,
    open(id: string): void {
      documentId.value = id
      useLayers().open('reader')
    },
  }
}

/**
 * Quale video si sta guardando. La schermata «Video» lo imposta con `open(doc)`, che apre anche il livello 'watch'; App.vue monta
 * VideoPlayerScreen. La scheda è quella del momento in cui si è aperto: punto e velocità, da lì in poi, li tiene la riproduzione.
 */
import { readonly, type Ref, shallowRef } from 'vue'
import type { VideoDocument } from '../core/model'
import { useLayers } from './layers'

/** Resta impostata dopo la chiusura, così la schermata può uscire con la sua animazione. */
const doc = shallowRef<VideoDocument | null>(null)

/** Il video nel lettore, e come aprirne uno. */
export function useWatching() {
  return {
    doc: readonly(doc) as Readonly<Ref<VideoDocument | null>>,
    open(video: VideoDocument): void {
      doc.value = video
      useLayers().open('watch')
    },
  }
}

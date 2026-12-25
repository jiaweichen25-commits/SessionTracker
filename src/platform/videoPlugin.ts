/**
 * Il plugin Java "Video" (android/.../VideoPlugin.java) visto da TypeScript: i comandi, gli eventi e i codici dei suoi errori.
 * Lo usano solo videos.ts e orientation.ts, e solo su Android.
 */
import { type PluginListenerHandle, registerPlugin } from '@capacitor/core'

export interface VideoPlugin {
  /** Apre il selettore del telefono; elenco vuoto se l'utente annulla. `token` è il nome provvisorio di un originale, finché non lo si libera. */
  pick(): Promise<{ files: { token: string; name: string; size?: number }[] }>
  /** Falso se l'originale non è un file del telefono, ma arriva da un'altra app un pezzo alla volta. */
  isLocal(o: { token: string }): Promise<{ local: boolean }>
  /** Copia un originale nella cartella privata e risponde con i byte scritti. `size` è la grandezza detta dal selettore, per l'avanzamento. Fallisce anche se arriva tagliato, e con il codice CANCELLED o NO_SPACE; il pezzo lo cancella lei. */
  copy(o: { token: string; fileName: string; size?: number }): Promise<{ size: number }>
  cancelCopy(): Promise<void>
  freeSpace(): Promise<{ bytes: number }>
  releasePicked(o: { token: string }): Promise<void>
  orient(o: { to: 'landscape' | 'portrait' | 'free' }): Promise<void>
  /** Con `on` il telefono avvisa se si staccano le cuffie, e il loro tasto non va all'audio. */
  watching(o: { on: boolean }): Promise<void>
  addListener(event: 'progress', cb: (e: { fileName: string; fraction: number }) => void): Promise<PluginListenerHandle>
  addListener(event: 'headphonesOut' | 'headphoneButton', cb: () => void): Promise<PluginListenerHandle>
}

/** Si crea al primo uso, come gli altri plugin: i test che fingono @capacitor/core senza registerPlugin importano l'app. */
let created: VideoPlugin | undefined
export const videoPlugin = (): VideoPlugin => (created ??= registerPlugin<VideoPlugin>('Video'))

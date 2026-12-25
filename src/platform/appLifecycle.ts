/**
 * Quando l'app va in secondo piano e quando torna: su Android con gli eventi pause e resume di @capacitor/app,
 * nel browser con visibilitychange. Lo usano ui/reserved.ts, per richiudere ciò che è riservato dopo più di un minuto
 * fuori dall'app, e ui/player.ts per i punti degli audio.
 */
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

/** Collega `cb` all'evento di Android o allo stato della pagina nel browser; restituisce la funzione che lo scollega. */
function listen(event: 'pause' | 'resume', state: DocumentVisibilityState, cb: () => void): () => void {
  if (Capacitor.isNativePlatform()) {
    // Due chiamate separate: i tipi di addListener distinguono gli eventi per nome e non accettano un'unione.
    const handle = event === 'pause' ? App.addListener('pause', cb) : App.addListener('resume', cb)
    return () => void handle.then(h => h.remove())
  }
  const onChange = () => {
    if (document.visibilityState === state) cb()
  }
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

/** `cb` parte quando l'app va in secondo piano (Home, un'altra app, schermo spento). */
export function onAppHidden(cb: () => void): () => void {
  return listen('pause', 'hidden', cb)
}

/** `cb` parte quando l'app torna in primo piano. */
export function onAppVisible(cb: () => void): () => void {
  return listen('resume', 'visible', cb)
}

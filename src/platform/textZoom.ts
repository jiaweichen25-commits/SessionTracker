/**
 * La dimensione del testo: su Android l'app segue la dimensione del carattere scelta nelle impostazioni del telefono,
 * come chiede il brief. La chiama main.ts prima di montare l'app. Nel browser non fa niente (lo zoom lo gestisce il browser).
 */
import { Capacitor } from '@capacitor/core'
import { TextZoom } from '@capacitor/text-zoom'

/** Legge lo zoom del testo preferito dal telefono (es. 1.3 per il 130%) e lo applica alla WebView. */
export async function applySystemTextZoom(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    const { value } = await TextZoom.getPreferred()
    await TextZoom.set({ value })
  } catch (err) {
    // Senza il plugin l'app si apre lo stesso, con il testo alla dimensione normale.
    console.error(err)
  }
}

/**
 * Lo schermo intero del lettore di PDF e delle immagini: su Android nasconde le barre di sistema (stato e gesti) e le rimette.
 * Lo usano PdfReaderScreen e ImageViewerScreen. Nel browser non fa niente: lì le barre non ci sono.
 * Nessun plugin nuovo: SystemBars è già in @capacitor/core, lo stesso che usa systemBars.ts.
 *
 * Attenzione: mentre le barre sono nascoste Android disattiva i gesti Indietro e Home (misurato, spec §5),
 * quindi dallo schermo intero si esce solo con il pulsantino dell'app.
 */
import { Capacitor, SystemBars } from '@capacitor/core'

/** Nasconde le barre di sistema. Se il plugin non risponde l'app va avanti lo stesso: l'errore finisce in console. */
export async function enterFullscreen(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await SystemBars.hide()
  } catch (err) {
    console.error(err)
  }
}

/** Rimette le barre di sistema. */
export async function exitFullscreen(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await SystemBars.show()
  } catch (err) {
    console.error(err)
  }
}

/**
 * Le icone della barra di stato (ora, batteria) e della barra dei gesti su Android. Di base Android le colora secondo
 * il tema del telefono; ma l'app può avere un tema diverso (il pulsante della Giornata, ui/theme.ts), e allora le icone
 * resterebbero bianche su fondo chiaro, o nere su fondo scuro. ui/theme.ts la chiama a ogni cambio di tema.
 * Nel browser non fa niente.
 */
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'

/** Colora le icone delle barre di sistema per il tema dell'app: scure sul tema chiaro, chiare sul tema scuro. */
export function setSystemBarsTheme(theme: 'light' | 'dark'): void {
  if (!Capacitor.isNativePlatform()) return
  // SystemBarsStyle.Dark vuol dire "barre scure", quindi icone chiare; Light il contrario.
  SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(err => {
    // Se il plugin non risponde restano i colori di Android: meglio che fermare l'app.
    console.error(err)
  })
}

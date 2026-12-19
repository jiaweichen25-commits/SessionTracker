/**
 * Configurazione di Capacitor, che impacchetta l'app web (la cartella dist/ creata da `npm run build`) come app Android.
 * `appId` è l'identificativo del pacchetto sul telefono; `appName` il nome sotto l'icona.
 * Dopo ogni `npm run build`, `npx cap sync android` copia il sito aggiornato nel progetto android/.
 * LocalNotifications.smallIcon: l'icona degli avvisi nella barra di stato (android/app/src/main/res/drawable/ic_stat_important.xml).
 */
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sessiontracker.app',
  appName: 'SessionTracker',
  webDir: 'dist',
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_important',
    },
  },
};

export default config;

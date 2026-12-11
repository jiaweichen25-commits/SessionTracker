/**
 * Configurazione di Capacitor, che impacchetta l'app web (la cartella dist/ creata da `npm run build`) come app Android.
 * `appId` è l'identificativo del pacchetto sul telefono; `appName` il nome sotto l'icona.
 * Dopo ogni `npm run build`, `npx cap sync android` copia il sito aggiornato nel progetto android/.
 */
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sessiontracker.app',
  appName: 'SessionTracker',
  webDir: 'dist'
};

export default config;

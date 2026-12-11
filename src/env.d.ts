/**
 * Tipi globali per TypeScript: quelli di Vite (vite/client), i file .vue e la costante __APP_VERSION__.
 * Li leggono solo l'editor e il controllo dei tipi (vue-tsc): nell'app non finisce niente di questo file.
 */
/// <reference types="vite/client" />
/** Per gli strumenti che non conoscono i file .vue: importarne uno dà un componente Vue. */
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

/** La versione dell'app da package.json, inserita da Vite (vite.config.ts → define). */
declare const __APP_VERSION__: string

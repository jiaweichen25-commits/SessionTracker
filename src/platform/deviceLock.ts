/**
 * Ciò che è riservato (note, PDF, immagini, audio): impronta o PIN del telefono per aprirlo, e schermo protetto (niente screenshot,
 * anteprima coperta tra le app recenti) mentre è aperto. Su Android passa dal plugin Java DeviceLock
 * (android/.../DeviceLockPlugin.java). Nel browser l'impronta non esiste: si apre senza richiesta.
 * Lo usano ui/reserved.ts, l'interruttore «Riservata» (ReservedSwitch.vue), gli elenchi dei media e la schermata Esporta (backup con contenuti riservati).
 */
import { Capacitor, registerPlugin } from '@capacitor/core'

/** Il plugin Java. */
interface DeviceLockPlugin {
  /** available: il telefono ha un blocco schermo (impronta, volto, PIN, sequenza o password). */
  isAvailable(): Promise<{ available: boolean }>
  /** La richiesta di sistema di Android, con `reason` come titolo; ok: riconosciuto. */
  authenticate(options: { reason: string }): Promise<{ ok: boolean }>
  /** Attiva o toglie FLAG_SECURE sulla finestra dell'app. */
  setSecure(options: { on: boolean }): Promise<void>
}

/** Il plugin si registra al primo uso, non quando il modulo si carica: chi importa il pannello della nota (anche nei test) non ne ha bisogno. */
let plugin: DeviceLockPlugin | undefined
const deviceLock = (): DeviceLockPlugin => (plugin ??= registerPlugin<DeviceLockPlugin>('DeviceLock'))

/** Vero se il telefono ha un blocco schermo; nel browser sempre vero. Se il plugin non risponde, falso: niente note riservate nuove. */
export async function lockAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true
  try {
    return (await deviceLock().isAvailable()).available
  } catch (err) {
    console.error(err)
    return false
  }
}

/**
 * Chiede impronta o PIN; vero se riconosciuti. Nel browser sempre vero. Senza blocco schermo (tolto dopo aver reso
 * riservata una nota) vero senza richiesta: non c'è niente da chiedere. Se il plugin non risponde, falso: la nota resta chiusa.
 */
export async function unlock(reason: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true
  try {
    if (!(await deviceLock().isAvailable()).available) return true
    return (await deviceLock().authenticate({ reason })).ok
  } catch (err) {
    console.error(err)
    return false
  }
}

/** Schermo protetto acceso o spento; nel browser non fa niente. Un errore si scrive nella console e non ferma l'app. */
export async function setSecureScreen(on: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await deviceLock().setSecure({ on })
  } catch (err) {
    console.error(err)
  }
}

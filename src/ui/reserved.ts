/**
 * Le regole di «Riservata», uguali per le note, i PDF, le immagini e gli audio: impronta o PIN per aprire, schermo protetto
 * mentre qualcosa di riservato è aperto, e la regola del minuto (dopo più di un minuto fuori dall'app si richiude).
 * Le usano le schermate con un elenco, i pannelli e i lettori; l'interruttore è components/ReservedSwitch.vue.
 */
import { onUnmounted, watch } from 'vue'
import { onAppHidden, onAppVisible } from '../platform/appLifecycle'
import { setSecureScreen, unlock } from '../platform/deviceLock'

/** Il filtro della categoria speciale «Riservata»: non è un record delle categorie, solo un valore del filtro di un elenco. */
export const RESERVED = 'reserved'
/** Quanto si può restare fuori dall'app senza che ciò che è riservato si richiuda. */
export const RELOCK_MS = 60_000

/** Vero mentre si aspetta la risposta a impronta o PIN. */
let asking = false

/** Chiede impronta o PIN, con `reason` come titolo; vero se riconosciuti. Con una richiesta già aperta (un doppio tocco) risponde subito no. */
export async function askUnlock(reason: string): Promise<boolean> {
  if (asking) return false
  asking = true
  try {
    return await unlock(reason)
  } finally {
    asking = false
  }
}

/** Quante cose riservate sono aperte: un pannello può stare sopra un lettore, e chiuderne una non deve scoprire l'altra. */
let holders = 0

/** Schermo protetto (niente screenshot, anteprima coperta tra le app recenti) finché `active` è vero e il componente è montato. */
export function useSecureScreen(active: () => boolean): void {
  let held = false
  const hold = (on: boolean): void => {
    if (on === held) return
    held = on
    holders += on ? 1 : -1
    // Si parla con Android solo al primo che la chiede e all'ultimo che la lascia.
    if (holders === (on ? 1 : 0)) void setSecureScreen(on)
  }
  watch(active, hold, { immediate: true })
  onUnmounted(() => hold(false))
}

/** Quando si è usciti dall'app l'ultima volta. Lo si segna sempre, anche senza niente di riservato aperto: qualcosa può aprirsi ad app già nascosta (un import lungo). */
let hiddenAt: number | null = null
onAppHidden(() => (hiddenAt = Date.now()))

/**
 * La regola del minuto: se si torna nell'app dopo più di RELOCK_MS e `active` è vero, parte `onExpire`.
 * Entro il minuto non succede niente (es. si è incollata una password in un'altra app).
 */
export function useRelock(active: () => boolean, onExpire: () => void): void {
  onUnmounted(
    onAppVisible(() => {
      if (hiddenAt !== null && Date.now() - hiddenAt > RELOCK_MS && active()) onExpire()
    }),
  )
}

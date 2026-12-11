/**
 * Tiene aggiornata la data di oggi mentre l'app resta aperta, anche a cavallo della mezzanotte.
 * La usa App.vue, che passa `today` a tutte le schermate.
 */

import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { onScopeDispose, readonly, type Ref, shallowRef } from 'vue'
import type { DateKey } from '../core/dates'
import { useRepo } from './repo'

/** Millisecondi da `now` alla prossima mezzanotte locale. */
function untilMidnight(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()
}

/**
 * La data di oggi, sempre aggiornata: si controlla subito dopo mezzanotte, quando la pagina torna visibile e quando Android
 * riprende l'app. Quando il giorno cambia gira prima il riporto, così il giorno nuovo si apre con le task non finite di ieri.
 */
export function useDayClock(): Readonly<Ref<DateKey>> {
  const repo = useRepo()
  const today = shallowRef(repo.today())
  let timer: ReturnType<typeof setTimeout> | undefined
  // Diventa vero quando il componente se ne va: un check() ancora in corso non riprogramma il timer.
  let stopped = false

  // Due controlli insieme (es. ripresa e pagina visibile) non fanno danni: il riporto gira una volta sola al giorno.
  async function check(): Promise<void> {
    const day = repo.today()
    if (day !== today.value) {
      try {
        await repo.runRollover()
      } catch (err) {
        console.error(err)
      }
      today.value = day
    }
    schedule()
  }

  // Un secondo di margine dopo la mezzanotte, così repo.today() vede già il giorno nuovo.
  function schedule(): void {
    clearTimeout(timer)
    if (!stopped) timer = setTimeout(() => void check(), untilMidnight(new Date()) + 1000)
  }

  const onVisibility = () => {
    if (document.visibilityState === 'visible') void check()
  }
  document.addEventListener('visibilitychange', onVisibility)
  // Con l'app in background i timer possono restare fermi: alla ripresa (solo nell'app Android) si ricontrolla.
  const resume = Capacitor.isNativePlatform() ? App.addListener('resume', () => void check()) : null
  schedule()

  onScopeDispose(() => {
    stopped = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    void resume?.then(handle => handle.remove())
  })
  return readonly(today)
}

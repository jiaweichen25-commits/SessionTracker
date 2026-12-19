/**
 * Il ricalcolo automatico degli avvisi delle task importanti (spec 1.1 §7.4). Una query live guarda le task e l'orario
 * degli avvisi: a ogni cambio (spunta, Annulla, scadenza, «Importante», Cestino, riporto, import di un backup, orario
 * nelle Impostazioni) e a ogni ritorno in primo piano, rifà il calcolo di core/reminders.ts e riprogramma tutto con
 * platform/reminders.ts. Toccare un avviso riporta alla Giornata. La chiama App.vue, una volta.
 */
import { liveQuery } from 'dexie'
import { onScopeDispose } from 'vue'
import { planReminders } from '../core/reminders'
import { onAppVisible } from '../platform/appLifecycle'
import { onReminderTapped, scheduleReminders } from '../platform/reminders'
import { useLayers } from './layers'
import { useRepo } from './repo'

/** L'orario degli avvisi se l'utente non l'ha mai cambiato. */
export const DEFAULT_REMINDER_TIME = '09:00'

/** Collega il ricalcolo degli avvisi ai dati e al ciclo di vita dell'app; si ferma con il componente che la chiama. */
export function useReminderSync(): void {
  const repo = useRepo()
  const layers = useLayers()
  // Un ricalcolo alla volta: se ne arriva un altro mentre uno è in corso, se ne fa uno solo alla fine.
  let running = false
  let again = false

  /** Legge le task e l'orario, programma gli avvisi e poi segna le scadenze avvisate. */
  async function recompute(): Promise<void> {
    if (running) {
      again = true
      return
    }
    running = true
    try {
      do {
        again = false
        const [tasks, time] = await Promise.all([repo.reminderTasks(), repo.getSetting('reminderTime', DEFAULT_REMINDER_TIME)])
        const plan = planReminders(tasks, time, repo.now())
        // Si segna solo ciò che è stato davvero programmato: con le notifiche negate (o un errore del plugin) niente si segna,
        // e un avviso «subito» resta da mandare al prossimo ricalcolo (per esempio al ritorno dalle Impostazioni di Android).
        // Segnare cambia le task e fa ripartire la query, ma al giro dopo non c'è più niente da segnare: il ciclo si ferma.
        const scheduled = await scheduleReminders(plan.reminders, plan.keep)
        if (scheduled && plan.mark.length > 0) await repo.markReminded(plan.mark)
      } while (again)
    } catch (err) {
      console.error(err)
    } finally {
      running = false
    }
  }

  // La query live serve solo a sapere quando qualcosa è cambiato: il ricalcolo rilegge i dati da sé.
  const subscription = liveQuery(() => Promise.all([repo.reminderTasks(), repo.getSetting('reminderTime', DEFAULT_REMINDER_TIME)])).subscribe({
    next: () => void recompute(),
    error: err => console.error(err),
  })
  // Al ritorno in primo piano il tempo è passato: un avviso può essere diventato «subito», o la scadenza passata.
  const offVisible = onAppVisible(() => void recompute())
  const offTapped = onReminderTapped(() => layers.closeAll())
  onScopeDispose(() => {
    subscription.unsubscribe()
    offVisible()
    offTapped()
  })
}

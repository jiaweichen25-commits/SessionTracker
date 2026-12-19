/**
 * Gli avvisi delle task importanti sul telefono (spec 1.1 §7.4–7.5). Il plugin ufficiale @capacitor/local-notifications
 * li programma (e li rimette dopo un riavvio); il plugin Java ImportantChannel (android/.../ImportantChannelPlugin.java)
 * crea il canale «Importante», che può suonare anche con «Non disturbare», e apre le impostazioni di Android.
 * Nel browser non c'è niente da programmare: le funzioni non fanno niente. Gli errori dei plugin finiscono nella console.
 * Lo usano ui/reminderSync.ts (ricalcolo), il pannello della task (permessi e dialog) e le Impostazioni (sezione Avvisi).
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { type PlannedReminder, REMINDER_SOON_MS } from '../core/reminders'

/** L'id del canale di notifica degli avvisi: lo stesso nel plugin Java. */
export const IMPORTANT_CHANNEL = 'important'

/** Il plugin Java. */
interface ImportantChannelPlugin {
  /** Crea (o aggiorna) il canale «Importante», ad alta priorità e con il permesso di scavalcare «Non disturbare». */
  createChannel(): Promise<void>
  /** allowed: gli avvisi possono suonare con «Non disturbare» attivo. */
  isDndAllowed(): Promise<{ allowed: boolean }>
  /** Apre la pagina di Android in cui si autorizza «Non disturbare». */
  openDndSettings(): Promise<void>
  /** Apre le impostazioni delle notifiche dell'app. */
  openNotificationSettings(): Promise<void>
}

/** Il plugin si registra al primo uso, come DeviceLock: i test che fingono @capacitor/core senza registerPlugin importano l'app. */
let plugin: ImportantChannelPlugin | undefined
const channel = (): ImportantChannelPlugin => (plugin ??= registerPlugin<ImportantChannelPlugin>('ImportantChannel'))

/** La creazione del canale in corso o finita: si fa una volta per avvio, e si riprova se è fallita. */
let channelReady: Promise<void> | undefined

/** Crea il canale «Importante» una volta per avvio; nel browser non fa niente. */
export async function ensureChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  channelReady ??= channel()
    .createChannel()
    .catch(err => {
      channelReady = undefined
      console.error(err)
    })
  await channelReady
}

/** Vero se l'app può mostrare notifiche; nel browser sempre vero. Se il plugin non risponde, falso. */
export async function notificationsAllowed(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true
  try {
    return (await LocalNotifications.checkPermissions()).display === 'granted'
  } catch (err) {
    console.error(err)
    return false
  }
}

/** Chiede il permesso per le notifiche (Android 13+); vero se concesso. Nel browser sempre vero. */
export async function requestNotifications(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true
  try {
    return (await LocalNotifications.requestPermissions()).display === 'granted'
  } catch (err) {
    console.error(err)
    return false
  }
}

/** Vero se Android permette gli allarmi esatti (sempre, prima di Android 12). Se il plugin non risponde, falso: avvisi inesatti. */
async function exactAllowed(): Promise<boolean> {
  try {
    return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted'
  } catch (err) {
    console.error(err)
    return false
  }
}

/**
 * Sostituisce gli avvisi programmati con `list`: cancella quelli in attesa dell'app, tranne gli id in `keep`
 * (avvisi già gestiti che possono essere ancora in attesa, vedi core/reminders.ts), e programma i nuovi sul canale
 * «Importante». Senza il permesso delle notifiche non programma niente (e non lo chiede: il plugin lo farebbe da solo);
 * il prossimo ricalcolo, al ritorno in primo piano, li programma se l'utente lo ha concesso.
 * Restituisce vero solo se la lista è davvero programmata (o è vuota): chi chiama segna le scadenze avvisate solo allora.
 * Nel browser non c'è niente da programmare: vero.
 * Gli avvisi sono «esatti» quando Android lo concede (USE_EXACT_ALARM nel manifest, da Android 13; di base su Android 12):
 * altrimenti Android può spostare un avviso inesatto fino a un'ora. Se non lo concede si programmano inesatti, così il plugin
 * non apre mai da solo la pagina «Sveglie e promemoria».
 */
export async function scheduleReminders(list: PlannedReminder[], keep: number[] = []): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true
  try {
    const pending = (await LocalNotifications.getPending()).notifications.filter(n => !keep.includes(n.id))
    if (pending.length > 0) await LocalNotifications.cancel({ notifications: pending.map(n => ({ id: n.id })) })
    if (list.length === 0) return true
    if (!(await notificationsAllowed())) return false
    await ensureChannel()
    const exact = await exactAllowed()
    const soon = new Date(Date.now() + REMINDER_SOON_MS)
    await LocalNotifications.schedule({
      notifications: list.map(r => ({
        id: r.id,
        title: r.title,
        body: r.body,
        channelId: IMPORTANT_CHANNEL,
        schedule: { at: r.at ?? soon, allowWhileIdle: true },
        isExactNotification: exact,
      })),
    })
    return true
  } catch (err) {
    console.error(err)
    return false
  }
}

/** Vero se gli avvisi possono suonare con «Non disturbare»; nel browser falso (non esistono). */
export async function dndAllowed(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  try {
    return (await channel().isDndAllowed()).allowed
  } catch (err) {
    console.error(err)
    return false
  }
}

/** Apre la pagina di Android per autorizzare «Non disturbare»; nel browser non fa niente. */
export async function openDndSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await ensureChannel()
    await channel().openDndSettings()
  } catch (err) {
    console.error(err)
  }
}

/** Apre le impostazioni delle notifiche dell'app; nel browser non fa niente. */
export async function openNotificationSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await channel().openNotificationSettings()
  } catch (err) {
    console.error(err)
  }
}

/** `cb` parte quando l'utente tocca un avviso (l'app si apre o torna in primo piano); restituisce la funzione che smette di ascoltare. Nel browser non c'è niente da ascoltare. */
export function onReminderTapped(cb: () => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {}
  const handle = LocalNotifications.addListener('localNotificationActionPerformed', () => cb())
  return () => void handle.then(h => h.remove()).catch(err => console.error(err))
}

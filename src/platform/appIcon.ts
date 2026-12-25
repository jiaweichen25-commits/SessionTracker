/**
 * Il colore dello sfondo dell'icona dell'app. Android non sa ricolorare un'icona: nel manifest c'è una voce del launcher
 * (activity-alias) per ogni colore, e il plugin Java AppIcon (android/.../AppIconPlugin.java) ne tiene accesa una sola.
 * La scelta la ricorda Android, non il database: non entra nel backup, e reinstallando l'app torna il menta.
 * Lo usa ui/components/IconColorPicker.vue, nelle Impostazioni. Nel browser non c'è un'icona da cambiare.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'

/**
 * I sei pastelli, nell'ordine in cui si mostrano. Un colore nuovo va aggiunto anche in AppIconPlugin.java, nel manifest,
 * in res/values/ic_launcher_background.xml e in res/mipmap-anydpi-v26/ (lo controlla tests/platform/appIcon.test.ts).
 */
export const APP_ICON_COLORS = [
  { id: 'lilla', label: 'Lilla', hex: '#CDB8FF' },
  { id: 'rosa', label: 'Rosa', hex: '#FFC2D9' },
  { id: 'pesca', label: 'Pesca', hex: '#FFCFA8' },
  { id: 'giallo', label: 'Giallo', hex: '#FFE48F' },
  { id: 'menta', label: 'Menta', hex: '#A9E5C8' },
  { id: 'cielo', label: 'Cielo', hex: '#AFD8FF' },
] as const

export type AppIconColor = (typeof APP_ICON_COLORS)[number]['id']

/** Il plugin Java. */
interface AppIconPlugin {
  get(): Promise<{ color: AppIconColor }>
  set(options: { color: AppIconColor }): Promise<void>
}

/** Il plugin si registra al primo uso, come DeviceLock: i test che fingono @capacitor/core senza registerPlugin importano l'app. */
let plugin: AppIconPlugin | undefined
const appIcon = (): AppIconPlugin => (plugin ??= registerPlugin<AppIconPlugin>('AppIcon'))

/** Il colore dell'icona di adesso; null nel browser o se il plugin non risponde. */
export async function appIconColor(): Promise<AppIconColor | null> {
  if (!Capacitor.isNativePlatform()) return null
  try {
    return (await appIcon().get()).color
  } catch (err) {
    console.error(err)
    return null
  }
}

/** Cambia il colore dell'icona; vero se Android l'ha cambiata. */
export async function setAppIconColor(color: AppIconColor): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  try {
    await appIcon().set({ color })
    return true
  } catch (err) {
    console.error(err)
    return false
  }
}

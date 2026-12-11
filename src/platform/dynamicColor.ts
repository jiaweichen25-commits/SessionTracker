/**
 * Il colore dinamico: su Android 12 e successivi l'app prende i colori dallo sfondo del telefono, come le app di sistema.
 * Il colore di base lo dà il plugin Java DynamicColor (android/.../DynamicColorPlugin.java); core/theme.ts ne ricava
 * lo schema. Le variabili vanno in un foglio di stile con il tema chiaro e quello scuro, così il pulsante del tema
 * (ui/theme.ts) continua a funzionare. La chiama main.ts prima di montare l'app.
 * Nel browser, su Android più vecchi o se qualcosa va storto restano i colori di riserva di styles/tokens.css.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { schemeToCssVars } from '../core/theme'

/** Il plugin Java: `seed` è il colore di base del telefono ('#RRGGBB'), o null prima di Android 12. */
interface DynamicColorPlugin {
  getSeed(): Promise<{ seed: string | null }>
}

const DynamicColor = registerPlugin<DynamicColorPlugin>('DynamicColor')

/** Le variabili in forma di regola CSS: `selector{--nome:valore;…}`. */
function rule(selector: string, vars: Record<string, string>): string {
  return `${selector}{${Object.entries(vars).map(([name, value]) => `${name}:${value}`).join(';')}}`
}

/** Applica i colori dello sfondo del telefono. Restituisce true se li ha applicati, false se restano quelli di riserva. */
export async function applyDynamicColor(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  try {
    const { seed } = await DynamicColor.getSeed()
    if (!seed) return false
    const style = document.createElement('style')
    style.id = 'dynamic-color'
    // html:root e html[data-theme=dark] pesano più di :root e [data-theme=dark] di tokens.css, che quindi perdono
    // in qualunque ordine siano caricati; tra i due qui, il tema scuro viene dopo e vince quando è acceso.
    style.textContent = rule('html:root', schemeToCssVars(seed, false)) + rule('html[data-theme=dark]', schemeToCssVars(seed, true))
    document.head.append(style)
    return true
  } catch (err) {
    // Meglio l'app con i colori di riserva che un'app che non parte.
    console.error(err)
    return false
  }
}

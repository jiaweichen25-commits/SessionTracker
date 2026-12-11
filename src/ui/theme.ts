/**
 * Il tema chiaro o scuro dell'app. Al primo avvio segue il telefono (prefers-color-scheme); il pulsante della Giornata
 * (ThemeButton) lo cambia, e da lì la scelta resta salvata sul telefono (localStorage) e vince sul tema del telefono.
 * main.ts chiama startTheme() prima di montare l'app; tokens.css legge l'attributo data-theme di <html>.
 */
import { computed, readonly, shallowRef, watchEffect } from 'vue'
import { setSystemBarsTheme } from '../platform/systemBars'

export type Theme = 'light' | 'dark'

/** La chiave in localStorage: sincrona, così il tema giusto c'è già al primo disegno, senza lampi dell'altro tema. */
const STORAGE_KEY = 'sessiontracker.theme'

const phoneQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
/** Il tema del telefono. */
const phone = shallowRef<Theme>(phoneQuery?.matches ? 'dark' : 'light')
/** Il tema scelto con il pulsante, o null se non è mai stato scelto. */
const chosen = shallowRef<Theme | null>(readChoice())
/** Il tema in uso: la scelta, se c'è, altrimenti quello del telefono. */
const theme = computed<Theme>(() => chosen.value ?? phone.value)

function readChoice(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

/** Collega il tema alla pagina e ai cambi di tema del telefono. Da chiamare una volta, all'avvio. */
export function startTheme(): void {
  phoneQuery?.addEventListener('change', e => {
    phone.value = e.matches ? 'dark' : 'light'
  })
  watchEffect(() => {
    document.documentElement.dataset.theme = theme.value
    // Su Android anche le icone della barra di stato seguono il tema dell'app, non quello del telefono.
    setSystemBarsTheme(theme.value)
  })
}

/** Il tema in uso (sola lettura) e `toggle`, che passa all'altro tema e ricorda la scelta. */
export function useTheme() {
  return {
    theme: readonly(theme),
    toggle(): void {
      chosen.value = theme.value === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem(STORAGE_KEY, chosen.value)
      } catch {
        /* senza localStorage la scelta vale solo fino alla chiusura dell'app */
      }
    },
  }
}

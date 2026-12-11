/**
 * Lo schema di colori di Material 3 a partire dal colore del telefono (il colore dinamico di Android 12 e successivi).
 * Dal colore di base calcola le variabili CSS che styles/tokens.css definisce con il viola di riserva, nella versione
 * per il tema chiaro o per quello scuro. Le usa platform/dynamicColor.ts. Non tocca i colori di categoria, --warn ed
 * --error, che restano fissi (DESIGN.md, "La Regola delle Categorie Fisse").
 * Da non confondere con ui/theme.ts, che sceglie tra tema chiaro e scuro.
 */
import {
  argbFromHex,
  type DynamicColor,
  hexFromArgb,
  Hct,
  MaterialDynamicColors as C,
  SchemeTonalSpot,
} from '@material/material-color-utilities'

/** Ogni variabile di tokens.css con il ruolo di Material 3 da cui prende il colore. */
const ROLES: Record<string, DynamicColor> = {
  '--primary': C.primary,
  '--on-primary': C.onPrimary,
  '--primary-container': C.primaryContainer,
  '--on-primary-container': C.onPrimaryContainer,
  '--secondary-container': C.secondaryContainer,
  '--on-secondary-container': C.onSecondaryContainer,
  '--surface': C.surface,
  '--on-surface': C.onSurface,
  '--on-surface-variant': C.onSurfaceVariant,
  '--surface-c-low': C.surfaceContainerLow,
  '--surface-c': C.surfaceContainer,
  '--surface-c-high': C.surfaceContainerHigh,
  '--surface-c-highest': C.surfaceContainerHighest,
  '--outline': C.outline,
  '--outline-variant': C.outlineVariant,
  '--inverse-surface': C.inverseSurface,
  '--inverse-on-surface': C.inverseOnSurface,
  '--inverse-primary': C.inversePrimary,
}

/**
 * Le variabili CSS dello schema "tonal spot" (quello di base di Android) per il colore `seedHex` ('#RRGGBB'),
 * chiaro o scuro, con i valori in '#rrggbb'.
 */
export function schemeToCssVars(seedHex: string, dark: boolean): Record<string, string> {
  const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seedHex)), dark, 0)
  return Object.fromEntries(Object.entries(ROLES).map(([name, role]) => [name, hexFromArgb(role.getArgb(scheme))]))
}

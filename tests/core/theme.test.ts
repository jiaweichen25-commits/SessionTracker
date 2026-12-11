/**
 * Lo schema di colori dal colore del telefono (src/core/theme.ts, Task 15): dal colore di base preso dallo sfondo
 * di Android escono le variabili CSS di Material 3, una versione per il tema chiaro e una per quello scuro.
 * I colori di categoria, --warn ed --error non ne fanno parte: restano fissi.
 */
import { schemeToCssVars } from '../../src/core/theme'

/** Le variabili che il colore dinamico sostituisce, come in styles/tokens.css. */
const KEYS = [
  '--primary', '--on-primary', '--primary-container', '--on-primary-container',
  '--secondary-container', '--on-secondary-container',
  '--surface', '--on-surface', '--on-surface-variant',
  '--surface-c-low', '--surface-c', '--surface-c-high', '--surface-c-highest',
  '--outline', '--outline-variant',
  '--inverse-surface', '--inverse-on-surface', '--inverse-primary',
]

test('schema dal colore del telefono', () => {
  const light = schemeToCssVars('#3F6E4E', false), dark = schemeToCssVars('#3F6E4E', true)
  expect(Object.keys(light)).toHaveLength(18)
  for (const v of Object.values(light)) expect(v).toMatch(/^#[0-9a-f]{6}$/i)
  expect(light['--primary']).not.toBe(dark['--primary'])
})

test('cambia solo le variabili di Material 3: categorie, avvisi e scadenze restano fissi', () => {
  for (const dark of [false, true]) expect(Object.keys(schemeToCssVars('#3F6E4E', dark)).sort()).toEqual([...KEYS].sort())
})

test('colori diversi del telefono danno colori diversi all\'app', () => {
  expect(schemeToCssVars('#3F6E4E', false)['--primary']).not.toBe(schemeToCssVars('#1A73E8', false)['--primary'])
})

/**
 * Le cinque forme del segno di una categoria: il glifo Material Symbols che le disegna e il nome che legge lo screen reader.
 * Le usano CategoryMark (il segno) e il pannello della categoria (la scelta della forma).
 */
import type { Shape } from '../core/model'

/** Le forme nell'ordine in cui si scelgono: stella (quella di partenza), cerchio, quadrato, triangolo, esagono. */
export const SHAPES: ReadonlyArray<{ shape: Shape; glyph: string; label: string }> = [
  { shape: 'star', glyph: 'star', label: 'Stella' },
  { shape: 'circle', glyph: 'circle', label: 'Cerchio' },
  { shape: 'square', glyph: 'square', label: 'Quadrato' },
  { shape: 'triangle', glyph: 'change_history', label: 'Triangolo' },
  { shape: 'hexagon', glyph: 'hexagon', label: 'Esagono' },
]

/** Il glifo Material Symbols di una forma (il triangolo è "change_history"). */
export const glyphOf = (s: Shape): string => SHAPES.find(x => x.shape === s)?.glyph ?? 'star'

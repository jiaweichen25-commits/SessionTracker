/**
 * Le forme del segno di una categoria: come si disegna ognuna e il nome che legge lo screen reader.
 * Le usano CategoryMark (il segno) e il pannello della categoria (la scelta della forma).
 */
import type { Shape } from '../core/model'

/** Il disegno di una forma: un glifo di Material Symbols, oppure un tracciato pieno sulla griglia da 24. */
export type Drawing = { glyph: string } | { path: string }

const DRAWINGS: Record<Shape, Drawing> = {
  star: { glyph: 'star' },
  hexagon: { glyph: 'hexagon' },
  // Disegnate per SessionTracker: in Material Symbols il rombo e il semicerchio non ci sono, e così hanno tutte lo stesso peso
  diamond: { path: 'M12 2.6 19.6 12 12 21.4 4.4 12z' },
  heart: { path: 'M12 20.4C5.6 15.4 3 12.3 3 8.7A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 9 2.1c0 3.6-2.6 6.7-9 11.7z' },
  moon: { path: 'M20.4 14.6A9 9 0 1 1 9.4 3.6a7.4 7.4 0 0 0 11 11z' },
  semicircle: { path: 'M3 16.8a9 9 0 0 1 18 0z' },
  bolt: { path: 'M13.6 3 5.4 13.4h5.4L9.8 21l8.8-10.8h-5.8z' },
  // Tolte dalla scelta il 2026-12-25: restano per le categorie che le hanno già e per i backup vecchi
  circle: { glyph: 'circle' },
  square: { glyph: 'square' },
  triangle: { glyph: 'change_history' },
}

/** Le forme che si possono scegliere, in quest'ordine; la stella è quella di partenza. */
export const SHAPES: ReadonlyArray<{ shape: Shape; label: string }> = [
  { shape: 'star', label: 'Stella' },
  { shape: 'hexagon', label: 'Esagono' },
  { shape: 'diamond', label: 'Rombo' },
  { shape: 'heart', label: 'Cuore' },
  { shape: 'moon', label: 'Mezzaluna' },
  { shape: 'semicircle', label: 'Semicerchio' },
  { shape: 'bolt', label: 'Fulmine' },
]

/** Il disegno di una forma; la stella se il nome non è conosciuto (un backup di una versione più nuova). */
export const drawingOf = (s: Shape): Drawing => (Object.hasOwn(DRAWINGS, s) ? DRAWINGS[s] : DRAWINGS.star)

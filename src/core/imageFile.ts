/**
 * I conti sulle immagini importate: che formato sono (dai primi byte, non dal nome), quale quadrato ritagliare per l'anteprima,
 * quando sono troppo grandi per aprirle, che nome dare a una scheda e cosa dire alla fine di un import (le regole comuni con gli audio stanno in importText.ts).
 * Funzioni pure, senza DOM: le usano platform/images.ts e ui/mediaImport.ts.
 */

import { startName, startNames, summary } from './importText'

/** I formati accettati; è anche l'estensione del file copiato. */
export type ImageFormat = 'jpg' | 'png' | 'webp' | 'gif'

/** Quanti byte servono a imageFormat per decidere. */
export const HEAD_BYTES = 12

/** Il lato dell'anteprima, in pixel: nitida in un quadratino da 56 punti sul Pixel 8a, e pochi KB (misurato, spec §6). */
export const THUMB_PX = 160

/**
 * Oltre 100 megapixel un'immagine si rifiuta: decodificata occuperebbe più di 400 MB e la WebView morirebbe,
 * cosa che non si può intercettare. Una foto del Pixel 8a ne ha 12 o 16.
 * I JPG enormi di solito non ci arrivano: la WebView li rimpicciolisce da sola, e qui si vede già la misura ridotta.
 */
export const MAX_PIXELS = 100_000_000

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPG = [0xff, 0xd8, 0xff]
const EXTENSION = /\.(jpe?g|png|webp|gif|hei[cf]|avif)$/i

/**
 * Il formato dai primi byte del file (ne bastano HEAD_BYTES), o null se non è uno dei quattro accettati.
 * L'estensione e il tipo dichiarato possono mentire: uno screenshot rinominato, o un HEIC chiamato .jpg.
 */
export function imageFormat(head: Uint8Array): ImageFormat | null {
  const starts = (signature: number[]) => signature.every((b, i) => head[i] === b)
  const text = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to))
  if (starts(JPG)) return 'jpg'
  if (starts(PNG)) return 'png'
  if (text(0, 6) === 'GIF87a' || text(0, 6) === 'GIF89a') return 'gif'
  // «RIFF» da solo non basta: comincia così anche un audio WAV.
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp'
  return null
}

/** Il quadrato più grande che sta al centro di un'immagine: quello che si vede nell'anteprima. */
export function squareCrop(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height)
  return { x: (width - side) / 2, y: (height - side) / 2, side }
}

/** Vero se l'immagine ha troppi pixel per aprirla senza rischiare la memoria. */
export const tooManyPixels = (width: number, height: number): boolean => width * height > MAX_PIXELS

/** Il nome di partenza di una scheda: quello del file senza l'estensione, mai vuoto (core/importText.ts). */
export const imageName = (fileName: string): string => startName(fileName, 'Immagine', EXTENSION)

/** I nomi di partenza delle immagini scelte insieme; un nome di sole cifre diventa la data dell'import (core/importText.ts). */
export const imageNames = (fileNames: string[], at: Date): string[] => startNames(fileNames, at, 'Immagine', EXTENSION)

/** La frase che chiude un import di più immagini (core/importText.ts). */
export const importSummary = (imported: number, refused: string[]): string => summary(imported, refused, 'image')

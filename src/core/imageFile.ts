/**
 * I conti sulle immagini importate: che formato sono (dai primi byte, non dal nome), quale quadrato ritagliare per l'anteprima,
 * quando sono troppo grandi per aprirle, che nome dare a una scheda e cosa dire alla fine di un import.
 * Funzioni pure, senza DOM: le usano platform/images.ts e ui/mediaImport.ts.
 */

import { momentLabel } from './dates'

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

/** Il nome si taglia qui, come nel repository. */
const NAME_MAX = 80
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

/** Il nome di partenza di una scheda: quello del file senza l'estensione, mai vuoto. */
export function imageName(fileName: string): string {
  return fileName.replace(EXTENSION, '').trim().slice(0, NAME_MAX) || 'Immagine'
}

/**
 * I nomi di partenza delle immagini scelte insieme, nell'ordine di scelta. Un nome di sole cifre è il numero interno che il
 * selettore di Android dà al posto del nome vero («1000001781»): non dice niente, e al suo posto va il momento dell'import,
 * «Immagine 24 dic, 0:22», poi «(2)», «(3)»…
 */
export function imageNames(fileNames: string[], at: Date): string[] {
  let dated = 0
  return fileNames.map(fileName => {
    const name = imageName(fileName)
    if (!/^\d+$/.test(name)) return name
    dated++
    return `Immagine ${momentLabel(at)}${dated === 1 ? '' : ` (${dated})`}`
  })
}

/**
 * La frase che chiude un import di più immagini. Con qualche rifiuto nomina la prima rifiutata, così l'utente
 * non cancella dalla galleria proprio quella che non è entrata (spec §7.4). `refused` è nell'ordine di scelta.
 */
export function importSummary(imported: number, refused: string[]): string {
  const entrate = imported === 0 ? 'Nessuna immagine importata' : imported === 1 ? '1 immagine importata' : `${imported} immagini importate`
  if (refused.length === 0) return `${entrate}.`
  const altre = refused.length - 1
  const coda = altre === 0 ? '' : altre === 1 ? " e un'altra" : ` e altre ${altre}`
  return `${entrate}, ${refused.length} no: «${refused[0]}»${coda}.`
}

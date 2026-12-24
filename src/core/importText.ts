/**
 * Quello che gli import di immagini e audio dicono all'utente: il nome di partenza di ogni scheda e la frase che chiude un import di più
 * file. Funzioni pure: le usano core/imageFile.ts (con le parole delle immagini) e ui/mediaImport.ts.
 */
import { momentLabel } from './dates'

/** Il nome si taglia qui, come nel repository. */
const NAME_MAX = 80

/** Il nome di partenza di una scheda: quello del file senza la parte `strip` (l'estensione); se non ne resta niente, `noun`. */
export function startName(fileName: string, noun: string, strip: RegExp): string {
  return fileName.replace(strip, '').trim().slice(0, NAME_MAX) || noun
}

/**
 * I nomi di partenza dei file scelti insieme, nell'ordine di scelta. Un nome di sole cifre è il numero interno che il
 * selettore di Android dà al posto del nome vero («1000001781»): non dice niente, e al suo posto va il momento dell'import,
 * «Immagine 24 dic, 0:22», poi «(2)», «(3)»…
 */
export function startNames(fileNames: string[], at: Date, noun: 'Immagine' | 'Audio', strip: RegExp): string[] {
  let dated = 0
  return fileNames.map(fileName => {
    const name = startName(fileName, noun, strip)
    if (!/^\d+$/.test(name)) return name
    dated++
    return `${noun} ${momentLabel(at)}${dated === 1 ? '' : ` (${dated})`}`
  })
}

/** Le parole della frase finale, al femminile per le immagini e al maschile per gli audio. */
const WORDS = {
  image: { none: 'Nessuna immagine importata', one: '1 immagine importata', many: 'immagini importate', another: "un'altra", others: 'altre' },
  audio: { none: 'Nessun audio importato', one: '1 audio importato', many: 'audio importati', another: 'un altro', others: 'altri' },
}

/**
 * La frase che chiude un import di più file. Con qualche rifiuto nomina il primo rifiutato, così l'utente
 * non cancella dal telefono proprio quello che non è entrato (spec Immagini §7.4). `refused` è nell'ordine di scelta.
 */
export function summary(imported: number, refused: string[], kind: 'image' | 'audio'): string {
  const w = WORDS[kind]
  const entered = imported === 0 ? w.none : imported === 1 ? w.one : `${imported} ${w.many}`
  if (refused.length === 0) return `${entered}.`
  const rest = refused.length - 1
  const tail = rest === 0 ? '' : ` e ${rest === 1 ? w.another : `${w.others} ${rest}`}`
  return `${entered}, ${refused.length} no: «${refused[0]}»${tail}.`
}

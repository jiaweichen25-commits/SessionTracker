/**
 * Quello che gli import di immagini, audio e video dicono all'utente: il nome di partenza di ogni scheda e le frasi che chiudono un import
 * di più file; e l'estensione del file copiato. Funzioni pure: le usano core/imageFile.ts, audio.ts e video.ts, e ui/mediaImport.ts.
 */
import { momentLabel } from './dates'

/** Il nome si taglia qui, come nel repository. */
const NAME_MAX = 80
/** Quanto può essere lunga l'estensione di un file copiato. */
const EXTENSION_MAX = 8

/** L'estensione del file copiato, presa dal nome di quello scelto: solo lettere minuscole e cifre, `fallback` se non ne resta niente. */
export function extensionOf(fileName: string, fallback: string): string {
  const dot = fileName.lastIndexOf('.')
  const letters = dot < 0 ? '' : fileName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '')
  return letters.slice(0, EXTENSION_MAX) || fallback
}

/** Il nome di partenza di una scheda: quello del file senza la parte `strip` (l'estensione); se non ne resta niente, `noun`. */
export function startName(fileName: string, noun: string, strip: RegExp): string {
  return fileName.replace(strip, '').trim().slice(0, NAME_MAX) || noun
}

/**
 * I nomi di partenza dei file scelti insieme, nell'ordine di scelta. Un nome di sole cifre è il numero interno che il
 * selettore di Android dà al posto del nome vero («1000001781»): non dice niente, e al suo posto va il momento dell'import,
 * «Immagine 24 dic, 0:22», poi «(2)», «(3)»…
 */
export function startNames(fileNames: string[], at: Date, noun: 'Immagine' | 'Audio' | 'Video', strip: RegExp): string[] {
  let dated = 0
  return fileNames.map(fileName => {
    const name = startName(fileName, noun, strip)
    if (!/^\d+$/.test(name)) return name
    dated++
    return `${noun} ${momentLabel(at)}${dated === 1 ? '' : ` (${dated})`}`
  })
}

/** Le parole della frase finale, al femminile per le immagini e al maschile per gli audio e i video. */
const WORDS = {
  image: { none: 'Nessuna immagine importata', one: '1 immagine importata', many: 'immagini importate', another: "un'altra", others: 'altre' },
  audio: { none: 'Nessun audio importato', one: '1 audio importato', many: 'audio importati', another: 'un altro', others: 'altri' },
  video: { none: 'Nessun video importato', one: '1 video importato', many: 'video importati', another: 'un altro', others: 'altri' },
}

/** Il primo di un elenco di nomi e quanti altri sono: «A», «A» e un altro, «A» e altri 2. */
function named(names: string[], w: { another: string; others: string }): string {
  const rest = names.length - 1
  return `«${names[0]}»${rest === 0 ? '' : ` e ${rest === 1 ? w.another : `${w.others} ${rest}`}`}`
}

/**
 * La frase che chiude un import di più file. Con qualche rifiuto nomina il primo rifiutato, così l'utente
 * non cancella dal telefono proprio quello che non è entrato (spec Immagini §7.4). `refused` è nell'ordine di scelta.
 */
export function summary(imported: number, refused: string[], kind: 'image' | 'audio' | 'video'): string {
  const w = WORDS[kind]
  const entered = imported === 0 ? w.none : imported === 1 ? w.one : `${imported} ${w.many}`
  if (refused.length === 0) return `${entered}.`
  return `${entered}, ${refused.length} no: ${named(refused, w)}.`
}

/**
 * La frase di un import di più video fermato a metà (annullato, o senza più spazio): dice quali mancano, compresi i rifiutati, perché chi
 * legge può star per cancellare gli originali. Se non è entrato niente basta il motivo `why`.
 */
export function stoppedText(why: string, imported: number, total: number, missing: string[]): string {
  if (imported === 0 || missing.length === 0) return why
  return `${why} ${imported} di ${total} importati, ${missing.length === 1 ? 'manca' : 'mancano'} ${named(missing, WORDS.video)}.`
}

/** I video entrati senza che il controllo della copia sia riuscito: da provare prima di cancellare gli originali. */
export function uncheckedText(names: string[]): string {
  return `Da aprire prima di cancellare ${names.length === 1 ? "l'originale" : 'gli originali'}: ${named(names, WORDS.video)}.`
}

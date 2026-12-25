/**
 * I conti sui video: se un video è largo (a schermo intero gira), il fotogramma dell'anteprima, il punto da cui si riparte, lo spazio che
 * serve a importarne uno e come si scrive, i nomi di partenza e l'estensione del file copiato. Funzioni pure, senza DOM: le usano
 * platform/videos.ts, ui/mediaImport.ts e il lettore. Durate, velocità e «Riascolta piano» sono quelli degli audio (audio.ts).
 */
import { extensionOf, startNames } from './importText'

/** I salti dei due pulsanti accanto a Play, come nel lettore degli audio. */
export const BACK_MS = 10_000
export const FORWARD_MS = 30_000
/** La velocità mentre si tiene premuto sul video. */
export const HOLD_SPEED = 2
/** Lo spazio che un import lascia sempre libero sul telefono. */
export const FREE_BYTES = 200_000_000
/** Il fotogramma dell'anteprima: a un secondo, perché il primo è spesso nero. */
const FRAME_S = 1
/** Chi si è fermato così vicino alla fine lo aveva finito: si riparte dall'inizio. */
const END_MS = 1000
const MB = 1e6
const GB = 1e9

/** Vero se il video è più largo che alto: solo quelli, a schermo intero, girano in orizzontale. */
export const isWide = (width: number, height: number): boolean => width > height

/** A che secondo prendere l'anteprima: a uno, o a metà se il video dura meno di due; all'inizio se la durata non si sa. */
export const frameAt = (durationS: number): number => (Number.isFinite(durationS) ? Math.min(FRAME_S, durationS / 2) : 0)

/** Il punto da cui riparte un video lasciato a `lastMs`: 0 se era alla fine, o oltre (un file cambiato, una durata letta male). */
export const startAt = (lastMs: number, durationMs: number | null): number => (durationMs !== null && lastMs > durationMs - END_MS ? 0 : lastMs)

/** Una dimensione scritta come nelle Impostazioni di Android (1 GB = 1000 MB): '1,8 GB', '900 MB'. Lo spazio che serve si arrotonda in su, quello libero in giù, così i due numeri non si contraddicono. */
export function sizeLabel(bytes: number, round: 'up' | 'down'): string {
  const whole = round === 'up' ? Math.ceil : Math.floor
  const mb = Math.max(1, whole(bytes / MB))
  return mb < 1000 ? `${mb} MB` : `${String(whole(bytes / (GB / 10)) / 10).replace('.', ',')} GB`
}

/** Il messaggio se i file scelti non ci stanno tutti, lasciando FREE_BYTES liberi; null se ci stanno. Una dimensione che non si sa (null) conta zero: ci pensa la copia. */
export function noRoomText(sizes: (number | null)[], freeBytes: number): string | null {
  const needed = sizes.reduce<number>((total, size) => total + (size ?? 0), FREE_BYTES)
  return needed <= freeBytes ? null : `Spazio insufficiente: servono ${sizeLabel(needed, 'up')}, liberi ${sizeLabel(freeBytes, 'down')}.`
}

/** L'estensione del file copiato, presa dal nome di quello scelto; 'video' se non ne resta niente. */
export const videoExtension = (fileName: string): string => extensionOf(fileName, 'video')

/** I nomi di partenza dei video scelti insieme: quelli dei file senza l'estensione, o la data dell'import se sono solo un numero (importText.ts). */
export const videoNames = (fileNames: string[], at: Date): string[] => startNames(fileNames, at, 'Video', /\.[a-z0-9]{1,8}$/i)

/** Un file di cui il telefono non sa mostrare le immagini: il messaggio è già pronto per l'utente. */
export class VideoRefusedError extends Error {
  override name = 'VideoRefusedError'
  constructor() {
    super('Questo video non si può riprodurre.')
  }
}

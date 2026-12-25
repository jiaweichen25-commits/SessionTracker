/**
 * Le immagini scelte dal telefono e quelle già importate: aprire il selettore, controllare che un file sia un'immagine
 * che l'app sa mostrare, ricavarne l'anteprima quadrata dell'elenco, e dare a <img> l'indirizzo di un'immagine importata.
 * Le usano l'import (ui/mediaImport.ts) e lo schermo intero (ui/screens/ImageViewerScreen.vue); `thumbOf` anche platform/videos.ts.
 */
import { HEAD_BYTES, type ImageFormat, imageFormat, squareCrop, THUMB_PX, tooManyPixels } from '../core/imageFile'
import { documentSource, pickFiles } from './documentFiles'

/** La qualità dell'anteprima: in WebP pesa 4-8 KB (misurato sul telefono, spec §6). */
const THUMB_QUALITY = 0.8

/** Un'immagine che l'app non prende: il messaggio è già pronto per l'utente. Un file rovinato invece è un errore qualunque. */
export class ImageRefusedError extends Error {
  override name = 'ImageRefusedError'
}

/** Un'immagine controllata: il formato vero, che dà l'estensione al file, e l'anteprima (null se non si è riusciti a crearla). */
export interface OpenedImage {
  format: ImageFormat
  thumb: string | null
}

/** Fa scegliere una o più immagini dal telefono; elenco vuoto se l'utente annulla. */
export const pickImages = (): Promise<File[]> => pickFiles('image/jpeg,image/png,image/webp,image/gif', true)

/** Aspetta che il browser abbia letto l'immagine. Le misure arrivano qui, prima che i pixel vengano decodificati. */
function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const broken = () => reject(new Error('Immagine illeggibile'))
    img.addEventListener('load', () => (img.naturalWidth > 0 && img.naturalHeight > 0 ? resolve(img) : broken()), { once: true })
    img.addEventListener('error', broken, { once: true })
    img.src = url
  })
}

/**
 * L'anteprima: il quadrato al centro, rimpicciolito a THUMB_PX, su fondo bianco (un PNG trasparente con scritte nere si legge).
 * Si disegna una volta sola dallo stesso <img>, che applica da sé l'orientamento delle foto, o dal fotogramma a cui è fermo un <video>;
 * `width` e `height` sono le sue misure vere. Se non riesce, null: l'elenco mostra un'icona, e il file si importa lo stesso.
 */
export function thumbOf(source: HTMLImageElement | HTMLVideoElement, width: number, height: number): string | null {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = THUMB_PX
    canvas.height = THUMB_PX
    const context = canvas.getContext('2d')
    if (!context) return null
    const video = source instanceof HTMLVideoElement
    // Il bianco sta dietro alle immagini trasparenti; un video non lo è mai, e senza si vede se il fotogramma non c'era ancora.
    if (!video) {
      context.fillStyle = '#fff'
      context.fillRect(0, 0, THUMB_PX, THUMB_PX)
    }
    context.imageSmoothingQuality = 'high'
    const { x, y, side } = squareCrop(width, height)
    context.drawImage(source, x, y, side, side, 0, 0, THUMB_PX, THUMB_PX)
    if (video && context.getImageData(THUMB_PX / 2, THUMB_PX / 2, 1, 1).data[3] === 0) return null
    return canvas.toDataURL('image/webp', THUMB_QUALITY)
  } catch (err) {
    console.error(err)
    return null
  }
}

/**
 * Controlla un'immagine appena scelta e ne ricava l'anteprima, senza copiare niente.
 * Lancia ImageRefusedError per un formato non accettato o un'immagine troppo grande, un errore qualunque per un file rovinato.
 */
export async function openImage(file: File): Promise<OpenedImage> {
  const format = imageFormat(new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()))
  if (!format) throw new ImageRefusedError('Formato non supportato: servono JPG, PNG, WebP o GIF.')
  const url = URL.createObjectURL(file)
  try {
    const img = await load(url)
    if (tooManyPixels(img.naturalWidth, img.naturalHeight)) throw new ImageRefusedError('Immagine troppo grande.')
    return { format, thumb: thumbOf(img, img.naturalWidth, img.naturalHeight) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** L'indirizzo di un'immagine importata, per <img>; `release` va chiamata quando non serve più. */
export interface ImageSource {
  url: string
  release: () => void
}

/**
 * Su Android l'indirizzo punta al file: è la WebView a leggerlo dal disco, e i suoi byte non passano dall'app.
 * Nel browser quell'indirizzo non esiste, quindi se ne crea uno temporaneo dai byte.
 */
export async function imageSource(fileName: string): Promise<ImageSource> {
  const source = await documentSource(fileName)
  if (source.url) return { url: source.url, release: () => {} }
  const url = URL.createObjectURL(new Blob([(await source.data()) as Uint8Array<ArrayBuffer>]))
  return { url, release: () => URL.revokeObjectURL(url) }
}

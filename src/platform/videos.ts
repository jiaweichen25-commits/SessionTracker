/**
 * I video tra l'app e il telefono: sceglierli, copiarli nella cartella privata, controllare che si vedano, dare a <video> il loro indirizzo,
 * e sapere delle cuffie. Su Android la scelta e la copia le fa il plugin Java (VideoPlugin.java), fuori dalla pagina: un video pesa anche
 * qualche GB, e si deve poter annullare. Anche l'indirizzo è nostro (`/_video_/…`, VideoFiles.java): quello di Capacitor non apre i file
 * oltre 2 GB. Nel browser si usano i File e i loro indirizzi temporanei.
 * Li usano l'import (ui/mediaImport.ts) e il lettore (ui/useVideoPlayback.ts).
 */
import { Capacitor } from '@capacitor/core'
import { frameAt, VideoRefusedError } from '../core/video'
import { copyToPrivate, pickFiles, readDocument } from './documentFiles'
import { thumbOf } from './images'
import { videoPlugin } from './videoPlugin'

/** Un video scelto e non ancora copiato. */
export interface PickedVideo {
  name: string
  /** In byte; null se il telefono non lo sa dire. */
  size: number | null
  /** L'originale, per <video>: vale fino a `release`. */
  url: string
  /**
   * Falso se arriva da un'altra app un pezzo alla volta, per esempio da un archivio in rete: <video> non sa spostarsi lì dentro, e un suo
   * errore non dice niente del video.
   */
  isLocal(): Promise<boolean>
  /** Lo copia nella cartella privata e risponde con i byte scritti. Annullato, o senza più spazio, lancia ImportStopped. */
  copyTo(fileName: string, onProgress: (fraction: number) => void, signal: AbortSignal): Promise<number>
  /** Da chiamare sempre, quando l'originale non serve più. */
  release(): void
}

/** L'import si è fermato prima della fine: l'ha annullato l'utente, o è finito lo spazio. */
export class ImportStopped extends Error {
  override name = 'ImportStopped'
  constructor(readonly reason: 'cancelled' | 'space') {
    super(reason === 'space' ? 'Spazio insufficiente.' : 'Importazione annullata.')
  }
}

/** Il video non ha risposto in tempo: non si sa se va, quindi non è un rifiuto. */
export class VideoUncheckedError extends Error {
  override name = 'VideoUncheckedError'
}

/** Quello che si legge aprendo un video: l'anteprima (null se non riesce) e la durata (null se il file non la dice). */
export interface VideoInfo {
  thumb: string | null
  durationMs: number | null
}

/** Fa scegliere uno o più video dal telefono; elenco vuoto se l'utente annulla. */
export async function pickVideos(): Promise<PickedVideo[]> {
  if (!Capacitor.isNativePlatform()) return (await pickFiles('video/*', true)).map(fromFile)
  const { files } = await videoPlugin().pick()
  return files.map(({ token, name, size }) => ({
    name,
    size: size ?? null,
    url: `/_video_/picked/${token}`,
    isLocal: () => isLocal(token),
    copyTo: (fileName, onProgress, signal) => copyOnPhone({ token, fileName, size }, onProgress, signal),
    release: () => void videoPlugin().releasePicked({ token }).catch(err => console.error(err)),
  }))
}

/** Un video scelto nel browser. */
function fromFile(file: File): PickedVideo {
  const url = URL.createObjectURL(file)
  return {
    name: file.name,
    size: file.size,
    url,
    isLocal: async () => true,
    async copyTo(fileName, onProgress, signal) {
      const stop = () => {
        if (signal.aborted) throw new ImportStopped('cancelled')
      }
      stop()
      await copyToPrivate(file, fileName, (done, total) => {
        stop()
        onProgress(total === 0 ? 1 : done / total)
        stop()
      })
      return file.size
    },
    release: () => URL.revokeObjectURL(url),
  }
}

/** Lo chiede al plugin; se non risponde si crede di sì, com'è quasi sempre. */
async function isLocal(token: string): Promise<boolean> {
  try {
    return (await videoPlugin().isLocal({ token })).local
  } catch (err) {
    console.error(err)
    return true
  }
}

/** La copia del plugin, che racconta l'avanzamento con gli eventi. */
async function copyOnPhone(what: { token: string; fileName: string; size?: number }, onProgress: (fraction: number) => void, signal: AbortSignal): Promise<number> {
  if (signal.aborted) throw new ImportStopped('cancelled')
  const plugin = videoPlugin()
  const cancel = () => void plugin.cancelCopy().catch(err => console.error(err))
  const progress = await plugin.addListener('progress', e => {
    if (e.fileName === what.fileName) onProgress(e.fraction)
  })
  try {
    // Si può annullare anche mentre l'ascolto si collega.
    if (signal.aborted) throw new ImportStopped('cancelled')
    signal.addEventListener('abort', cancel, { once: true })
    return (await plugin.copy(what)).size
  } catch (err) {
    const { code } = err as { code?: string }
    if (code === 'CANCELLED') throw new ImportStopped('cancelled')
    if (code === 'NO_SPACE') throw new ImportStopped('space')
    throw err
  } finally {
    signal.removeEventListener('abort', cancel)
    progress.remove().catch(err => console.error(err))
  }
}

/** I byte liberi sul telefono; null se non si sa (nel browser, o se il plugin non risponde): allora ci pensa la copia. */
export async function freeSpace(): Promise<number | null> {
  if (!Capacitor.isNativePlatform()) return null
  try {
    return (await videoPlugin().freeSpace()).bytes
  } catch (err) {
    console.error(err)
    return null
  }
}

/** Quanto si aspetta che un fotogramma arrivi allo schermo, dopo lo spostamento: se non arriva si va avanti senza anteprima. */
const PAINT_MS = 1000

/**
 * Apre un video senza mostrarlo, per sapere se si vede, quanto dura e che anteprima ha. Quali formati vanno lo sa solo la WebView, quindi lo
 * si chiede a lei: un errore, o un file senza immagine, è VideoRefusedError. Con `seekHalf` deve anche sapersi spostare a metà e mostrarne un
 * fotogramma: una copia rovinata si aprirebbe lo stesso. Se non risponde entro `waitMs` è VideoUncheckedError. Il tempo conta solo con l'app in
 * vista: fuori, la WebView tiene fermi i video, e una copia lunga può finire a schermo spento.
 */
export function checkVideo(url: string, { seekHalf, waitMs, signal }: { seekHalf: boolean; waitMs: number; signal?: AbortSignal }): Promise<VideoInfo> {
  const video = document.createElement('video')
  const over = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined

  /** Aspetta che `ok` diventi vero, riguardando a ogni evento del video. */
  const until = (ok: () => boolean) => new Promise<void>(resolve => {
    const look = () => {
      if (ok()) resolve()
    }
    for (const event of ['loadedmetadata', 'loadeddata', 'canplay', 'seeked']) video.addEventListener(event, look, { signal: over.signal })
    look()
  })
  /**
   * Aspetta un fotogramma da disegnare, prima spostandosi se `at` (in secondi) non è il punto in cui si è. «seeked» non basta: arriva
   * qualche centesimo prima che il fotogramma si possa disegnare (misurato sull'emulatore), e l'anteprima verrebbe vuota.
   */
  const frame = async (at: number): Promise<void> => {
    if (at !== video.currentTime) {
      painted = nextFrame()
      video.currentTime = at
    }
    await until(() => !video.seeking && video.readyState >= 2)
    await Promise.race([painted, new Promise<void>(resolve => (paintTimer = setTimeout(resolve, PAINT_MS)))])
    clearTimeout(paintTimer)
  }
  const nextFrame = () => new Promise<void>(resolve => video.requestVideoFrameCallback(() => resolve()))
  /** Finisce quando il fotogramma chiesto per ultimo è pronto. */
  let painted = nextFrame()
  let paintTimer: ReturnType<typeof setTimeout> | undefined

  const look = async (): Promise<VideoInfo> => {
    await until(() => video.readyState >= 1)
    const { videoWidth: width, videoHeight: height, duration } = video
    if (width === 0 || height === 0) throw new VideoRefusedError()
    const known = Number.isFinite(duration)
    if (seekHalf && known) await frame(duration / 2)
    await frame(frameAt(duration))
    return { thumb: thumbOf(video, width, height), durationMs: known ? Math.round(duration * 1000) : null }
  }

  const failed = new Promise<never>((_, reject) => {
    const cancel = () => reject(new ImportStopped('cancelled'))
    const clock = () => {
      clearTimeout(timer)
      if (!document.hidden) timer = setTimeout(() => reject(new VideoUncheckedError(`Nessuna risposta in ${waitMs} ms`)), waitMs)
    }
    if (signal?.aborted) cancel()
    signal?.addEventListener('abort', cancel, { signal: over.signal })
    video.addEventListener('error', () => reject(new VideoRefusedError()), { signal: over.signal })
    document.addEventListener('visibilitychange', clock, { signal: over.signal })
    clock()
  })

  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = url
  return Promise.race([failed, look()]).finally(() => {
    clearTimeout(timer)
    clearTimeout(paintTimer)
    over.abort()
    // Un <video> che tiene il file aperto occupa un decodificatore del telefono, e ce ne sono pochi.
    video.removeAttribute('src')
    video.load()
  })
}

/** L'indirizzo di un video importato, per <video>; `release` va chiamata quando non serve più. */
export async function videoSource(fileName: string): Promise<{ url: string; release(): void }> {
  if (Capacitor.isNativePlatform()) return { url: `/_video_/file/${encodeURIComponent(fileName)}`, release: () => {} }
  const url = URL.createObjectURL(new Blob([(await readDocument(fileName)) as Uint8Array<ArrayBuffer>]))
  return { url, release: () => URL.revokeObjectURL(url) }
}

/** Quanti stanno ascoltando le cuffie: il telefono le guarda solo se ce n'è almeno uno. */
let watchers = 0

function onHeadphones(event: 'headphonesOut' | 'headphoneButton', cb: () => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {}
  const plugin = videoPlugin()
  const watch = (on: boolean) => void plugin.watching({ on }).catch(err => console.error(err))
  const handle = plugin.addListener(event, cb)
  handle.catch(err => console.error(err))
  if (watchers++ === 0) watch(true)
  return () => {
    void handle.then(h => h.remove(), () => {})
    if (--watchers === 0) watch(false)
  }
}

/** `cb` parte quando si staccano le cuffie. La funzione restituita smette di ascoltare. */
export const onHeadphonesOut = (cb: () => void): (() => void) => onHeadphones('headphonesOut', cb)

/** `cb` parte quando si preme il tasto delle cuffie: finché qualcuno ascolta, il tasto non comanda l'audio. */
export const onHeadphoneButton = (cb: () => void): (() => void) => onHeadphones('headphoneButton', cb)

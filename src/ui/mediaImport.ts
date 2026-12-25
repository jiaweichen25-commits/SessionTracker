/**
 * L'import dei file (PDF, immagini, audio e video) e l'elenco di quelli presenti nella cartella privata, condivisi da tutta l'app.
 * Stanno fuori dalle schermate perché una copia continua anche se si esce: rientrando si vede l'avanzamento, e il file
 * appena arrivato non risulta mancante. Qui vive anche la pulizia dei file che nessuna scheda nomina più, che deve sapere
 * quali copie sono in corso (spec Immagini §8). Lo usano MediaList.vue e le schermate «Leggere», «Immagini», «Audio» e «Video».
 */
import { readonly, type Ref, shallowRef } from 'vue'
import { audioExtension, audioNames } from '../core/audio'
import { imageNames } from '../core/imageFile'
import { stoppedText, summary, uncheckedText } from '../core/importText'
import type { Document, DocumentOf } from '../core/model'
import { noRoomText, videoExtension, videoNames, VideoRefusedError } from '../core/video'
import type { NewDocument, Repo } from '../db/repo'
import { AudioRefusedError, audioPlayer } from '../platform/audioPlayer'
import { copyToPrivate, deleteDocuments, documentSource, listDocumentFiles } from '../platform/documentFiles'
import { ImageRefusedError, openImage } from '../platform/images'
import { openPdf, PdfPasswordError } from '../platform/pdf'
import { checkVideo, freeSpace, ImportStopped, type PickedVideo, type VideoInfo, videoSource, VideoUncheckedError } from '../platform/videos'
import { type LayerName, useLayers } from './layers'
import { useNewMediaSheet } from './sheets'
import { useSnackbar } from './snackbar'

/** Dove entrano i file importati: la categoria del filtro attivo, oppure tra i riservati, senza categoria, dal filtro «Riservata». */
export interface ImportTarget {
  categoryId: string | null
  reserved: boolean
}

/** A che punto è l'import: `label` è ciò che segue «Importazione in corso…» («40%»), `fraction` riempie la barra (da 0 a 1). */
export interface ImportProgress {
  label: string
  fraction: number
  /** Ferma l'import e cancella il pezzo copiato. C'è solo per i video: una copia può durare minuti. */
  cancel?: () => void
}

/**
 * I file che ci sono davvero nella cartella privata; null finché non si sono letti. Si leggono quando si apre un elenco,
 * e da lì in poi li tiene aggiornati l'import: un controllo sul filesystem per riga a ogni ridisegno costerebbe troppo.
 */
const files = shallowRef<ReadonlySet<string> | null>(null)
const progress = shallowRef<ImportProgress | null>(null)
/** Vero mentre un import è in corso: un secondo non parte. */
const busy = shallowRef(false)

/** I file in corso di copia, dall'inizio della copia alla nascita della scheda: non hanno ancora una scheda, ma non sono avanzi. */
const copying = new Set<string>()
/** I file arrivati da quando l'app è aperta: servono a chi stava già leggendo la cartella e non li ha visti. */
const landed: string[] = []

/**
 * Rilegge i file presenti e cancella gli avanzi: file che nessuna scheda nomina, lasciati da un import interrotto (l'app chiusa
 * a metà copia). Occupano spazio e l'utente non li vede. Le schede nel Cestino contano: il loro file deve restare.
 */
async function refresh(repo: Repo): Promise<void> {
  const before = landed.length
  // L'ordine conta: prima i file e quelli in corso di copia, poi i nomi nelle schede. Al contrario, una scheda nata
  // in mezzo non risulterebbe da nessuna delle due parti, e il suo file verrebbe cancellato.
  const present = await listDocumentFiles()
  const inProgress = new Set(copying)
  files.value = new Set([...present, ...landed.slice(before)])
  const named = new Set(await repo.documentFileNames())
  const orphans = present.filter(f => !named.has(f) && !inProgress.has(f))
  if (orphans.length > 0) await deleteDocuments(orphans)
}

/** Quanto si aspetta un video: l'originale, da cui serve solo l'anteprima, e la copia, che deve dimostrare di funzionare. */
const ORIGINAL_MS = 5000
const COPY_MS = 15_000

/** Un file scelto, comunque lo si copi: `copy` lo scrive nella cartella privata e risponde con i byte scritti. */
interface Original {
  copy(fileName: string, onProgress: (fraction: number) => void): Promise<number>
}

/** Un file scelto dalla pagina: lo copia lei, a pezzi. */
const fromFile = (file: File): Original => ({
  async copy(fileName, onProgress) {
    await copyToPrivate(file, fileName, (done, total) => onProgress(total === 0 ? 1 : done / total))
    return file.size
  },
})

/**
 * Copia `original` nella cartella privata come `<id>.<ext>` (mai con il nome scelto dall'utente) e ne crea la scheda, che `card` completa.
 * `card` è l'ultimo momento per annullare: dopo, la scheda c'è. Se qualcosa va storto il file copiato, anche a metà, viene cancellato e l'errore passa a chi chiama: niente avanzi né schede a metà.
 * `after`: vedi repo.addDocument.
 */
async function store(
  repo: Repo,
  original: Original,
  ext: string,
  onProgress: (fraction: number) => void,
  card: (base: { id: string; fileName: string; size: number }) => Promise<NewDocument>,
  after?: number,
): Promise<Document> {
  const id = crypto.randomUUID()
  const fileName = `${id}.${ext}`
  copying.add(fileName)
  try {
    onProgress(0)
    const size = await original.copy(fileName, onProgress)
    const doc = await repo.addDocument(await card({ id, fileName, size }), after)
    landed.push(fileName)
    // Senza questa riga il file appena importato comparirebbe subito come «File mancante».
    if (files.value) files.value = new Set(files.value).add(fileName)
    return doc
  } catch (err) {
    await deleteDocuments([fileName])
    throw err
  } finally {
    copying.delete(fileName)
  }
}

const percent = (fraction: number): ImportProgress => ({ label: `${Math.round(fraction * 100)}%`, fraction })

/** Importa un PDF dove dice `target`: lo copia mostrando l'avanzamento, ne conta le pagine e solo allora nasce la scheda (spec Leggere §7.3). */
async function importPdf(repo: Repo, file: File, target: ImportTarget): Promise<void> {
  if (busy.value) return
  busy.value = true
  const snackbar = useSnackbar()
  try {
    await store(repo, fromFile(file), 'pdf', f => (progress.value = percent(f)), async base => {
      const pdf = await openPdf(await documentSource(base.fileName))
      const { pageCount } = pdf
      pdf.close()
      return { ...base, kind: 'pdf', name: file.name.replace(/\.pdf$/i, ''), pageCount, ...target }
    })
    snackbar.show('PDF importato.')
  } catch (err) {
    console.error(err)
    snackbar.show(err instanceof PdfPasswordError ? 'Questo PDF è protetto da password.' : 'Importazione non riuscita.')
  } finally {
    busy.value = false
    progress.value = null
  }
}

/** I campi della scheda che dipendono dal tipo. */
type Fields = Pick<DocumentOf<'image'>, 'kind' | 'thumb'> | Pick<DocumentOf<'audio'>, 'kind' | 'durationMs'> | Pick<DocumentOf<'video'>, 'kind' | 'thumb' | 'durationMs'>

/** Un file controllato e pronto da copiare. */
interface Prepared extends Original {
  ext: string
  /** L'anteprima da mostrare nel pannello. */
  thumb: string | null
  /** I campi propri della scheda, chiesti quando la copia c'è già. Lancia un errore se la copia non va. */
  fields(fileName: string): Promise<Fields>
  /** Vero, dopo `fields`, se la copia non ha risposto in tempo: entra, ma l'utente deve saperlo. */
  unchecked?: boolean
}

/** Quello che cambia tra un tipo e l'altro; `F` è come si presenta un file scelto. */
interface MediaImport<F extends { name: string }> {
  kind: 'image' | 'audio' | 'video'
  /** La schermata da cui si importa: il pannello si apre solo se c'è ancora lei. */
  layer: LayerName
  /** I nomi di partenza dei file scelti insieme. */
  names: (fileNames: string[], at: Date) => string[]
  /** Il messaggio quando entra un file solo. */
  imported: string
  /** Quello che si sa prima di copiare. Lancia un errore se il file non va. `signal` arriva quando si tocca «Annulla». */
  prepare: (file: F, signal: AbortSignal) => Promise<Prepared>
  /** Vero se si può annullare. */
  cancellable?: boolean
  /** Il messaggio se i file scelti non ci stanno tutti; null se ci stanno. */
  noRoom?: (files: F[]) => Promise<string | null>
  /** Libera un originale, quando l'import è finito in qualunque modo. */
  release?: (file: F) => void
}

/** Le immagini si controllano prima di copiarle: il formato dai primi byte, e l'anteprima. */
const IMAGES: MediaImport<File> = {
  kind: 'image',
  layer: 'images',
  names: imageNames,
  imported: 'Immagine importata.',
  async prepare(file) {
    const { format, thumb } = await openImage(file)
    return { ...fromFile(file), ext: format, thumb, fields: async () => ({ kind: 'image', thumb }) }
  },
}

/** Gli audio si controllano dopo: solo il lettore del telefono sa cosa sa suonare, e legge dalla cartella privata (spec Audio §7.3). */
const AUDIOS: MediaImport<File> = {
  kind: 'audio',
  layer: 'audio',
  names: audioNames,
  imported: 'Audio importato.',
  prepare: async file => ({
    ...fromFile(file),
    ext: audioExtension(file.name),
    thumb: null,
    fields: async fileName => ({ kind: 'audio', durationMs: await audioPlayer.duration(fileName) }),
  }),
}

/**
 * I video si controllano due volte (spec Video §7.3): l'originale prima di copiarlo, per l'anteprima e per non copiare qualche GB che la WebView
 * non sa mostrare; poi la copia, che deve sapersi spostare. Se l'originale non risponde in tempo non si dice niente, decide la copia; se non
 * risponde la copia, o se è più corta di quanto diceva il telefono, il video entra e il messaggio dice di aprirlo prima di cancellare l'altro.
 */
const VIDEOS: MediaImport<PickedVideo> = {
  kind: 'video',
  layer: 'video',
  names: videoNames,
  imported: 'Video importato.',
  cancellable: true,
  noRoom: async files => {
    const free = await freeSpace()
    return free === null ? null : noRoomText(files.map(f => f.size), free)
  },
  release: file => file.release(),
  async prepare(file, signal) {
    const known = await inTime(checkVideo(file.url, { seekHalf: false, waitMs: ORIGINAL_MS, signal })).catch(async err => {
      // Di un originale che arriva da un'altra app un pezzo alla volta l'errore non dice niente: decide la copia.
      if (err instanceof VideoRefusedError && !(await file.isLocal())) return null
      throw err
    })
    let short = false
    const prepared: Prepared = {
      ext: videoExtension(file.name),
      thumb: known?.thumb ?? null,
      async copy(fileName, onProgress) {
        const written = await file.copyTo(fileName, onProgress, signal)
        short = file.size !== null && written < file.size
        return written
      },
      async fields(fileName) {
        const { url, release } = await videoSource(fileName)
        try {
          const copy = await inTime(checkVideo(url, { seekHalf: true, waitMs: COPY_MS, signal }))
          prepared.unchecked = copy === null || short
          return { kind: 'video', thumb: known?.thumb ?? copy?.thumb ?? null, durationMs: (copy ?? known)?.durationMs ?? null }
        } finally {
          release()
        }
      },
    }
    return prepared
  },
}

/** La risposta di un controllo, null se il tempo è scaduto. */
async function inTime(check: Promise<VideoInfo>): Promise<VideoInfo | null> {
  try {
    return await check
  } catch (err) {
    if (err instanceof VideoUncheckedError) return null
    throw err
  }
}

/** Un import in corso: `signal` arriva quando si tocca «Annulla», `report` mostra a che punto è, con «Annulla» se si può. */
interface Job {
  signal: AbortSignal
  report(progress: ImportProgress): void
}

/** Importa un file che `prepare` ha già controllato. Annullare vale fino a qui: un attimo dopo la scheda c'è. */
function enter(repo: Repo, job: Job, prepared: Prepared, onProgress: (fraction: number) => void, own: { name: string } & ImportTarget, after?: number): Promise<Document> {
  return store(repo, prepared, prepared.ext, onProgress, async base => {
    const fields = await prepared.fields(base.fileName)
    if (job.signal.aborted) throw new ImportStopped('cancelled')
    return { ...base, ...fields, ...own }
  }, after)
}

/**
 * Importa un file solo: chiede nome, categoria e «Riservata» con «Nuova immagine», «Nuovo audio» o «Nuovo video» (spec Immagini §7.3, spec Audio §7.3, spec Video §7.3) e solo dopo «Salva» lo copia.
 * Se intanto si è usciti dalla schermata o si è aperto altro, il pannello non si mette sopra quello che si sta facendo:
 * il file entra con il suo nome di partenza (core/importText.ts), e si rinomina dopo.
 */
async function importOne<F extends { name: string }>(media: MediaImport<F>, repo: Repo, file: F, target: ImportTarget, job: Job): Promise<void> {
  const prepared = await media.prepare(file, job.signal)
  const [fallbackName] = media.names([file.name], repo.now())
  const free = useLayers().stack.value.at(-1) === media.layer
  const choice = free ? await useNewMediaSheet().open({ kind: media.kind, thumb: prepared.thumb, fallbackName, ...target }) : { name: '', ...target }
  if (!choice) return
  await enter(repo, job, prepared, f => job.report(percent(f)), { name: choice.name || fallbackName, categoryId: choice.categoryId, reserved: choice.reserved })
  useSnackbar().show(prepared.unchecked ? "Video importato, ma il controllo non è riuscito: aprilo prima di cancellare l'originale." : media.imported)
}

/**
 * Importa più file insieme, senza chiedere niente: entrano con il nome del file, o la data se è solo un numero, dove dice `target` (spec Immagini §7.4).
 * Uno alla volta, dall'ultimo al primo: l'elenco va dal più recente, e così il primo scelto finisce in cima.
 * Se uno non va gli altri entrano lo stesso, e alla fine un messaggio solo dice quanti e quale manca. Se invece l'import si ferma, annullato o
 * senza più spazio, quelli già entrati restano e il messaggio nomina tutti gli altri.
 */
async function importMany<F extends { name: string }>(media: MediaImport<F>, repo: Repo, files: F[], target: ImportTarget, job: Job): Promise<void> {
  const refused: string[] = []
  const missing: string[] = []
  const unchecked: string[] = []
  const names = media.names(files.map(f => f.name), repo.now())
  let after = 0
  for (let done = 0; done < files.length; done++) {
    const index = files.length - 1 - done
    const file = files[index]
    const report = (fraction: number) => {
      job.report({ label: `${done + 1} di ${files.length}`, fraction: (done + fraction) / files.length })
    }
    report(0)
    try {
      const prepared = await media.prepare(file, job.signal)
      const doc = await enter(repo, job, prepared, report, { name: names[index], ...target }, after)
      after = doc.createdAt
      if (prepared.unchecked) unchecked.unshift(names[index])
    } catch (err) {
      if (err instanceof ImportStopped) {
        const left = [...names.slice(0, index + 1), ...missing]
        useSnackbar().show(withUnchecked(stoppedText(err.message, files.length - left.length, files.length, left), unchecked))
        return
      }
      console.error(err)
      // Si va all'indietro: così l'elenco resta nell'ordine in cui li ha scelti l'utente.
      refused.unshift(file.name)
      missing.unshift(names[index])
    }
  }
  useSnackbar().show(withUnchecked(summary(files.length - refused.length, refused, media.kind), unchecked))
}

/** La frase finale, con in coda i video da ricontrollare. */
const withUnchecked = (text: string, unchecked: string[]): string => (unchecked.length === 0 ? text : `${text} ${uncheckedText(unchecked)}`)

/** Gli errori che hanno già un messaggio per l'utente. */
const TOLD = [ImageRefusedError, AudioRefusedError, VideoRefusedError, ImportStopped]

/** Importa i file scelti dove dice `target`. Con un import già in corso non fa niente. */
async function importMedia<F extends { name: string }>(media: MediaImport<F>, repo: Repo, files: F[], target: ImportTarget): Promise<void> {
  const release = () => files.forEach(f => media.release?.(f))
  if (busy.value || files.length === 0) return release()
  busy.value = true
  const stop = new AbortController()
  const cancel = media.cancellable ? { cancel: () => stop.abort() } : {}
  const job: Job = { signal: stop.signal, report: p => (progress.value = { ...p, ...cancel }) }
  try {
    // Prima di tutto: o ci stanno tutti, o non si comincia.
    const noRoom = await media.noRoom?.(files)
    if (noRoom) useSnackbar().show(noRoom)
    else if (files.length === 1) await importOne(media, repo, files[0], target, job)
    else await importMany(media, repo, files, target, job)
  } catch (err) {
    if (!(err instanceof ImportStopped)) console.error(err)
    useSnackbar().show(TOLD.some(known => err instanceof known) ? (err as Error).message : 'Importazione non riuscita.')
  } finally {
    busy.value = false
    progress.value = null
    release()
  }
}

/** I file presenti, l'import in corso, e le azioni che li cambiano. */
export function useMediaImport() {
  return {
    files: files as Readonly<Ref<ReadonlySet<string> | null>>,
    progress: readonly(progress),
    busy: readonly(busy),
    refresh,
    importPdf,
    importImages: (repo: Repo, files: File[], target: ImportTarget) => importMedia(IMAGES, repo, files, target),
    importAudio: (repo: Repo, files: File[], target: ImportTarget) => importMedia(AUDIOS, repo, files, target),
    importVideos: (repo: Repo, videos: PickedVideo[], target: ImportTarget) => importMedia(VIDEOS, repo, videos, target),
  }
}

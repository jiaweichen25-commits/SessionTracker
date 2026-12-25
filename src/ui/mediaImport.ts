/**
 * L'import dei file (PDF, immagini e audio) e l'elenco di quelli presenti nella cartella privata, condivisi da tutta l'app.
 * Stanno fuori dalle schermate perché una copia continua anche se si esce: rientrando si vede l'avanzamento, e il file
 * appena arrivato non risulta mancante. Qui vive anche la pulizia dei file che nessuna scheda nomina più, che deve sapere
 * quali copie sono in corso (spec Immagini §8). Lo usano MediaList.vue e le schermate «Leggere», «Immagini» e «Audio».
 */
import { readonly, type Ref, shallowRef } from 'vue'
import { audioExtension, audioNames } from '../core/audio'
import { imageNames } from '../core/imageFile'
import { summary } from '../core/importText'
import type { Document } from '../core/model'
import type { NewDocument, Repo } from '../db/repo'
import { AudioRefusedError, audioPlayer } from '../platform/audioPlayer'
import { copyToPrivate, deleteDocuments, documentSource, listDocumentFiles } from '../platform/documentFiles'
import { ImageRefusedError, openImage } from '../platform/images'
import { openPdf, PdfPasswordError } from '../platform/pdf'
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

/**
 * Copia `file` nella cartella privata come `<id>.<ext>` (mai con il nome scelto dall'utente) e ne crea la scheda, che `card` completa.
 * Se qualcosa va storto il file copiato, anche a metà, viene cancellato e l'errore passa a chi chiama: niente avanzi né schede a metà.
 * `after`: vedi repo.addDocument.
 */
async function store(
  repo: Repo,
  file: File,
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
    await copyToPrivate(file, fileName, (done, total) => onProgress(total === 0 ? 1 : done / total))
    const doc = await repo.addDocument(await card({ id, fileName, size: file.size }), after)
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
    await store(repo, file, 'pdf', f => (progress.value = percent(f)), async base => {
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

/** Quello che cambia tra un import di immagini e uno di audio. */
interface MediaImport {
  kind: 'image' | 'audio'
  /** La schermata da cui si importa: il pannello si apre solo se c'è ancora lei. */
  layer: LayerName
  /** I nomi di partenza dei file scelti insieme. */
  names: (fileNames: string[], at: Date) => string[]
  /** Il messaggio quando entra un file solo. */
  imported: string
  /** Quello che si sa prima di copiare: l'estensione, l'anteprima, e i campi propri della scheda, chiesti quando la copia c'è già. Lancia un errore se il file non va. */
  prepare: (file: File) => Promise<{ ext: string; thumb: string | null; fields: (fileName: string) => Promise<{ kind: 'image'; thumb: string | null } | { kind: 'audio'; durationMs: number | null }> }>
}

/** Le immagini si controllano prima di copiarle: il formato dai primi byte, e l'anteprima. */
const IMAGES: MediaImport = {
  kind: 'image',
  layer: 'images',
  names: imageNames,
  imported: 'Immagine importata.',
  async prepare(file) {
    const { format, thumb } = await openImage(file)
    return { ext: format, thumb, fields: async () => ({ kind: 'image', thumb }) }
  },
}

/** Gli audio si controllano dopo: solo il lettore del telefono sa cosa sa suonare, e legge dalla cartella privata (spec Audio §7.3). */
const AUDIOS: MediaImport = {
  kind: 'audio',
  layer: 'audio',
  names: audioNames,
  imported: 'Audio importato.',
  prepare: async file => ({
    ext: audioExtension(file.name),
    thumb: null,
    fields: async fileName => ({ kind: 'audio', durationMs: await audioPlayer.duration(fileName) }),
  }),
}

/**
 * Importa un file solo: chiede nome, categoria e «Riservata» con «Nuova immagine» o «Nuovo audio» (spec Immagini §7.3, spec Audio §7.3) e solo dopo «Salva» lo copia.
 * Se intanto si è usciti dalla schermata o si è aperto altro, il pannello non si mette sopra quello che si sta facendo:
 * il file entra con il suo nome di partenza (core/importText.ts), e si rinomina dopo.
 */
async function importOne(media: MediaImport, repo: Repo, file: File, target: ImportTarget): Promise<void> {
  const { ext, thumb, fields } = await media.prepare(file)
  const [fallbackName] = media.names([file.name], repo.now())
  const free = useLayers().stack.value.at(-1) === media.layer
  const choice = free ? await useNewMediaSheet().open({ kind: media.kind, thumb, fallbackName, ...target }) : { name: '', ...target }
  if (!choice) return
  await store(repo, file, ext, f => (progress.value = percent(f)), async base => ({
    ...base,
    ...(await fields(base.fileName)),
    name: choice.name || fallbackName,
    categoryId: choice.categoryId,
    reserved: choice.reserved,
  }))
  useSnackbar().show(media.imported)
}

/**
 * Importa più file insieme, senza chiedere niente: entrano con il nome del file, o la data se è solo un numero, dove dice `target` (spec Immagini §7.4).
 * Uno alla volta, dall'ultimo al primo: l'elenco va dal più recente, e così il primo scelto finisce in cima.
 * Se uno non va gli altri entrano lo stesso, e alla fine un messaggio solo dice quanti e quale manca.
 */
async function importMany(media: MediaImport, repo: Repo, files: File[], target: ImportTarget): Promise<void> {
  const refused: string[] = []
  const names = media.names(files.map(f => f.name), repo.now())
  let after = 0
  for (let done = 0; done < files.length; done++) {
    const index = files.length - 1 - done
    const file = files[index]
    const report = (fraction: number) => {
      progress.value = { label: `${done + 1} di ${files.length}`, fraction: (done + fraction) / files.length }
    }
    report(0)
    try {
      const { ext, fields } = await media.prepare(file)
      const doc = await store(repo, file, ext, report, async base => ({ ...base, ...(await fields(base.fileName)), name: names[index], ...target }), after)
      after = doc.createdAt
    } catch (err) {
      console.error(err)
      // Si va all'indietro: così l'elenco resta nell'ordine in cui li ha scelti l'utente.
      refused.unshift(file.name)
    }
  }
  useSnackbar().show(summary(files.length - refused.length, refused, media.kind))
}

/** Importa i file scelti dove dice `target`. Con un import già in corso non fa niente. */
async function importMedia(media: MediaImport, repo: Repo, files: File[], target: ImportTarget): Promise<void> {
  if (busy.value || files.length === 0) return
  busy.value = true
  try {
    if (files.length === 1) await importOne(media, repo, files[0], target)
    else await importMany(media, repo, files, target)
  } catch (err) {
    console.error(err)
    useSnackbar().show(err instanceof ImageRefusedError || err instanceof AudioRefusedError ? err.message : 'Importazione non riuscita.')
  } finally {
    busy.value = false
    progress.value = null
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
  }
}

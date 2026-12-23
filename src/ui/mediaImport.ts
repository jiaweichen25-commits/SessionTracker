/**
 * L'import dei file (PDF e immagini) e l'elenco di quelli presenti nella cartella privata, condivisi da tutta l'app.
 * Stanno fuori dalle schermate perché una copia continua anche se si esce: rientrando si vede l'avanzamento, e il file
 * appena arrivato non risulta mancante. Qui vive anche la pulizia dei file che nessuna scheda nomina più, che deve sapere
 * quali copie sono in corso (spec Immagini §8). Lo usano MediaList.vue e le schermate «Leggere» e «Immagini».
 */
import { readonly, type Ref, shallowRef } from 'vue'
import { imageNames, importSummary } from '../core/imageFile'
import type { Document } from '../core/model'
import type { NewDocument, Repo } from '../db/repo'
import { copyToPrivate, deleteDocuments, documentSource, listDocumentFiles } from '../platform/documentFiles'
import { ImageRefusedError, openImage } from '../platform/images'
import { openPdf, PdfPasswordError } from '../platform/pdf'
import { useLayers } from './layers'
import { useNewImageSheet } from './sheets'
import { useSnackbar } from './snackbar'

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

/** Importa un PDF nella categoria data: lo copia mostrando l'avanzamento, ne conta le pagine e solo allora nasce la scheda (spec Leggere §7.3). */
async function importPdf(repo: Repo, file: File, categoryId: string | null): Promise<void> {
  if (busy.value) return
  busy.value = true
  const snackbar = useSnackbar()
  try {
    await store(repo, file, 'pdf', f => (progress.value = percent(f)), async base => {
      const pdf = await openPdf(await documentSource(base.fileName))
      const { pageCount } = pdf
      pdf.close()
      return { ...base, kind: 'pdf', name: file.name.replace(/\.pdf$/i, ''), pageCount, categoryId }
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

/**
 * Importa un'immagine sola: la controlla, chiede nome e categoria con «Nuova immagine» (spec Immagini §7.3) e solo dopo «Salva» la copia.
 * Se intanto si è usciti dalla schermata o si è aperto altro, il pannello non si mette sopra quello che si sta facendo:
 * l'immagine entra con il suo nome di partenza (core/imageFile.ts), e si rinomina dopo.
 */
async function importOneImage(repo: Repo, file: File, categoryId: string | null): Promise<void> {
  const { format, thumb } = await openImage(file)
  const [fallbackName] = imageNames([file.name], repo.now())
  const free = useLayers().stack.value.at(-1) === 'images'
  const choice = free ? await useNewImageSheet().open({ thumb, fallbackName, categoryId }) : { name: '', categoryId }
  if (!choice) return
  await store(repo, file, format, f => (progress.value = percent(f)), async base => ({
    ...base,
    kind: 'image',
    name: choice.name || fallbackName,
    thumb,
    categoryId: choice.categoryId,
  }))
  useSnackbar().show('Immagine importata.')
}

/**
 * Importa più immagini insieme, senza chiedere niente: entrano con il nome del file, o la data se è solo un numero, nella categoria del filtro (spec Immagini §7.4).
 * Una alla volta, dall'ultima alla prima: l'elenco va dalla più recente, e così la prima scelta finisce in cima.
 * Se una non va le altre entrano lo stesso, e alla fine un messaggio solo dice quante e quale manca.
 */
async function importManyImages(repo: Repo, files: File[], categoryId: string | null): Promise<void> {
  const refused: string[] = []
  const names = imageNames(files.map(f => f.name), repo.now())
  let after = 0
  for (let done = 0; done < files.length; done++) {
    const index = files.length - 1 - done
    const file = files[index]
    const report = (fraction: number) => {
      progress.value = { label: `${done + 1} di ${files.length}`, fraction: (done + fraction) / files.length }
    }
    report(0)
    try {
      const { format, thumb } = await openImage(file)
      const doc = await store(repo, file, format, report, async base => ({ ...base, kind: 'image', name: names[index], thumb, categoryId }), after)
      after = doc.createdAt
    } catch (err) {
      console.error(err)
      // Si va all'indietro: così l'elenco resta nell'ordine in cui le ha scelte l'utente.
      refused.unshift(file.name)
    }
  }
  useSnackbar().show(importSummary(files.length - refused.length, refused))
}

/** Importa le immagini scelte; la categoria di partenza è quella del filtro. Con un import già in corso non fa niente. */
async function importImages(repo: Repo, files: File[], categoryId: string | null): Promise<void> {
  if (busy.value || files.length === 0) return
  busy.value = true
  try {
    if (files.length === 1) await importOneImage(repo, files[0], categoryId)
    else await importManyImages(repo, files, categoryId)
  } catch (err) {
    console.error(err)
    useSnackbar().show(err instanceof ImageRefusedError ? err.message : 'Importazione non riuscita.')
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
    importImages,
  }
}

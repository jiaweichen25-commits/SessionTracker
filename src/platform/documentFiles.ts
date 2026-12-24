/**
 * I file importati (PDF, immagini e audio): scegliere uno o più file dal telefono, copiarli nella cartella privata dell'app
 * (a pezzi, senza tenerlo tutto in memoria), darne la sorgente a chi li mostra, elencare i file che ci sono e cancellarli.
 * Li usano l'import (ui/mediaImport.ts), platform/images.ts, il lettore, il Cestino e l'import di un backup. Il database non passa mai di qui.
 */
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { toBase64 } from './files'
import type { PdfSource } from './pdf'

/** La sottocartella della cartella privata (Directory.Data) in cui stanno i PDF, le immagini e gli audio. La stessa cartella la legge il servizio Java che suona (AudioService). */
export const DOCUMENTS_DIR = 'documents'

/**
 * Quanto si legge e si scrive per volta durante la copia: 1 MB.
 * In base64 diventano circa 1,4 MB di testo, che è il massimo che la copia tiene in memoria;
 * una dispensa scannerizzata da 200 MB si copia con la stessa memoria di una da 2 MB. Con fette da 256 KB una dispensa da 76 MB ci metteva quasi il doppio.
 */
const CHUNK = 1024 * 1024

/** L'indirizzo di un file importato nella cartella privata. */
const pathOf = (fileName: string) => `${DOCUMENTS_DIR}/${fileName}`

/**
 * Apre il selettore file del telefono, limitato ai tipi di `accept`, e restituisce i file scelti; un elenco vuoto se l'utente annulla.
 * Con `multiple` se ne può scegliere più d'uno: il selettore di Capacitor lo sa già fare, senza plugin nuovi.
 * Nel browser (npm run dev) funziona uguale: è lo stesso `<input type="file">`.
 */
export function pickFiles(accept: string, multiple: boolean): Promise<File[]> {
  return new Promise(resolve => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.multiple = multiple
    input.hidden = true
    /** Toglie il campo dalla pagina e risponde una volta sola. */
    const finish = (files: File[]) => {
      input.remove()
      resolve(files)
    }
    input.addEventListener('change', () => finish([...(input.files ?? [])]), { once: true })
    // I browser recenti avvisano quando il selettore si chiude senza scegliere niente.
    input.addEventListener('cancel', () => finish([]), { once: true })
    document.body.append(input)
    input.click()
  })
}

/** Fa scegliere un PDF solo; null se l'utente annulla. */
export async function pickPdf(): Promise<File | null> {
  return (await pickFiles('application/pdf', false))[0] ?? null
}

/**
 * Copia un file nella cartella privata, a fette di CHUNK byte: la prima crea il file, le altre si aggiungono in coda.
 * `onProgress` riceve quanti byte sono stati scritti e quanti sono in tutto, per la scritta «Importazione in corso…».
 * Non converte mai tutto il file in una volta: così non c'è nessun limite di dimensione da imporre all'utente.
 */
export async function copyToPrivate(file: File, fileName: string, onProgress: (done: number, total: number) => void): Promise<void> {
  const path = pathOf(fileName)
  let done = 0
  let pezzi = 0
  do {
    const end = Math.min(done + CHUNK, file.size)
    const data = await toBase64(file.slice(done, end))
    // `recursive` crea la sottocartella `documents/` la prima volta che serve.
    if (pezzi === 0) await Filesystem.writeFile({ path, data, directory: Directory.Data, recursive: true })
    else await Filesystem.appendFile({ path, data, directory: Directory.Data })
    pezzi++
    done = end
    onProgress(done, file.size)
  } while (done < file.size)
}

/** I byte di un file della cartella privata. */
export async function readDocument(fileName: string): Promise<Uint8Array> {
  const { data } = await Filesystem.readFile({ path: pathOf(fileName), directory: Directory.Data })
  // Su Android arriva base64; il ripiego web di Capacitor può restituire direttamente un Blob.
  if (typeof data !== 'string') return new Uint8Array(await data.arrayBuffer())
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** I nomi dei file che ci sono davvero nella cartella privata, in una lettura sola; elenco vuoto se la cartella non esiste ancora. */
export async function listDocumentFiles(): Promise<string[]> {
  try {
    const { files } = await Filesystem.readdir({ path: DOCUMENTS_DIR, directory: Directory.Data })
    return files.map(f => f.name)
  } catch {
    return []
  }
}

/** Cancella i file che non servono più. Un file già sparito non ferma gli altri. */
export async function deleteDocuments(fileNames: string[]): Promise<void> {
  for (const fileName of fileNames) {
    try {
      await Filesystem.deleteFile({ path: pathOf(fileName), directory: Directory.Data })
    } catch {
      // Il file non c'era: va bene lo stesso, l'obiettivo era che non ci fosse.
    }
  }
}

/**
 * La sorgente per leggere un file della cartella privata: la usano PDF.js e le immagini (platform/images.ts).
 * Su Android è un indirizzo che la WebView legge direttamente dal disco: così una dispensa scannerizzata
 * da cento MB non viene portata tutta in memoria, che è lo stesso motivo per cui la copia va a pezzi (spec §7.3).
 * Nel browser quell'indirizzo non esiste (il ripiego web di Capacitor tiene i file dove può), quindi restano i byte,
 * che su Android servono solo come ripiego se l'indirizzo non si legge: `data()` non fa niente finché non lo si chiama.
 */
export async function documentSource(fileName: string): Promise<PdfSource> {
  const data = () => readDocument(fileName)
  if (!Capacitor.isNativePlatform()) return { data }
  const { uri } = await Filesystem.getUri({ path: pathOf(fileName), directory: Directory.Data })
  return { url: Capacitor.convertFileSrc(uri), data }
}

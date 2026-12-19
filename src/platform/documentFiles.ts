/**
 * I file dei PDF importati in «Leggere»: scegliere un file dal telefono, copiarlo nella cartella privata dell'app
 * (a pezzi, senza tenerlo tutto in memoria), darne la sorgente a PDF.js, elencare i file che ci sono e cancellarli.
 * Li usano la schermata Leggere, il lettore, il Cestino e l'import di un backup. Il database non passa mai di qui.
 */
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { toBase64 } from './files'
import type { PdfSource } from './pdf'

/** La sottocartella della cartella privata (Directory.Data) in cui stanno i PDF. */
export const DOCUMENTS_DIR = 'documents'

/**
 * Quanto si legge e si scrive per volta durante la copia: 256 KB.
 * In base64 diventano circa 350 KB di testo, che è il massimo che la copia tiene in memoria;
 * una dispensa scannerizzata da 200 MB si copia con la stessa memoria di una da 2 MB.
 */
const CHUNK = 256 * 1024

/** L'indirizzo di un PDF nella cartella privata. */
const pathOf = (fileName: string) => `${DOCUMENTS_DIR}/${fileName}`

/**
 * Apre il selettore file del telefono, limitato ai PDF, e restituisce il file scelto; null se l'utente annulla.
 * Nel browser (npm run dev) funziona uguale: è lo stesso `<input type="file">`.
 */
export function pickPdf(): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/pdf'
    input.hidden = true
    /** Toglie il campo dalla pagina e risponde una volta sola. */
    const finish = (file: File | null) => {
      input.remove()
      resolve(file)
    }
    input.addEventListener('change', () => finish(input.files?.[0] ?? null), { once: true })
    // I browser recenti avvisano quando il selettore si chiude senza scegliere niente.
    input.addEventListener('cancel', () => finish(null), { once: true })
    document.body.append(input)
    input.click()
  })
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

/** I byte di un PDF della cartella privata, da dare a PDF.js. */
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

/** Cancella i file dei PDF che non servono più. Un file già sparito non ferma gli altri. */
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
 * La sorgente da dare a PDF.js per leggere un PDF della cartella privata.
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

/**
 * Consegna all'utente i file esportati (PDF, CSV, backup JSON): su Android con il menù Condividi, nel browser come download.
 * Lo usa la schermata Esporta.
 */
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

/**
 * Consegna un file all'utente. Su Android lo scrive nella cache dell'app e lo offre nel menù Condividi di sistema
 * (salva in File, manda al PC…); nel browser lo scarica. Il testo si scrive in UTF-8, così il CSV conserva il suo BOM.
 */
export async function saveAndShare(fileName: string, mime: string, data: string | Blob): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile(
      typeof data === 'string'
        ? { path: fileName, data, directory: Directory.Cache, encoding: Encoding.UTF8 }
        : { path: fileName, data: await toBase64(data), directory: Directory.Cache },
    )
    await Share.share({ title: fileName, files: [uri] })
    return
  }
  // Nel browser: un link nascosto con l'attributo download, cliccato dal codice.
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.hidden = true
  document.body.append(link)
  link.click()
  link.remove()
  // Libera il file dalla memoria, con un attimo di ritardo perché il download faccia in tempo a partire.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Blob → testo base64, come lo vuole Filesystem.writeFile per i file binari (il PDF). Va a pezzi di 32 KB: String.fromCharCode con troppi argomenti va in errore. Lo usa anche documentFiles.ts. */
export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

/**
 * Hands a file to the user. On Android it is written to the app's cache and offered in the system share sheet
 * (save to Files, send to the PC…); on the web it downloads. Text is written as UTF-8, so the CSV keeps its BOM.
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
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.hidden = true
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

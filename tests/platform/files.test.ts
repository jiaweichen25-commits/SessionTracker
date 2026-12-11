/**
 * Controlla come l'app consegna un file esportato (saveAndShare in src/platform/files.ts).
 * Sul web lo scarica con un link "download"; su Android lo scrive nella cache e apre il menù Condividi.
 * Un testo si scrive in UTF-8, così il CSV tiene il BOM che serve a Excel.
 */
import { Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { saveAndShare } from '../../src/platform/files'

// Stato condiviso con i finti moduli qui sotto: se fingere di essere su Android, e l'elenco delle chiamate in ordine.
// vi.hoisted serve perché Vitest sposta i vi.mock in cima al file, prima di ogni altra riga.
const env = vi.hoisted(() => ({ native: false, calls: [] as string[] }))
// Capacitor finto: se siamo su Android lo decide env.native
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }))
// Filesystem finto: annota la chiamata e risponde con l'indirizzo del file nella cache
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    writeFile: vi.fn(async ({ path }: { path: string }) => {
      env.calls.push('writeFile')
      return { uri: `file:///cache/${path}` }
    }),
  },
}))
// Share finto: annota la chiamata, senza aprire nessun menù
vi.mock('@capacitor/share', () => ({
  Share: {
    share: vi.fn(async () => {
      env.calls.push('share')
      return {}
    }),
  },
}))

// dopo ogni test: di nuovo sul web, elenco delle chiamate vuoto, conteggi azzerati e spie tolte
afterEach(() => {
  env.native = false
  env.calls = []
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

test('sul web scarica il file con un link "download"', async () => {
  const downloads: Array<[string | null, string]> = []
  // il click sul link è finto: invece di scaricare, annota il nome del file e l'indirizzo
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push([this.getAttribute('download'), this.href])
  })
  await saveAndShare('sessiontracker-2026-12-09.csv', 'text/csv', 'Giorno;Task\r\n')
  expect(downloads).toHaveLength(1)
  expect(downloads[0][0]).toBe('sessiontracker-2026-12-09.csv')
  // l'indirizzo punta ai dati in memoria (blob:)
  expect(downloads[0][1]).toMatch(/^blob:/)
  expect(Filesystem.writeFile).not.toHaveBeenCalled()
  // dopo il click il link viene tolto dalla pagina
  expect(document.querySelector('a[download]')).toBeNull()
})

test('su Android scrive nella cache e apre il menù Condividi con quel file', async () => {
  env.native = true
  // un PDF arriva come Blob, e su Android si scrive in base64
  await saveAndShare('sessiontracker-2026-12-09.pdf', 'application/pdf', new Blob(['%PDF-1.4']))
  expect(env.calls).toEqual(['writeFile', 'share'])
  expect(Filesystem.writeFile).toHaveBeenCalledWith({ path: 'sessiontracker-2026-12-09.pdf', data: btoa('%PDF-1.4'), directory: 'CACHE' })
  expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ files: ['file:///cache/sessiontracker-2026-12-09.pdf'] }))
})

test('su Android un testo si scrive in UTF-8, così il CSV tiene il BOM', async () => {
  env.native = true
  // il testo comincia con il BOM, un carattere invisibile (U+FEFF) prima di "Giorno"
  await saveAndShare('sessiontracker-2026-12-09.csv', 'text/csv', '﻿Giorno;Task\r\n')
  expect(Filesystem.writeFile).toHaveBeenCalledWith({
    path: 'sessiontracker-2026-12-09.csv', data: '﻿Giorno;Task\r\n', directory: 'CACHE', encoding: 'utf8',
  })
})

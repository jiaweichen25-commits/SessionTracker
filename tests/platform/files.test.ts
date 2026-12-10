import { Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { saveAndShare } from '../../src/platform/files'

const env = vi.hoisted(() => ({ native: false, calls: [] as string[] }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }))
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
vi.mock('@capacitor/share', () => ({
  Share: {
    share: vi.fn(async () => {
      env.calls.push('share')
      return {}
    }),
  },
}))

afterEach(() => {
  env.native = false
  env.calls = []
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

test('sul web scarica il file con un link "download"', async () => {
  const downloads: Array<[string | null, string]> = []
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push([this.getAttribute('download'), this.href])
  })
  await saveAndShare('sessiontracker-2026-12-09.csv', 'text/csv', 'Giorno;Task\r\n')
  expect(downloads).toHaveLength(1)
  expect(downloads[0][0]).toBe('sessiontracker-2026-12-09.csv')
  expect(downloads[0][1]).toMatch(/^blob:/)
  expect(Filesystem.writeFile).not.toHaveBeenCalled()
  expect(document.querySelector('a[download]')).toBeNull()
})

test('su Android scrive nella cache e apre il menù Condividi con quel file', async () => {
  env.native = true
  await saveAndShare('sessiontracker-2026-12-09.pdf', 'application/pdf', new Blob(['%PDF-1.4']))
  expect(env.calls).toEqual(['writeFile', 'share'])
  expect(Filesystem.writeFile).toHaveBeenCalledWith({ path: 'sessiontracker-2026-12-09.pdf', data: btoa('%PDF-1.4'), directory: 'CACHE' })
  expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ files: ['file:///cache/sessiontracker-2026-12-09.pdf'] }))
})

test('su Android un testo si scrive in UTF-8, così il CSV tiene il BOM', async () => {
  env.native = true
  await saveAndShare('sessiontracker-2026-12-09.csv', 'text/csv', '﻿Giorno;Task\r\n')
  expect(Filesystem.writeFile).toHaveBeenCalledWith({
    path: 'sessiontracker-2026-12-09.csv', data: '﻿Giorno;Task\r\n', directory: 'CACHE', encoding: 'utf8',
  })
})

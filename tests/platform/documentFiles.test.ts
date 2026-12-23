/**
 * I file dei PDF nella cartella privata dell'app (src/platform/documentFiles.ts): scelta del file,
 * copia a pezzi con l'avanzamento, lettura, elenco e cancellazione.
 * Il Filesystem di Capacitor è finto: qui si controlla come l'app lo usa, non che Android scriva davvero.
 */
import { Filesystem } from '@capacitor/filesystem'
import { copyToPrivate, deleteDocuments, DOCUMENTS_DIR, documentSource, listDocumentFiles, pickFiles, pickPdf, readDocument } from '../../src/platform/documentFiles'

// Se fingere di essere su Android; vi.hoisted perché i vi.mock salgono in cima al file.
const env = vi.hoisted(() => ({ native: false }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native, convertFileSrc: (uri: string) => uri.replace('file://', 'https://localhost/_capacitor_file_') },
}))
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn(async () => ({})) } }))

// Filesystem finto: annota le chiamate e risponde come farebbe Android.
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    writeFile: vi.fn(async () => ({ uri: 'file:///data/x' })),
    appendFile: vi.fn(async () => {}),
    readFile: vi.fn(async () => ({ data: btoa('%PDF-1.4') })),
    readdir: vi.fn(async () => ({ files: [{ name: 'd1.pdf' }, { name: 'd2.pdf' }] })),
    deleteFile: vi.fn(async () => {}),
    getUri: vi.fn(async ({ path }: { path: string }) => ({ uri: `file:///data/user/0/app/files/${path}` })),
  },
}))

afterEach(() => {
  env.native = false
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

/** Un file finto di `size` byte, come quello che il selettore restituisce. */
const fileDa = (size: number) => new File([new Uint8Array(size)], 'Reti — lezione 4.pdf', { type: 'application/pdf' })

test('copyToPrivate scrive a pezzi, non tutto in una volta', async () => {
  await copyToPrivate(fileDa(3_000_000), 'd1.pdf', () => {})
  // il primo pezzo crea il file, gli altri si aggiungono in coda
  expect(Filesystem.writeFile).toHaveBeenCalledTimes(1)
  expect(Filesystem.appendFile).toHaveBeenCalled()
  expect(Filesystem.writeFile).toHaveBeenCalledWith(expect.objectContaining({ path: `${DOCUMENTS_DIR}/d1.pdf`, directory: 'DATA', recursive: true }))
})

test('copyToPrivate racconta l\'avanzamento fino alla fine', async () => {
  const visti: number[] = []
  await copyToPrivate(fileDa(3_000_000), 'd1.pdf', (done, total) => visti.push(done / total))
  expect(visti.length).toBeGreaterThan(1)
  expect(visti.at(-1)).toBe(1)
  // l'avanzamento non torna mai indietro
  expect([...visti].sort((a, b) => a - b)).toEqual(visti)
})

test('copyToPrivate non tiene mai in memoria tutto il file', async () => {
  // ogni pezzo scritto è al massimo 1 MB (1,4 in base64), anche per un file da 5 MB
  await copyToPrivate(fileDa(5_000_000), 'd1.pdf', () => {})
  const scritti = [...vi.mocked(Filesystem.writeFile).mock.calls, ...vi.mocked(Filesystem.appendFile).mock.calls]
  for (const [arg] of scritti) expect((arg as { data: string }).data.length).toBeLessThanOrEqual(1_400_000)
})

test('una dispensa pesante si copia in pochi passaggi: ogni scrittura costa', async () => {
  // misurato sul telefono: 76 MB a fette da 256 KB ci mettevano quasi il doppio che a fette da 1 MB
  await copyToPrivate(fileDa(10_000_000), 'd1.pdf', () => {})
  expect(vi.mocked(Filesystem.writeFile).mock.calls.length + vi.mocked(Filesystem.appendFile).mock.calls.length).toBeLessThanOrEqual(10)
})

test('readDocument restituisce i byte del file', async () => {
  const bytes = await readDocument('d1.pdf')
  expect(new TextDecoder().decode(bytes)).toBe('%PDF-1.4')
  expect(Filesystem.readFile).toHaveBeenCalledWith(expect.objectContaining({ path: `${DOCUMENTS_DIR}/d1.pdf`, directory: 'DATA' }))
})

test('listDocumentFiles legge la cartella una volta sola', async () => {
  expect(await listDocumentFiles()).toEqual(['d1.pdf', 'd2.pdf'])
  expect(Filesystem.readdir).toHaveBeenCalledTimes(1)
})

test('listDocumentFiles dà un elenco vuoto se la cartella non c\'è ancora', async () => {
  vi.mocked(Filesystem.readdir).mockRejectedValueOnce(new Error('Directory does not exist'))
  expect(await listDocumentFiles()).toEqual([])
})

test('deleteDocuments non si ferma su un file che non c\'è', async () => {
  vi.mocked(Filesystem.deleteFile).mockRejectedValueOnce(new Error('File does not exist'))
  await expect(deleteDocuments(['manca.pdf', 'c-e.pdf'])).resolves.toBeUndefined()
  expect(Filesystem.deleteFile).toHaveBeenCalledTimes(2)
})

test('deleteDocuments con la lista vuota non tocca niente', async () => {
  await deleteDocuments([])
  expect(Filesystem.deleteFile).not.toHaveBeenCalled()
})

test('pickPdf chiede un PDF solo e restituisce il file scelto', async () => {
  const file = fileDa(10)
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
    expect(this.accept).toBe('application/pdf')
    Object.defineProperty(this, 'files', { value: [file], configurable: true })
    this.dispatchEvent(new Event('change'))
  })
  expect(await pickPdf()).toBe(file)
  // il campo nascosto non resta nella pagina
  expect(document.querySelector('input[type="file"]')).toBeNull()
})

test('pickFiles con la scelta multipla restituisce tutti i file, nell\'ordine', async () => {
  const scelti = [fileDa(1), fileDa(2), fileDa(3)]
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
    expect(this.accept).toBe('image/png,image/gif')
    expect(this.multiple).toBe(true)
    Object.defineProperty(this, 'files', { value: scelti, configurable: true })
    this.dispatchEvent(new Event('change'))
  })
  expect(await pickFiles('image/png,image/gif', true)).toEqual(scelti)
})

test('pickFiles dà un elenco vuoto se l\'utente annulla', async () => {
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
    this.dispatchEvent(new Event('cancel'))
  })
  expect(await pickFiles('image/png', true)).toEqual([])
})

test('pickPdf dà null se l\'utente annulla', async () => {
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
    this.dispatchEvent(new Event('cancel'))
  })
  expect(await pickPdf()).toBeNull()
})

test('su Android la sorgente per PDF.js è un indirizzo, non i byte del file', async () => {
  // Leggere in memoria una dispensa scannerizzata da 100 MB farebbe fuori la WebView (spec §7.3):
  // con l'indirizzo è la WebView a leggere il file dal disco.
  env.native = true
  const source = await documentSource('d1.pdf')
  expect(source.url).toBe(`https://localhost/_capacitor_file_/data/user/0/app/files/${DOCUMENTS_DIR}/d1.pdf`)
  expect(Filesystem.readFile).not.toHaveBeenCalled()
})

test('nel browser la sorgente sono i byte, perché quell\'indirizzo non esiste', async () => {
  const source = await documentSource('d1.pdf')
  expect(source.url).toBeUndefined()
  expect(new TextDecoder().decode(await source.data())).toBe('%PDF-1.4')
})

test('anche su Android i byte restano disponibili come ripiego, ma solo se qualcuno li chiede', async () => {
  env.native = true
  const source = await documentSource('d1.pdf')
  expect(Filesystem.readFile).not.toHaveBeenCalled()
  expect(new TextDecoder().decode(await source.data())).toBe('%PDF-1.4')
  expect(Filesystem.readFile).toHaveBeenCalledOnce()
})

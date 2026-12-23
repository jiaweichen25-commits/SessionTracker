/**
 * L'apertura di un'immagine scelta (src/platform/images.ts): il controllo del formato e della grandezza, l'anteprima quadrata,
 * e l'indirizzo da dare a <img>. Image, il canvas e gli indirizzi temporanei sono finti: happy-dom non decodifica immagini,
 * quindi qui si controlla come l'app li usa; che l'anteprima sia giusta si vede nel browser e sul telefono.
 */
import { documentSource, pickFiles } from '../../src/platform/documentFiles'
import { ImageRefusedError, imageSource, openImage, pickImages } from '../../src/platform/images'

vi.mock('../../src/platform/documentFiles', () => ({
  pickFiles: vi.fn(async () => []),
  documentSource: vi.fn(),
}))

/** Com'è fatta la prossima immagine: le misure, o `rotta` se non si lascia leggere. */
const env = { width: 400, height: 100, rotta: false, aperte: 0 }
class FakeImage extends EventTarget {
  naturalWidth = 0
  naturalHeight = 0
  constructor() {
    super()
    env.aperte++
  }
  set src(_: string) {
    queueMicrotask(() => {
      if (!env.rotta) {
        this.naturalWidth = env.width
        this.naturalHeight = env.height
      }
      this.dispatchEvent(new Event(env.rotta ? 'error' : 'load'))
    })
  }
}

/** Quello che succede sul canvas, in ordine. */
let disegni: unknown[][] = []
const context = {
  fillStyle: '',
  imageSmoothingQuality: 'low',
  fillRect(...a: unknown[]) {
    disegni.push(['fillRect', this.fillStyle, ...a])
  },
  drawImage(_: unknown, ...a: unknown[]) {
    disegni.push(['drawImage', this.imageSmoothingQuality, ...a])
  },
}
const toDataURL = vi.fn(function (this: HTMLCanvasElement, ..._: unknown[]) {
  return `data:image/webp;${this.width}x${this.height}`
})

beforeEach(() => {
  Object.assign(env, { width: 400, height: 100, rotta: false, aperte: 0 })
  disegni = []
  vi.stubGlobal('Image', FakeImage)
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:prova')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
  HTMLCanvasElement.prototype.toDataURL = toDataURL as never
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

const PNG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13)
const HEIC = Uint8Array.from('????ftypheic', c => c.charCodeAt(0))
const file = (bytes: Uint8Array<ArrayBuffer>, name = 'foto.png') => new File([bytes, new Uint8Array(500)], name)

test('pickImages chiede solo i quattro formati, anche più d\'uno', async () => {
  const scelti = [file(PNG)]
  vi.mocked(pickFiles).mockResolvedValueOnce(scelti)
  expect(await pickImages()).toBe(scelti)
  expect(pickFiles).toHaveBeenCalledWith('image/jpeg,image/png,image/webp,image/gif', true)
})

test('il formato viene dai byte, non dal nome', async () => {
  expect((await openImage(file(PNG, 'foto.jpg'))).format).toBe('png')
})

test('un HEIC è rifiutato con il suo messaggio, senza nemmeno aprirlo', async () => {
  const errore = await openImage(file(HEIC, 'foto.jpg')).catch(e => e)
  expect(errore).toBeInstanceOf(ImageRefusedError)
  expect(errore.message).toBe('Formato non supportato: servono JPG, PNG, WebP o GIF.')
  expect(env.aperte).toBe(0)
})

test('oltre 100 megapixel è rifiutata prima di disegnarla', async () => {
  Object.assign(env, { width: 20_000, height: 6_000 })
  const errore = await openImage(file(PNG)).catch(e => e)
  expect(errore).toBeInstanceOf(ImageRefusedError)
  expect(errore.message).toBe('Immagine troppo grande.')
  // disegnarla è ciò che la decodifica, e che può finire la memoria
  expect(disegni).toEqual([])
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prova')
})

test('l\'anteprima è il quadrato al centro, 160 px, in WebP, su fondo bianco', async () => {
  const { thumb } = await openImage(file(PNG))
  expect(thumb).toBe('data:image/webp;160x160')
  expect(disegni).toEqual([
    ['fillRect', '#fff', 0, 0, 160, 160],
    ['drawImage', 'high', 150, 0, 100, 100, 0, 0, 160, 160],
  ])
  expect(toDataURL).toHaveBeenCalledWith('image/webp', 0.8)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prova')
})

test('se l\'anteprima non riesce, l\'immagine entra lo stesso', async () => {
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
  expect(await openImage(file(PNG))).toEqual({ format: 'png', thumb: null })
})

test('un\'immagine rovinata è un errore, non un rifiuto', async () => {
  env.rotta = true
  const errore = await openImage(file(PNG)).catch(e => e)
  expect(errore).toBeInstanceOf(Error)
  expect(errore).not.toBeInstanceOf(ImageRefusedError)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prova')
})

test('un\'immagine senza misure vale come rovinata', async () => {
  Object.assign(env, { width: 0, height: 0 })
  await expect(openImage(file(PNG))).rejects.toThrow()
})

test('su Android la sorgente è l\'indirizzo del file: nessun byte passa dall\'app', async () => {
  const data = vi.fn(async () => PNG)
  vi.mocked(documentSource).mockResolvedValueOnce({ url: 'https://localhost/_capacitor_file_/i1.png', data })
  const source = await imageSource('i1.png')
  expect(source.url).toBe('https://localhost/_capacitor_file_/i1.png')
  source.release()
  expect(data).not.toHaveBeenCalled()
  expect(URL.revokeObjectURL).not.toHaveBeenCalled()
})

test('nel browser la sorgente è un indirizzo temporaneo, che poi si libera', async () => {
  vi.mocked(documentSource).mockResolvedValueOnce({ data: async () => PNG })
  const source = await imageSource('i1.png')
  expect(source.url).toBe('blob:prova')
  expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  source.release()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prova')
})

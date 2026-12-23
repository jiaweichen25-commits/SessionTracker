/**
 * I conti sulle immagini (src/core/imageFile.ts): il formato riconosciuto dai primi byte, il ritaglio quadrato
 * dell'anteprima, il tetto dei megapixel, il nome di partenza e la frase che chiude un import di più immagini.
 */
import { HEAD_BYTES, imageFormat, imageName, importSummary, squareCrop, tooManyPixels } from '../../src/core/imageFile'

/** I byte di un testo; `?` sta per un byte qualunque (qui 7). */
const bytes = (text: string) => Uint8Array.from(text, c => (c === '?' ? 7 : c.charCodeAt(0)))

test.each([
  ['jpg', Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 16)],
  ['png', Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13)],
  ['gif', bytes('GIF87a??????')],
  ['gif', bytes('GIF89a??????')],
  ['webp', bytes('RIFF????WEBP')],
] as const)('riconosce un %s dai primi byte', (format, head) => {
  expect(head.length).toBeLessThanOrEqual(HEAD_BYTES)
  expect(imageFormat(head)).toBe(format)
})

test.each([
  ['un HEIC', bytes('????ftypheic')],
  ['un PDF', bytes('%PDF-1.4????')],
  ['un audio WAV, che comincia come un WebP', bytes('RIFF????WAVE')],
  ['un file vuoto', new Uint8Array()],
  ['due byte soli', Uint8Array.of(0xff, 0xd8)],
])('non prende %s', (_, head) => {
  expect(imageFormat(head)).toBeNull()
})

test('il ritaglio è il quadrato più grande, al centro', () => {
  expect(squareCrop(400, 100)).toEqual({ x: 150, y: 0, side: 100 })
  expect(squareCrop(100, 401)).toEqual({ x: 0, y: 150.5, side: 100 })
  expect(squareCrop(80, 80)).toEqual({ x: 0, y: 0, side: 80 })
})

test('il tetto è di 100 megapixel, compresi', () => {
  expect(tooManyPixels(10_000, 10_000)).toBe(false)
  expect(tooManyPixels(10_001, 10_000)).toBe(true)
})

test.each([
  ['Screenshot_20261223-184212.png', 'Screenshot_20261223-184212'],
  ['Foto.JPEG', 'Foto'],
  // il selettore di Android può dare un numero, senza estensione
  ['1000034567', '1000034567'],
  // si toglie solo un'estensione di immagine
  ['Capitolo 1.2', 'Capitolo 1.2'],
  ['  Lavagna .webp', 'Lavagna'],
  ['.png', 'Immagine'],
  ['', 'Immagine'],
])('il nome di partenza di «%s» è «%s»', (file, name) => {
  expect(imageName(file)).toBe(name)
})

test('un nome lunghissimo si taglia a 80 caratteri', () => {
  expect(imageName(`${'x'.repeat(200)}.png`)).toHaveLength(80)
})

test.each([
  [8, [], '8 immagini importate.'],
  [7, ['IMG_0042.heic'], '7 immagini importate, 1 no: «IMG_0042.heic».'],
  [5, ['IMG_0042.heic', 'b', 'c'], '5 immagini importate, 3 no: «IMG_0042.heic» e altre 2.'],
  [1, ['a', 'b'], "1 immagine importata, 2 no: «a» e un'altra."],
  [0, ['a', 'b', 'c'], 'Nessuna immagine importata, 3 no: «a» e altre 2.'],
])('la frase finale con %i entrate e %j rifiutate', (imported, refused, frase) => {
  expect(importSummary(imported, refused)).toBe(frase)
})

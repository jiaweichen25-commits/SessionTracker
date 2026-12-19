/**
 * L'apertura di un PDF e il disegno di una pagina (src/platform/pdf.ts), con PDF.js finto.
 * Qui si controlla come l'app usa PDF.js: che si carichi solo quando serve, quante pagine riporta,
 * che rifiuti un PDF protetto da password o senza pagine, e che disegni alla scala chiesta.
 */
import { openPdf, PdfPasswordError } from '../../src/platform/pdf'

// Stato condiviso con il finto pdfjs-dist. vi.hoisted serve perché Vitest sposta i vi.mock in cima al file.
const env = vi.hoisted(() => ({ caricato: false, numPages: 32, password: false, rotto: false, chiuso: 0, disegni: [] as number[] }))

vi.mock('pdfjs-dist', () => {
  // Il finto si costruisce solo quando qualcuno importa davvero pdfjs-dist.
  env.caricato = true
  class PasswordException extends Error {
    override name = 'PasswordException'
  }
  return {
    GlobalWorkerOptions: { workerSrc: '' },
    PasswordException,
    getDocument: vi.fn(() => ({
      // destroy() sta sul "loading task", non sul documento: come nella vera API di PDF.js.
      destroy: async () => {
        env.chiuso++
      },
      promise: env.password
        ? Promise.reject(new PasswordException('No password given'))
        : env.rotto
          ? Promise.reject(new Error('Invalid PDF structure'))
          : Promise.resolve({
              numPages: env.numPages,
              getPage: async (_n: number) => ({
                getViewport: ({ scale }: { scale: number }) => ({ width: 100 * scale, height: 200 * scale, scale }),
                render: ({ viewport }: { viewport: { scale: number } }) => {
                  env.disegni.push(viewport.scale)
                  return { promise: Promise.resolve() }
                },
              }),
            }),
    })),
  }
})

afterEach(() => {
  env.numPages = 32
  env.password = false
  env.rotto = false
  env.chiuso = 0
  env.disegni = []
})

const bytes = () => new TextEncoder().encode('%PDF-1.4')

// Questo test va per primo: appena un altro apre un PDF, pdfjs-dist risulta caricato.
test('pdfjs-dist non si carica finché non si apre un PDF', () => {
  expect(env.caricato).toBe(false)
})

test('openPdf dice quante pagine ha', async () => {
  const pdf = await openPdf(bytes())
  expect(pdf.pageCount).toBe(32)
  expect(env.caricato).toBe(true)
})

test('un PDF protetto da password lancia PdfPasswordError', async () => {
  env.password = true
  await expect(openPdf(bytes())).rejects.toBeInstanceOf(PdfPasswordError)
})

test('un PDF senza pagine viene rifiutato', async () => {
  env.numPages = 0
  await expect(openPdf(bytes())).rejects.toThrow('PDF senza pagine')
  // e non resta un documento aperto dietro
  expect(env.chiuso).toBe(1)
})

test('un PDF illeggibile lascia passare il suo errore, che non è quello della password', async () => {
  env.rotto = true
  await expect(openPdf(bytes())).rejects.not.toBeInstanceOf(PdfPasswordError)
})

test('renderPage disegna alla scala chiesta e dà al canvas la misura della pagina', async () => {
  const pdf = await openPdf(bytes())
  const canvas = document.createElement('canvas')
  await pdf.renderPage(3, canvas, 2)
  expect(env.disegni).toEqual([2])
  expect([canvas.width, canvas.height]).toEqual([200, 400])
})

test('pageSize dà la misura della pagina a grandezza naturale', async () => {
  const pdf = await openPdf(bytes())
  // serve a dare alla pagina la sua forma prima di disegnarla, e a scegliere la scala del disegno
  expect(await pdf.pageSize(1)).toEqual({ width: 100, height: 200 })
})

test('close chiude il documento', async () => {
  const pdf = await openPdf(bytes())
  pdf.close()
  expect(env.chiuso).toBe(1)
})

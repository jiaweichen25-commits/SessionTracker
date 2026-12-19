/**
 * Apre un PDF e disegna le sue pagine su un canvas, con PDF.js (pdfjs-dist), tutto dentro l'APK: nessuna rete.
 * PDF.js pesa 1,7 MB, quindi si carica solo qui dentro, con un import dinamico, come fa core/export/pdf.ts con jsPDF.
 * Lo usano l'import di un PDF (per contare le pagine) e il lettore.
 */
// Solo l'indirizzo del worker, non il suo codice: Vite lo copia nella build e lo serve dall'APK.
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

/** Un PDF chiuso a chiave: l'import lo rifiuta con un messaggio suo, perché un file cifrato non è un file rotto. */
export class PdfPasswordError extends Error {
  override name = 'PdfPasswordError'
}

/** Un PDF aperto: quante pagine ha, come disegnarne una e come chiuderlo. */
export interface OpenPdf {
  pageCount: number
  /** La misura della pagina `n` (da 1) a grandezza naturale: serve a darle la sua forma prima di disegnarla e a scegliere la scala. */
  pageSize(n: number): Promise<{ width: number; height: number }>
  /** Disegna la pagina `n` (da 1) sul canvas, alla scala data; il canvas prende la misura della pagina. */
  renderPage(n: number, canvas: HTMLCanvasElement, scale: number): Promise<void>
  close(): void
}

/**
 * Apre un PDF dai suoi byte. Lancia PdfPasswordError se è protetto da password, un Error('PDF senza pagine')
 * se non ha nemmeno una pagina, e lascia passare gli altri errori di PDF.js per un file illeggibile.
 */
export async function openPdf(bytes: Uint8Array): Promise<OpenPdf> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
  // Il "loading task" è anche ciò che si chiude: destroy() sta lì, non sul documento.
  const task = pdfjs.getDocument({ data: bytes })
  let doc
  try {
    doc = await task.promise
  } catch (err) {
    void task.destroy()
    if (err instanceof Error && err.name === 'PasswordException') throw new PdfPasswordError('PDF protetto da password')
    throw err
  }
  if (doc.numPages < 1) {
    await task.destroy()
    throw new Error('PDF senza pagine')
  }
  return {
    pageCount: doc.numPages,
    async pageSize(n) {
      const { width, height } = (await doc.getPage(n)).getViewport({ scale: 1 })
      return { width, height }
    },
    async renderPage(n, canvas, scale) {
      const page = await doc.getPage(n)
      const viewport = page.getViewport({ scale })
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      await page.render({ canvas, viewport }).promise
    },
    close() {
      void task.destroy()
    },
  }
}

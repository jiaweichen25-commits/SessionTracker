/**
 * Apre un PDF e disegna le sue pagine su un canvas, con PDF.js (pdfjs-dist), tutto dentro l'APK: nessuna rete.
 * PDF.js pesa 1,7 MB, quindi si carica solo qui dentro, con un import dinamico, come fa core/export/pdf.ts con jsPDF.
 * Lo usano l'import di un PDF (per contare le pagine) e il lettore.
 */
// Solo l'indirizzo del worker, non il suo codice: Vite lo copia nella build e lo serve dall'APK.
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

/**
 * Le cartelle che PDF.js carica a parte, copiate nell'app dal plugin `pdfjs-assets` di vite.config.ts.
 * `wasm/` tiene i decodificatori delle immagini delle scansioni (CCITT e JBIG2, cioè quasi ogni dispensa
 * fotocopiata, e JPEG2000); `iccs/` il profilo colore di scorta. Senza questi indirizzi PDF.js cerca
 * «nulljbig2.wasm», non lo trova, e quelle pagine restano vuote.
 * PDF.js pretende la barra finale, e vuole indirizzi interi: si costruiscono sulla pagina dell'app,
 * quindi restano sempre dentro l'APK (`https://localhost/...`), mai su internet.
 */
const assetUrl = (dir: string) => new URL(`pdfjs/${dir}/`, document.baseURI).href

/** Un PDF chiuso a chiave: l'import lo rifiuta con un messaggio suo, perché un file cifrato non è un file rotto. */
export class PdfPasswordError extends Error {
  override name = 'PdfPasswordError'
}

/**
 * Da dove leggere un PDF: un indirizzo che la WebView legge dal disco (su Android), oppure i byte.
 * `data()` è anche il ripiego quando l'indirizzo c'è ma non si legge; non viene chiamata finché non serve.
 */
export interface PdfSource {
  url?: string
  data: () => Promise<Uint8Array>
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

/** Vero per l'errore che PDF.js lancia su un PDF cifrato. */
const isPasswordError = (err: unknown) => err instanceof Error && err.name === 'PasswordException'

/**
 * Apre un PDF. Prova prima l'indirizzo, se c'è, così la WebView legge il file dal disco invece di portarselo
 * tutto in memoria; se quell'indirizzo non si legge, ripiega sui byte. Lancia PdfPasswordError se il PDF è
 * protetto da password, un Error('PDF senza pagine') se non ha nemmeno una pagina, e lascia passare gli altri
 * errori di PDF.js per un file illeggibile.
 */
export async function openPdf(source: PdfSource): Promise<OpenPdf> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
  const options = { wasmUrl: assetUrl('wasm'), iccUrl: assetUrl('iccs') }
  // Il "loading task" è anche ciò che si chiude: destroy() sta lì, non sul documento.
  let task = source.url ? pdfjs.getDocument({ url: source.url, ...options }) : null
  let doc
  if (task) {
    try {
      doc = await task.promise
    } catch (err) {
      void task.destroy()
      if (isPasswordError(err)) throw new PdfPasswordError('PDF protetto da password')
      // L'indirizzo non si legge (permessi, WebView che non lo serve): si riprova con i byte.
      console.error(err)
      task = null
    }
  }
  if (!doc) {
    task = pdfjs.getDocument({ data: await source.data(), ...options })
    try {
      doc = await task.promise
    } catch (err) {
      void task.destroy()
      if (isPasswordError(err)) throw new PdfPasswordError('PDF protetto da password')
      throw err
    }
  }
  const loading = task as NonNullable<typeof task>
  if (doc.numPages < 1) {
    await loading.destroy()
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
      void loading.destroy()
    },
  }
}

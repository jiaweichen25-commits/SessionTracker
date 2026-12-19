/**
 * La configurazione di Vite (server di sviluppo e build) e di Vitest (test), più il plugin che copia
 * nell'app i file che PDF.js carica a parte (i decodificatori delle scansioni).
 * La usano `npm run dev`, `npm run build` e `npm test`.
 */
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
// defineConfig di Vitest: è quello di Vite, più la parte `test`.
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// La versione dell'app, letta da package.json.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

/**
 * I file che PDF.js carica a parte, non dal bundle: i decodificatori WebAssembly delle immagini delle scansioni
 * (CCITT e JBIG2, cioè quasi ogni dispensa fotocopiata, e JPEG2000) e il profilo colore di scorta.
 * Vanno serviti dall'app, mai dalla rete (src/platform/pdf.ts li cerca in /pdfjs/).
 * Esclusi di proposito: `quickjs-eval.wasm` (esegue il JavaScript dentro un PDF: non serve e non lo vogliamo),
 * `cmaps/` (1,5 MB, servono solo ai PDF cinesi, giapponesi e coreani) e `standard_fonts/` (820 KB,
 * scelta lasciata al builder dalla spec §11: si valuta solo se un PDF di prova si vede male).
 */
const PDFJS_ASSETS = [
  'wasm/jbig2.wasm',
  'wasm/jbig2_nowasm_fallback.js',
  'wasm/openjpeg.wasm',
  'wasm/openjpeg_nowasm_fallback.js',
  'wasm/qcms_bg.wasm',
  'iccs/CGATS001Compat-v2-micro.icc',
]

/** Il tipo con cui servire ogni file: il WebAssembly ha il suo, altrimenti il WebView lo rifiuta. */
const mimeOf = (file: string) =>
  file.endsWith('.wasm') ? 'application/wasm' : file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'

/** Copia i file di PDF.js in `dist/pdfjs/` per la build, e li serve da `node_modules` durante `npm run dev`. */
function pdfjsAssets(): Plugin {
  const from = (file: string) => new URL(`./node_modules/pdfjs-dist/${file}`, import.meta.url)
  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = /^\/pdfjs\/([^?]+)/.exec(req.url ?? '')?.[1]
        if (!file || !PDFJS_ASSETS.includes(file)) return next()
        res.setHeader('Content-Type', mimeOf(file))
        res.end(readFileSync(from(file)))
      })
    },
    generateBundle() {
      for (const file of PDFJS_ASSETS) {
        this.emitFile({ type: 'asset', fileName: `pdfjs/${file}`, source: readFileSync(from(file)) })
      }
    },
  }
}

export default defineConfig({
  plugins: [vue(), pdfjsAssets()],
  // Vite scrive nel codice la versione al posto di __APP_VERSION__ (la mostrano le Impostazioni); JSON.stringify aggiunge le virgolette.
  define: { __APP_VERSION__: JSON.stringify(version) },
  // Test: happy-dom fa da browser finto; tests/setup.ts aggiunge un IndexedDB finto e il fuso orario di Roma;
  // con globals, test, expect e vi si usano senza import.
  test: {
    // Solo i test di questo progetto: non quelli delle copie di lavoro in .claude/worktrees/.
    include: ['tests/**/*.test.ts'],
    environment: 'happy-dom',
    setupFiles: ['tests/setup.ts'],
    globals: true,
    // @material/material-color-utilities 0.4 importa i propri file senza ".js": Node li rifiuta, Vite no.
    // Così nei test passa da Vite, come già succede nella build.
    server: { deps: { inline: ['@material/material-color-utilities'] } },
  },
})

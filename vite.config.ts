/**
 * La configurazione di Vite (server di sviluppo e build) e di Vitest (test).
 * La usano `npm run dev`, `npm run build` e `npm test`.
 */
import { readFileSync } from 'node:fs'
// defineConfig di Vitest: è quello di Vite, più la parte `test`.
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// La versione dell'app, letta da package.json.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  plugins: [vue()],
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

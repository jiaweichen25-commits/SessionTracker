# SessionTracker

App personale per Android per segnare le task della giornata. Le task non finite passano da sole al giorno dopo, quelle a lungo termine stanno in **Più avanti**. Funziona tutta offline: i dati restano sul telefono e ne escono solo quando li esporti tu.

Ogni cartella ha un `README.md` che spiega a cosa serve, e ogni file si apre con un commento che dice cosa fa.

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm install` | Installa le librerie (cartella `node_modules/`). |
| `npm run dev` | Avvia l'app nel browser su `http://localhost:5173`, con i dati vuoti. |
| `npm test` | Esegue tutti i test automatici (Vitest). |
| `npx vue-tsc --noEmit` | Controlla i tipi TypeScript, anche nei file `.vue`. |
| `npm run build` | Controlla i tipi e crea la versione finale in `dist/`. |
| `npx cap sync android` | Copia `dist/` e i plugin nel progetto Android; poi `android/gradlew assembleDebug` crea l'APK (vedi `android/README.md`). |

## Come è fatta

L'app è divisa in quattro livelli. Ognuno usa solo quelli sotto di sé.

1. **`src/core/`**: la logica pura, in TypeScript senza Vue: date in italiano, riporto, gruppi di Più avanti, export.
2. **`src/db/`**: il database sul telefono (IndexedDB, tramite Dexie). Ogni modifica passa dal "repository" `repo.ts`, che per le azioni annullabili restituisce anche la funzione "Annulla".
3. **`src/platform/`**: ciò che cambia tra telefono e browser: tasto Indietro, salvataggio e condivisione dei file, archiviazione persistente.
4. **`src/ui/`**: l'interfaccia in Vue: schermate, componenti e piccoli "store" condivisi (livelli aperti, snackbar, pannelli, conferme).

All'avvio `src/main.ts` crea il repository e lo prepara (categorie predefinite, pulizia del Cestino, riporto). Poi monta `src/App.vue`, che mostra la giornata e apre sopra di essa le altre schermate, il menù e i pannelli.

## Cartelle

| Cartella | Cosa contiene |
|---|---|
| `src/` | Il codice dell'app. |
| `tests/` | I test automatici. |
| `docs/` | Spec, brief, piano di lavoro e passaggio di consegne. |
| `android/` | Il progetto Android generato da Capacitor, da cui nasce l'APK. |
| `mockup/` | Il mockup HTML approvato: riferimento per aspetto, testi e comportamento. |
| `.impeccable/` | I token di design in JSON e le note dello strumento di design. |
| `dist/`, `node_modules/` | Generate da `npm run build` e da `npm install`; non sono nel repository. |

## File nella radice

- `package.json`: nome, versione (mostrata in Impostazioni → Informazioni), script npm e librerie. È JSON puro, quindi non può contenere commenti: le librerie sono spiegate qui sotto.
- `package-lock.json`: le versioni esatte installate, scritte da npm. Non si modifica a mano.
- `vite.config.ts`: configurazione di Vite (build e dev server) e di Vitest (test).
- `capacitor.config.ts`: nome e identificativo dell'app Android, e la cartella del sito da impacchettare.
- `tsconfig.json`: regole di TypeScript.
- `index.html`: la pagina che carica l'app.
- `PRODUCT.md` e `DESIGN.md`: descrizione del prodotto e sistema di design (colori, caratteri, movimento).
- `.gitignore`: cosa git non deve salvare.

## Librerie

- **App:** `vue` (interfaccia); `dexie` (database IndexedDB); `@capacitor/core`, `@capacitor/android`, `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share` e `@capacitor/text-zoom` (l'app Android e le sue funzioni: tasto Indietro, file, menù Condividi, dimensione del testo); `vue-draggable-plus` (riordino tenendo premuto); `jspdf` e `jspdf-autotable` (export in PDF); `@fontsource/roboto` e `material-symbols` (carattere e icone, inclusi nell'app: nessun download da internet).
- **Sviluppo:** `vite` e `@vitejs/plugin-vue` (build); `typescript` e `vue-tsc` (tipi); `vitest`, `@vue/test-utils`, `happy-dom` e `fake-indexeddb` (test senza browser né telefono); `@capacitor/cli` (comandi `npx cap`); `@types/node`.

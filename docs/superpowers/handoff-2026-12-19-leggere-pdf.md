# Passaggio di consegne — 1.1, «Leggere» (i PDF)

Data: 2026-12-19. Segue `handoff-2026-12-19-avvisi.md` (1.1 prima parte) e `handoff-2026-12-19-pianificazione.md`.
Per le regole dell'utente e l'ambiente Android vale ancora `handoff-2026-12-11.md`.

## Stato

- **Spec:** `docs/superpowers/specs/2026-12-19-leggere-pdf-design.md`, approvata dall'utente dopo aver provato il mockup.
- **Piano:** `docs/superpowers/plans/2026-12-19-leggere-pdf.md`, 14 task, tutti fatti.
- **Esecuzione:** inline (`superpowers:executing-plans`), test prima del codice, un commit per task. Alla fine, la revisione di tutto il branch da un revisore con il contesto pulito.
- **Branch:** `claude/leggere-pdf-630305`, partito da `main` a `2cbff29`. **Nessun push, nessun merge:** li chiede l'utente.
- **Verifiche:**
  - `npm test`: 370 test, 55 file, verdi;
  - `npx vue-tsc --noEmit` pulito;
  - `npm run build` ok;
  - APK di debug compilato e misurato (sotto).
- **Restano da fare:** le prove sul telefono, con l'utente. L'elenco è in `TODO-v1.1.md`, sezione «Leggere (1.1 seconda parte)».

## Cosa c'è di nuovo

- **Voce «Leggere» nel menù,** tra Archivio ed Esporta, in un gruppo suo con **due divisori**, uno sopra e uno sotto (lì entreranno Immagini, Audio e Video). Icona `menu_book`.
- **Elenco dei PDF** (`ReadScreen.vue`), sulla falsariga delle Note: chip di filtro («Tutti» e le categorie dei media), righe con nome, segno e nome della categoria, numero di pagine e data di import, FAB «Importa un PDF», stati vuoti.
  - Una riga il cui file non c'è più dice **«File mancante»** in rosso, non si apre e si può solo eliminare. I file presenti si leggono **una volta sola** all'apertura della schermata, non a ogni ridisegno.
  - **Pressione lunga** su una riga → pannello con nome, categoria ed «Elimina».
- **Import** di un PDF dal telefono: selettore file limitato ai PDF, copia **a pezzi di 256 KB** nella cartella privata (`Directory.Data/documents/`) con «Importazione in corso…» e l'avanzamento, lettura del numero di pagine e solo allora la scheda nel database. Errori: «Questo PDF è protetto da password.» e «Importazione non riuscita.».
- **Lettore** (`PdfReaderScreen.vue`), due modalità:
  - **a scorrimento:** le pagine una sotto l'altra, zoom con due dita, riapre alla pagina in cui eri e salva quella raggiunta;
  - **a schermo intero:** barre di sistema nascoste, una pagina alla volta vista intera, gesto per girare pagina, numero di pagina e pulsantino per uscire che spariscono dopo 2,5 s e, spariti, non ricevono tocchi; doppio tocco per ingrandire e «Riduci» in basso a sinistra, che non sparisce mai.
- **Categorie dei media:** `CategoryKind` diventa `'task' | 'note' | 'media'`. Un elenco condiviso che useranno anche Immagini, Audio e Video. Si creano dal pannello di un PDF (`CategoryChips` con `kind="media"`), non dalla fila dei filtri.
- **Dati:** Dexie versione **4**, tabella `documents` (`id, createdAt, categoryId, kind`), che nasce vuota. Backup `SCHEMA_VERSION` **4**: legge anche 1, 2 e 3, che ricevono `documents: []`. Il backup porta **le schede, non i file**.
- **Cestino:** un PDF eliminato ci finisce con «Annulla»; **il file vero si cancella solo quando il Cestino lo svuota** (30 giorni, o «Elimina per sempre»).

## Come è fatto

| Dove | Cosa |
|---|---|
| `src/core/model.ts` | `Document`, `DocumentKind`, `'media'` in `CategoryKind`. |
| `src/core/upgrade.ts` | `upgradeDocument`, per i backup vecchi. |
| `src/core/pageTurn.ts` | Il conto del gesto: `EDGE_PX` 24, `TURN_FRACTION` 1/3, `inEdgeBand`, `pageAfterDrag`. Funzioni pure. |
| `src/core/export/backup.ts` | Schema 4, `documents` in `BackupData`, `TABLES_SINCE`. |
| `src/db/schema.ts` | `this.version(4).stores({ documents: … })`, senza `upgrade()`. |
| `src/db/repo.ts` | `documents`, `getDocument`, `addDocument`, `updateDocument`, `deleteDocument`; `TrashItem.kind` con `'document'`; `deleteForever` → `string[]`, `purgeTrash` → `{ count, fileNames }`, `importData` → `string[]`. |
| `src/platform/documentFiles.ts` | `pickPdf`, `copyToPrivate` (a pezzi), `readDocument`, `listDocumentFiles`, `deleteDocuments`, `DOCUMENTS_DIR`. |
| `src/platform/pdf.ts` | `openPdf`, `PdfPasswordError`, `OpenPdf` (`pageCount`, `pageSize`, `renderPage`, `close`). `pdfjs-dist` con import dinamico; worker dall'APK (`?url`). |
| `src/platform/fullscreen.ts` | `enterFullscreen` / `exitFullscreen` su `SystemBars.hide()` / `show()`. |
| `src/ui/usePageTurn.ts` | Il gesto: `setPointerCapture`, `dx`, `side`, un secondo dito annulla. |
| `src/ui/useLongPress.ts` | La pressione lunga sulle righe, che **non** si annulla su `pointercancel`. |
| `src/ui/reader.ts` | Quale PDF sta leggendo il lettore (`open(id)` + livello `reader`). |
| `src/ui/screens/ReadScreen.vue`, `PdfReaderScreen.vue`, `components/DocumentSheet.vue` | L'interfaccia. |
| `src/ui/layers.ts` | Livelli `read` (destinazione del menù) e `reader` (solo schermata). |
| `src/ui/bootstrap.ts`, `screens/TrashScreen.vue`, `screens/SettingsScreen.vue` | Passano a `deleteDocuments` i `fileName` che il repository restituisce. |

**La regola dei livelli resta intatta:** `src/db/` non chiama mai `src/platform/`. Il repository **restituisce i nomi dei file** da cancellare e ci pensa chi lo chiama. Sono tre punti: la pulizia all'avvio (`bootstrap.ts`), «Elimina per sempre» (`TrashScreen.vue`) e l'import di un backup (`SettingsScreen.vue`).

**Nessun plugin Java nuovo:** `SystemBars` era già in `@capacitor/core`.

## Crescita dell'APK (misurata)

Compilando anche `main` a `2cbff29` in una copia di lavoro usa e getta, con lo stesso JDK e lo stesso SDK:

| | Byte | Circa |
|---|---|---|
| prima di Leggere | 10.978.168 | 10,5 MiB |
| con Leggere | 11.590.532 | 11,1 MiB |
| **differenza** | **+612.364** | **+0,58 MiB** |

La spec prevedeva +1,7 MB, che è la misura **da scompattati**: dentro l'APK il worker di PDF.js (1,27 MB) scende a 446 KB e la libreria (430 KB) a 157 KB. Verificato con un elenco dello zip che `assets/public/assets/pdf.worker.min-<hash>.mjs` è dentro l'APK: **nessun download dalla rete**. I caratteri di scorta di PDF.js (+570 KB) **non** sono inclusi: si valuta solo se un PDF di prova si vede male (spec §11).

## Decisioni prese durante l'esecuzione

Per ognuna: la decisione, il motivo e quanto costa se è sbagliata. L'elenco completo, nell'ordine in cui sono state prese, è in `.superpowers/sdd/2026-12-19-leggere-pdf/progress.md` (cartella di lavoro, fuori da git).

**Dati e backup**
- **`documents` si pretende solo dai backup che dichiarano lo schema 4 o più** (`TABLES_SINCE`), non da tutti. Il piano diceva di metterla in `TABLES`, ma quel controllo avrebbe rifiutato come «danneggiato» ogni backup 1, 2 e 3. Costo: un backup 4 manomesso a cui si toglie `documents` verrebbe accettato con la lista vuota — c'è un test che lo esclude.
- **`NewDocument` ha un `id` opzionale,** così la scheda e il suo file portano lo stesso id (`<id>.pdf`), come dice la tabella della spec §8. Costo: nessuno.
- **`updateDocument` taglia il nome a 80 caratteri** come `addDocument`: «Rinomina» passa dallo stesso campo. Costo: un nome più lungo viene accorciato anche se scritto a mano.
- **`getDocument(id)` aggiunto al repository** (non previsto dal piano): il lettore deve leggere una scheda sola. Costo: nessuno.

**File**
- **Il file copiato si cancella appena la copia è *cominciata*, non solo quando è finita.** Se `copyToPrivate` fallisce a metà, sul telefono resta comunque un pezzo di file: è il Review Focus 3. Costo: una cancellazione su un file che non c'è, che `documentFiles.ts` ignora.
- **Il worker di PDF.js resta un `.mjs`:** `WebViewLocalServer.java` di Capacitor 9 tratta esplicitamente `.js` e `.mjs` come `application/javascript`, quindi il WebView lo carica come modulo. Verificato nel sorgente del plugin.
- **`destroy()` in PDF.js 6 sta sul «loading task», non sul documento:** `openPdf` tiene il task e chiude quello.

**Lettore**
- **`lastPage` fuori dall'intervallo riparte da 1,** non dall'ultima pagina. Il piano (Task 11, Step 3) diceva di limitarla con `Math.min(Math.max(1, …), pageCount)`, ma il Review Focus 2 dello stesso piano chiede la pagina 1: portare l'utente in fondo a un PDF che non ha mai letto è peggio. Costo: chi aveva davvero finito il PDF riparte dall'inizio.
- **Si disegnano solo le pagine vicine a quella in vista** (una schermata prima e una dopo) e i canvas lontani si liberano. Una dispensa di 32 pagine disegnata tutta sarebbe oltre 200 MB di canvas. Costo: scorrendo in fretta si vedono pagine bianche per un attimo.
- **Lo zoom con due dita cambia la larghezza delle pagine e le ridisegna,** invece di una `transform: scale`: così lo scorrimento verticale continua a funzionare e il testo resta nitido. Costo: ingrandire costa un ridisegno.
- **`pageSize(n)` aggiunto a `OpenPdf`:** serve a dare alla pagina la sua forma prima di disegnarla e a scegliere la scala.
- **`src/ui/reader.ts` è un file nuovo, non previsto dal piano:** il lettore è una schermata intera, non un pannello, quindi non poteva stare in `sheets.ts`, e `ReadScreen` non può montarlo da sé (è App.vue a decidere chi è inerte).
- **Uscendo dal lettore mentre si è a schermo intero, `onUnmounted` rimette comunque le barre di sistema.** Restare senza barre fuori dal lettore sarebbe l'anti-obiettivo §4.

**Interfaccia**
- **`usePageTurn` segue l'elemento** con un `watch(..., { flush: 'post' })`, non solo `onMounted`: lo schermo intero nasce a un tocco, molto dopo il montaggio, e prima il gesto non arrivava mai.
- **Il pulsantino per uscire controlla anche in JavaScript se i comandi sono spariti,** non solo con `pointer-events:none` del CSS: è la rete in più contro l'uscita per sbaglio (spec §7.5).
- **`useLongPress` restituisce anche `swallowClick()`,** che la riga chiama nel suo `@click`: la riga continua ad aprirsi con un clic (così funziona anche da tastiera, con Invio) e una pressione lunga non apre anche il lettore.
- **`DocumentSheet` resta inerte finché la scheda non è arrivata dal database:** senza, un tocco su una categoria nei primi millisecondi veniva sovrascritto dal caricamento.
- **Testi presi dal mockup che la spec non nomina:** «Il file non c'è più. Reimporta il PDF.» toccando una riga «File mancante», e «PDF importato.» a import riuscito. La snackbar dell'eliminazione dice invece **«PDF eliminato»**, come «Nota eliminata» nel resto dell'app (il mockup diceva «PDF nel Cestino.»).
- **Con una pagina sola la riga dice «1 pagina»,** non «1 pagine».

**Test**
- `tests/ui/read-screen.test.ts`, `read-import.test.ts`, `document-sheet.test.ts`, `reader.test.ts`, `reader-fullscreen.test.ts` e `trash-documents.test.ts` smontano l'app dopo ogni test e svuotano i livelli: i livelli sono **condivisi da tutta l'app**, quindi le app rimaste montate aprivano la schermata insieme a quella nuova (e con loro il vero PDF.js).
- `tests/db/helpers.ts` ha `docRow` e `putDocumentRow`; `tests/ui/helpers.ts` ha `longPress` con un tipo più largo.

## Limiti noti

- **Il backup non porta i file dei PDF:** su un altro telefono le righe compaiono con «File mancante» e vanno reimportate. Il trasporto dei file è la parte successiva della 1.1.
- **Riagganciare un file a una scheda esistente non si può:** un PDF con «File mancante» si elimina e si reimporta come nuovo.
- **Un PDF protetto da password si rifiuta all'import,** non si apre chiedendo la password.
- **Niente ricerca nel testo del PDF,** né annotazioni: PDF.js le renderebbe possibili, ma non sono state chieste.
- **Nel browser (`npm run dev`) tutto funziona,** perché Capacitor Filesystem ha il suo ripiego web; lo schermo intero però non nasconde niente, perché le barre di sistema non ci sono.
- Le parti successive della 1.1 (Immagini, Audio, Video, backup dei file pesanti) avranno spec e piani propri, e useranno le stesse categorie dei media.

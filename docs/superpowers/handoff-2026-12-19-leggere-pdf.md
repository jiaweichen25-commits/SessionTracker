# Passaggio di consegne — 1.1, «Leggere» (i PDF)

Data: 2026-12-19. Segue `handoff-2026-12-19-avvisi.md` (1.1 prima parte) e `handoff-2026-12-19-pianificazione.md`.
Per le regole dell'utente e l'ambiente Android vale ancora `handoff-2026-12-11.md`.

## Stato

- **Spec:** `docs/superpowers/specs/2026-12-19-leggere-pdf-design.md`, approvata dall'utente dopo aver provato il mockup.
- **Piano:** `docs/superpowers/plans/2026-12-19-leggere-pdf.md`, 14 task, tutti fatti.
- **Esecuzione:** inline (`superpowers:executing-plans`), test prima del codice, un commit per task. Alla fine, la revisione di tutto il branch da un revisore con il contesto pulito.
- **Branch:** `claude/leggere-pdf-630305`, partito da `main` a `2cbff29`. **Unito in `main` il 2026-12-23,** su richiesta dell'utente, e caricato su GitHub lo stesso giorno (`d3c3e8c`).
- **Verifiche:**
  - `npm test`: 441 test, 58 file, verdi;
  - `npx vue-tsc --noEmit` pulito;
  - `npm run build` ok;
  - APK di debug compilato e misurato (sotto).
- **Resta da fare:** una prova sul telefono, esportare e reimportare un backup, più i difetti minori e le cose da tenere d'occhio. L'elenco completo è in `TODO-v1.1.md`, sezione «Leggere (1.1 seconda parte)».

## Cosa c'è di nuovo

- **Voce «Leggere» nel menù,** tra Archivio ed Esporta, in un gruppo suo con **due divisori**, uno sopra e uno sotto (lì entreranno Immagini, Audio e Video). Icona `menu_book`.
- **Elenco dei PDF** (`ReadScreen.vue`), sulla falsariga delle Note: chip di filtro («Tutti» e le categorie dei media), righe con nome, segno e nome della categoria, numero di pagine e data di import, FAB «Importa un PDF», stati vuoti.
  - Una riga il cui file non c'è più dice **«File mancante»** in rosso, non si apre e si può solo eliminare. I file presenti si leggono **una volta sola** all'apertura della schermata, non a ogni ridisegno.
  - **Pressione lunga** su una riga → pannello con nome, categoria ed «Elimina».
- **Import** di un PDF dal telefono: selettore file limitato ai PDF, copia **a pezzi di 1 MB** nella cartella privata (`Directory.Data/documents/`) con «Importazione in corso…» e l'avanzamento, lettura del numero di pagine e solo allora la scheda nel database. Errori: «Questo PDF è protetto da password.» e «Importazione non riuscita.».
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
| `src/core/pdfRender.ts` | I conti del disegno: la scala (densità fermata a 2, tetto di 16 milioni di pixel per canvas) e la misura che fa stare la pagina intera. |
| `src/core/serial.ts` | La coda che fa girare un disegno alla volta: PDF.js rifiuta due `render()` insieme sullo stesso canvas. |
| `src/core/pageTurn.ts` | Il conto del gesto: `EDGE_PX` 24, `TURN_FRACTION` 1/5, `FLICK_MIN_PX` 30, `FLICK_SPEED` 0,2, `inEdgeBand`, `pageAfterDrag`. Funzioni pure. |
| `src/core/export/backup.ts` | Schema 4, `documents` in `BackupData`, `TABLES_SINCE`. |
| `src/db/schema.ts` | `this.version(4).stores({ documents: … })`, senza `upgrade()`. |
| `vite.config.ts` | Il plugin `pdfjs-assets`: copia in `dist/pdfjs/` i file che PDF.js carica a parte, e li serve da `node_modules` durante `npm run dev`. |
| `src/db/repo.ts` | `documents`, `getDocument`, `documentFileNames`, `addDocument`, `updateDocument`, `deleteDocument`; `TrashItem.kind` con `'document'`; `deleteForever` → `string[]`, `purgeTrash` → `{ count, fileNames }`, `importData` → `string[]`. |
| `src/platform/documentFiles.ts` | `pickPdf`, `copyToPrivate` (a pezzi), `documentSource` (indirizzo su Android, byte nel browser), `readDocument`, `listDocumentFiles`, `deleteDocuments`, `DOCUMENTS_DIR`. |
| `src/platform/pdf.ts` | `openPdf`, `PdfPasswordError`, `PdfSource`, `OpenPdf` (`pageCount`, `pageSize`, `renderPage`, `close`). `pdfjs-dist` con import dinamico; worker e moduli WebAssembly dall'APK. |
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
| con Leggere | 12.092.082 | 11,5 MiB |
| **differenza** | **+1.113.914** | **+1,06 MiB** |

La spec prevedeva +1,7 MB, che è la misura **da scompattati**: dentro l'APK il worker di PDF.js (1,27 MB) scende a 446 KB, la libreria (430 KB) a 157 KB e i decodificatori WebAssembly delle scansioni (892 KB) a 283 KB. Verificato con un elenco dello zip che il worker e la cartella `assets/public/pdfjs/` sono dentro l'APK: **nessun download dalla rete**.

**Non** inclusi, di proposito: i caratteri di scorta (820 KB, scelta che la spec §11 lascia al builder), le tabelle dei caratteri cinesi, giapponesi e coreani (1,5 MB) e `quickjs-eval.wasm`, che eseguirebbe il JavaScript dentro un PDF. Si aggiungono con una riga in `PDFJS_ASSETS` (`vite.config.ts`).

## Decisioni prese durante l'esecuzione

Per ognuna: la decisione, il motivo e quanto costa se è sbagliata. Sono tutte qui; nei messaggi dei commit c'è l'ordine in cui sono state prese.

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

## Revisione finale

Un revisore con il contesto pulito (un subagent che non aveva visto il lavoro) ha letto spec, piano, mockup, il ledger delle decisioni e tutto il branch. Esito: **2 critici, 6 importanti, 5 minori**. I critici e gli importanti sono stati corretti, ognuno con un test che prima falliva.

**Corretti**

1. **C1 — un PDF appena importato compariva subito come «File mancante» e non si apriva.** L'elenco dei file presenti si legge una volta sola all'apertura della schermata (per non interrogare il filesystem a ogni ridisegno), ma l'import non ci aggiungeva il file appena creato. Era il percorso principale della funzione, e il messaggio invitava a reimportare un file che c'era. Ora l'import tiene aggiornato quell'elenco, e lo ripulisce se la copia fallisce.
2. **C2 — i PDF scannerizzati in bianco e nero non si disegnavano.** In `pdfjs-dist` 6 i decodificatori CCITT, JBIG2 e JPEG2000 stanno in moduli WebAssembly caricati a parte, e senza `wasmUrl` PDF.js cercava letteralmente «nulljbig2.wasm». Dato che CCITT G4 è la codifica di quasi ogni fotocopia, il caso d'uso centrale della spec sarebbe uscito a pagine vuote. Il plugin `pdfjs-assets` copia ora quei file nell'APK e `openPdf` passa gli indirizzi. **Da confermare sul telefono** con una dispensa scannerizzata vera: la diagnosi viene dalla lettura del sorgente di PDF.js, non da una prova (è nella lista di `TODO-v1.1.md`).
3. **I1 — la rilettura del file annullava il senso della copia a pezzi.** `readDocument` rimetteva in memoria tutto il file (base64 più stringa binaria più byte: circa sei volte la sua dimensione), proprio ciò che la spec §7.3 vuole evitare promettendo «nessun limite di dimensione». Ora su Android `documentSource` dà a PDF.js un indirizzo `convertFileSrc` e il file lo legge la WebView dal disco; i byte restano come ripiego se quell'indirizzo non si legge, e nel browser sono l'unica strada.
4. **I2 — due disegni insieme sullo stesso canvas.** Pizzicando, o girando pagina in fretta, partivano decine di `renderPage` insieme; PDF.js li rifiuta («Cannot use the same canvas during multiple render operations») e le pagine restavano a metà. Ora i disegni passano da una coda (`src/core/serial.ts`) e il ridisegno dopo una pizzicata aspetta 180 ms che le dita si fermino.
5. **I3 — lo zoom moltiplicava per nove la memoria dei canvas.** Al massimo ingrandimento una pagina sarebbe arrivata a 90 milioni di pixel, oltre 350 MB, per ognuna delle cinque tenute in memoria. Ora `renderScale` ferma la densità a 2 e mette un tetto di 16 milioni di pixel per canvas.
6. **I4 — un import ucciso da Android lasciava un file orfano per sempre.** Il ramo d'errore in sessione era coperto, ma l'app mandata in secondo piano a metà copia no. All'apertura di «Leggere» si cancellano ora i file che nessuna scheda nomina più, Cestino compreso (`repo.documentFileNames`).
7. **I5 — la forma della pagina 1 veniva imposta a tutte.** Una tavola orizzontale in mezzo a una dispensa usciva schiacciata, e a schermo intero non era «la pagina intera» che la spec §7.5 promette. Ora ogni pagina tiene la sua forma, letta man mano.
8. **I6 — `offsetTop` comprendeva la barra in alto.** `.screen` è l'elemento posizionato più vicino, quindi aprendo un PDF alla pagina 1 lo scorrimento partiva un centinaio di pixel più in basso e la pagina in vista era sfasata sui confini. Ora si misura rispetto al lettore.
9. **Un trascinamento valeva anche come tocco** (il revisore lo dava minore; alzato a importante). Due pagine girate entro 350 ms facevano scattare il doppio tocco e ingrandivano la pagina — e girare venti volte di fila è proprio ciò che la spec §10 chiede di provare. Il mockup lo gestiva già; ora anche l'app.

**Rimandati** (minori, da valutare con l'utente)

- **M1:** il «+» resta bloccato se il selettore file si chiude senza mandare né `change` né `cancel`. Si sblocca riaprendo la schermata.
- **M2:** gli indici `categoryId` e `kind` della tabella `documents` sono dichiarati ma non usati: `repo.documents()` legge tutto e filtra in JavaScript. A questa scala non cambia niente.
- **M3:** `inEdgeBand` usa `<=` e `>=`, quindi la fascia dei bordi è di fatto 25px per lato invece di 24.

**Messi da parte dal revisore, e la decisione presa**

- **«Svuota Cestino»**, che il piano (Task 13) nomina: nell'app non è mai esistito. È un errore del piano, non una lacuna: la pulizia dei 30 giorni e «Elimina per sempre» sono collegate correttamente.
- **Caratteri di scorta, `cmaps` e numero di pagine tenute disegnate:** scelte che la spec §11 lascia al builder, decise sopra.
- **Accessibilità dello strato a schermo intero** (niente trappola del fuoco, canvas senza descrizione): fuori da spec e piano. Resta un'idea per dopo.

## Modifiche all'aspetto chieste dall'utente (2026-12-20)

Decise guardando l'app vera nel browser, prima delle prove sul telefono. Riguardano anche parti già fatte della v1 e della 1.1 prima parte.

1. **I comandi dello schermo intero stanno sopra la pagina,** non sul nero attorno: una cornice invisibile grande quanto il foglio che si vede li porta con sé, e con la pagina ingrandita si ferma ai bordi dello schermo. Il motivo dell'utente: tenere una fascia nera solo per loro è spazio sprecato. Poggiando sul bianco, numero di pagina, pulsantino e «Riduci» hanno sfondo nero al 70% e contenuto bianco (al 55% il bianco sotto li schiariva e il numero si leggeva male).
2. **L'icona di «Più avanti»** — *superata il 2026-12-23: ora è l'orologio con la freccia (`update`), scelto dall'utente da un confronto di dieci candidate; vale `DESIGN.md`.* Allora era il cerchio con la freccia dentro (`arrow_circle_right`), da un'immagine di riferimento data dall'utente: un glifo di Material Symbols, lo stesso font della spunta di Giornata (`task_alt`), così cerchio, tratto e grandezza sono identici e le due voci si distinguono solo per quello che c'è dentro. Un primo tentativo disegnato a mano, con la punta che usciva da un cerchio interrotto, è stato scartato dall'utente; con la freccia dentro il cerchio il glifo basta, e il banco di prova `mockup/icona-piu-avanti.html` che serviva a regolare quel disegno è stato tolto.
3. **«Riservata» sta nella riga delle categorie,** prima di quella normale: `[scudo] Riservata · ■ Password · dom 20 dic`. Il testo di una nota riservata non compare affatto. Il motivo dell'utente: Riservata *è* una categoria, quindi va dove stanno le categorie.

Aggiornati di conseguenza `DESIGN.md`, `.impeccable/design.json`, i due mockup (`mockup/index.html` e `mockup/leggere.html`) e, con una nota datata, la spec della 1.1 prima parte.

## Prove sul telefono (2026-12-20)

Pixel 8a, Android 17, APK di debug installato con `adb`, guidate da `adb shell input` con le foto dello schermo e una console JavaScript aperta sulla WebView (DevTools via `adb forward`).

**Difetto trovato e corretto: la pagina seguiva il dito a metà velocità.**
`usePageTurn` misurava lo spostamento come `clientX − rect.left − x0`, rileggendo `getBoundingClientRect()` a ogni movimento. Ma la pagina **viene traslata proprio da quel valore** mentre la si trascina, quindi la sua posizione sullo schermo cambiava a ogni passo e si creava un anello di retroazione: lo spostamento misurato oscillava e si fermava a circa la metà di quello vero (misurato sul telefono: −106 px invece di −210). Effetto per chi legge: la pagina segue il dito a metà velocità e la soglia diventa di fatto due terzi dello schermo invece di un terzo, quindi girare pagina spesso non funziona. Nei test non si vedeva perché `getBoundingClientRect()` è finto e fermo, e nel browser nemmeno, perché con due soli movimenti l'errore non fa in tempo ad accumularsi.

Corretto tenendo il punto di partenza in coordinate dello schermo (`startX`), che non si muove; e già che c'era, lo spostamento finale si prende dal rilascio invece che dall'ultimo movimento, perché staccando il dito in fretta l'ultimo `pointermove` resta indietro. Due test nuovi in `tests/ui/page-turn.test.ts`, entrambi visti fallire prima.

**Esiti**

| Prova | Esito |
|---|---|
| Import di una dispensa scannerizzata (CCITT G4, 6 pagine) | riuscito, «6 pagine», nessun «File mancante» |
| **Le pagine scannerizzate si disegnano** | **sì** — nel log: `Handling local request: https://localhost/pdfjs/wasm/jbig2.wasm`, cioè il modulo WebAssembly servito dall'APK. È la conferma del difetto critico C2 |
| Il PDF si legge per indirizzo, non in memoria | sì — nel log: `Handling local request: https://localhost/_capacitor_file_/.../documents/<id>.pdf` |
| Schermo intero | le barre di sistema spariscono, la pagina si vede intera |
| **Venti gesti di fila a schermo intero** | **20 arrivati, 0 persi** (dopo la correzione; prima ne arrivava circa uno su tre) |
| Comandi sopra la pagina | sì, sul bianco, leggibili |
| Pagina ricordata | sì, riaprendo il PDF torna alla pagina di prima |

I venti gesti sono stati contati con scorrimenti iniettati da `adb`, che arrivano all'app come tocchi veri ma **non** possono dire se Android si riprende il gesto: quella parte resta da provare con il dito.

## Zoom: tre correzioni dopo la prova con le dita (2026-12-20)

1. **A schermo intero mancava lo zoom con due dita.** Il pizzicare era attaccato solo all'elenco delle pagine (`.reader`); sulla pagina singola c'erano soltanto lo spostamento e il doppio tocco. La spec §7.5 lo chiede («lo zoom con due dita c'è **anche** a schermo intero»), ed era un requisito non soddisfatto. Ora i gestori sono condivisi dalle due modalità.
2. **Il pizzicare era troppo sensibile.** Era un rapporto diretto tra le distanze: con le dita vicine un piccolo movimento saltava da 1 a 3. Ora il conto sta in `pinchZoom` (`src/core/pdfRender.ts`), con una **distanza minima di partenza** di 80 px (sotto, il rapporto esplode) e uno **smorzamento** di 0,6 (raddoppiando la distanza tra le dita l'ingrandimento cresce di circa una volta e mezza). Sono due numeri soli, facili da ritoccare: è una questione di sensazione e si giudica con le dita.
3. **L'ingrandimento a schermo intero è continuo,** non più acceso/spento: il doppio tocco porta a 1,9 e le due dita scelgono quanto, tra la pagina intera e 3×. «Riduci» compare appena si supera la pagina intera.

4. **A schermo intero la pagina riempie la larghezza** e, se viene più alta dello schermo, dentro si scorre. È il contrario di quanto diceva la spec §7.5, dove l'alternativa era stata scartata: l'utente l'ha cambiata dopo averla vista sul telefono, e la spec porta la nota datata. Girando il telefono per leggere meglio, una pagina rimpicciolita per starci tutta, con il nero ai lati, è proprio ciò che non si vuole.

   **Il conflitto fra i due gesti è risolto, non aggirato:** un dito deve girare pagina di lato e scorrere la pagina in su e in giù, e si decide dalla **direzione**, con lo stesso criterio che la Giornata usa già (`|dx| > 1,2·|dy|` in `useDaySwipe.ts`). Dopo 8 px il gesto è deciso una volta per tutte; finché non lo è, il puntatore non si cattura, così lo scorrimento resta al browser. Soglia di un terzo e partenza dentro la pagina non cambiano.

   **Da sapere:** in orizzontale, a tutta larghezza, **anche una slide 16:9 esce dallo schermo in altezza** (514 punti contro 411 su un Pixel 8a), non solo un A4 (1293). In verticale non cambia niente: un'A4 viene alta 582 su 914 e ci sta. Se la slide che scorre dà fastidio, la regola si può restringere alle sole pagine più alte che larghe: è una riga in `pageBox`.

   Lo spostamento della pagina ingrandita non è più fatto a mano: lo fa il contenitore che scorre, con `touch-action` che passa a `pan-x pan-y` quando è ingrandita.

## Zoom: secondo giro, dopo la prova con le dita (2026-12-20)

- **L'ingrandimento scappava verso l'angolo in alto a sinistra** invece di seguire le dita. La pagina cresce in larghezza dentro un contenitore che scorre, quindi si allarga dal suo angolo e il punto sotto le dita si spostava. Ora `anchorShift` (`src/core/pdfRender.ts`) dice di quanto muovere lo scorrimento perché quel punto resti fermo, e il lettore lo applica a ogni passo della pizzicata, misurando la pagina prima e dopo. Vale anche per il doppio tocco, che ingrandisce attorno al punto toccato.
- **Ancora troppo sensibile:** `PINCH_DAMPING` da 0,6 a **0,4** e `MIN_PINCH_PX` da 80 a **120**. Ora raddoppiando la distanza tra le dita l'ingrandimento cresce di circa un terzo. Sono sempre i due numeri da ritoccare se la sensazione non è giusta.

## Zoom: terzo giro, misurato sul telefono (2026-12-23)

Pizzicate con due tocchi veri mandati alla WebView (`Input.dispatchTouchEvent` via DevTools), misurando dove finisce il punto preso tra le dita. Hanno mostrato due difetti del giro prima, corretti con un test che falliva:

- **Con la pagina già ingrandita, allargando le dita vicine la pagina prima rimpiccioliva di colpo** (×0,82). La distanza minima sostituiva quella vera solo in partenza, quindi il conto non ripartiva dall'ingrandimento che c'era. Ora la parte che manca si aggiunge a tutte e due le distanze, e il gesto è continuo.
- **Il punto tra le dita derivava in verticale e non tornava più** (45 px). Finché la pagina sta tutta nello schermo non c'è niente da scorrere; lo scarto però restava anche dopo. Ora il conto riparte sempre dal punto preso all'inizio della pizzicata: appena la pagina esce dallo schermo, il punto torna sotto le dita (misurato: 0 px). Resta un piccolo spostamento solo mentre la pagina è ancora più bassa dello schermo, ed è inevitabile.

## Girare pagina: più sensibile (2026-12-23)

Il pizzicare va bene così, detto dall'utente. Il gesto per girare pagina invece chiedeva troppa strada: la soglia passa da un terzo a **un quinto** della larghezza, e un **colpetto veloce** (almeno 30 px, a 0,2 px/ms: a 0,3, provato sul telefono, un colpetto rilassato non bastava) vale anche sotto la soglia. Serve soprattutto in orizzontale, dove un quinto dello schermo sono comunque 183 punti. I tre numeri stanno in `src/core/pageTurn.ts`.

## Prove guidate dal PC (2026-12-23)

PDF da 76 MB, PDF con password e pressione lunga: esiti in `TODO-v1.1.md`. Hanno trovato tre cose, corrette con un test che falliva:

- **Trascinando una riga dell'elenco il pannello si apriva lo stesso.** Dopo `pointercancel` il browser non manda più né `pointermove` né `pointerup`, quindi la pressione lunga non vedeva più né lo spostamento né il rilascio. Gli eventi `touchmove` e `touchend` invece continuano: `useLongPress` ora ascolta anche quelli.
- **Slide bianche in fondo al lettore.** Si disegnavano due pagine dopo quella in cima, ma di slide in verticale se ne vedono quattro o cinque. Ora si disegnano tutte quelle che si vedono, più una. Inoltre una pagina non ancora letta prende la forma della prima letta invece di quella di un A4, così l'elenco non si accorcia sotto le dita.
- **Copia lenta:** fette da 1 MB invece di 256 KB.

Resta una sola prova, che tocca all'utente perché sostituisce tutti i dati: esportare un backup e reimportarlo.

## Deciso e scartato: più pagine per schermata

In verticale una slide 16:9 riempie la larghezza ed è alta un quarto dello schermo, e il resto resta nero: è geometria, una slide larga e uno schermo alto hanno forme opposte. Le uniche due strade per vederla tutta **e** riempire lo schermo erano ruotare la pagina di 90° (ma allora si legge di traverso, tanto vale girare il telefono) o mostrare **più pagine intere una sotto l'altra** — tre slide in verticale, una sola per gli A4 e in orizzontale, quindi un cambiamento che si sarebbe applicato solo dove serviva.

**L'utente ha scelto di lasciare una pagina alla volta** (2026-12-20): le slide hanno un formato diverso dallo schermo e per leggerle in grande si gira il telefono, dove ora riempiono tutto. La spec §7.5 porta la nota. Da non riaprire senza un motivo nuovo.

## Limiti noti

- **Il backup non porta i file dei PDF:** su un altro telefono le righe compaiono con «File mancante» e vanno reimportate. Il trasporto dei file è la parte successiva della 1.1.
- **Riagganciare un file a una scheda esistente non si può:** un PDF con «File mancante» si elimina e si reimporta come nuovo.
- **Un PDF protetto da password si rifiuta all'import,** non si apre chiedendo la password.
- **Niente ricerca nel testo del PDF,** né annotazioni: PDF.js le renderebbe possibili, ma non sono state chieste.
- **Nel browser (`npm run dev`) tutto funziona,** perché Capacitor Filesystem ha il suo ripiego web; lo schermo intero però non nasconde niente, perché le barre di sistema non ci sono, e il PDF si legge dai byte invece che da un indirizzo.
- **PDF cinesi, giapponesi e coreani, e PDF senza caratteri incorporati:** le tabelle dei caratteri (1,5 MB) e i caratteri di scorta (820 KB) non sono nell'APK. Si aggiungono con una riga in `PDFJS_ASSETS` (`vite.config.ts`) se un PDF di prova si vede male.
- Le parti successive della 1.1 (Immagini, Audio, Video, backup dei file pesanti) avranno spec e piani propri, e useranno le stesse categorie dei media.

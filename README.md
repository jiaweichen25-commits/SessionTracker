# SessionTracker

App personale per Android per segnare le task della giornata. Le task non finite passano da sole al giorno dopo, quelle a lungo termine stanno in **Più avanti**. Funziona tutta offline: i dati restano sul telefono e ne escono solo quando li esporti tu.

Vue 3 · TypeScript · Dexie (IndexedDB) · Capacitor 9 · Material 3

## Cosa fa

- **Giornata a tre tab:** gli ultimi tre giorni, oggi compreso. Si cambia giorno toccando la tab o scorrendo di lato.
- **Riporto automatico:** le task non fatte compaiono il giorno dopo, con "Da ieri" o "Da N giorni". Nessun processo in background: il riporto avviene quando l'app si apre o torna in primo piano.
- **Priorità come ordine:** si riordina tenendo premuto e trascinando.
- **Scadenze:** colorate se scadono entro 2 giorni o sono passate; pallino sul menù se una task di Più avanti scade entro 7 giorni.
- **Più avanti:** le cose a lungo termine, divise per categoria; "In oggi" le porta nella giornata.
- **Categorie:** due elenchi separati, per le task e per le note. Ognuna ha un colore e una forma (stella, esagono, rombo, cuore, mezzaluna, semicerchio, fulmine) scelti da te. Si creano con "Nuova" e si modificano o eliminano tenendo premuto il loro chip.
- **Note:** titolo facoltativo, categoria e filtro per categoria.
- **Riservata:** una categoria speciale di note, PDF, immagini, audio e video, con lo scudo e un suo chip di filtro, accanto alla categoria normale. Il testo di una nota e l'anteprima di un'immagine o di un video non compaiono nell'elenco, e per aprirli serve l'impronta o il PIN del telefono. Mentre sono aperti non si possono fare screenshot, e si richiudono dopo un minuto fuori dall'app. Un audio riservato che suona continua, ma nella notifica e nella schermata di blocco si legge solo «Audio riservato». Le note riservate non finiscono nel PDF.
- **Task importanti e avvisi:** «Importante» è una categoria speciale delle task, con la campanella nella riga. Una task importante con scadenza manda un avviso il giorno prima, all'orario scelto nelle Impostazioni (di base le 9:00), anche con «Non disturbare» se lo autorizzi nelle Impostazioni di Android. Gli avvisi sono locali: niente server né rete.
- **Leggere (i PDF):** importi un PDF dal telefono e lo leggi dentro l'app, senza passare da un'altra applicazione. I PDF si dividono per categoria (ogni sezione, da Leggere a Video, ha le sue), si scorrono con le pagine una sotto l'altra, e a schermo intero si vede una pagina alla volta, che si gira trascinando il dito **dentro** la pagina. Il file viene copiato nella cartella privata dell'app, quindi resta anche se lo sposti o lo cancelli dal telefono.
- **Immagini:** importi screenshot e foto dal telefono (JPG, PNG, WebP, GIF), una alla volta scegliendo subito nome e categoria, o tante insieme. L'elenco ha l'anteprima di ognuna e lo stesso filtro per categoria; un tocco apre l'immagine a schermo intero, e trascinando il dito si passa alla successiva. Come per i PDF, il file viene copiato nella cartella privata dell'app.
- **Archivio e Cestino:** i giorni passati in sola lettura; ciò che elimini resta 30 giorni nel Cestino, con "Annulla" subito dopo.
- **Audio:** importi podcast, lezioni o vocali dal telefono e li ascolti dentro l'app, anche a schermo spento, con i comandi nella notifica e nella schermata di blocco. Ogni audio ricorda dov'eri e la sua velocità; «Riascolta piano» torna indietro di 2 secondi a metà velocità. Gli audio della stessa categoria fanno da playlist e una barretta in basso ti segue nelle altre schermate.
- **Video:** importi lezioni e riprese, anche più grandi di 2 GB, e le guardi dentro l'app. Prima di copiare l'app controlla che ci sia spazio, e l'import si può annullare. A schermo intero un video largo si gira da solo, anche con la rotazione bloccata. Tenendo premuto va a 2×; ogni video ricorda dov'eri e la sua velocità, e uscendo dall'app si ferma.
- **Esporta:** PDF da leggere, CSV per Excel e Fogli Google, JSON come backup completo, da condividere con il menù di Android. "Importa backup" ripristina tutto.
- **Tema chiaro e scuro, colore dinamico** di Android 12+.
- **Icona dell'app:** nelle Impostazioni scegli il colore dello sfondo tra sei pastelli.

## Privacy

- Nessun server, nessun account, nessuna chiamata di rete mentre l'app gira: caratteri, icone e PDF.js (il suo worker compreso) sono inclusi nell'APK.
- Il backup automatico di Android su Google Drive è spento (`android:allowBackup="false"`).
- I dati escono dal telefono solo con l'export, che fai tu. Il backup JSON contiene tutto in chiaro, contenuti riservati compresi, e per crearlo l'app chiede l'impronta se ce ne sono. I file dei PDF, delle immagini, degli audio e dei video **non** ci finiscono, solo le schede e le anteprime: su un altro telefono le righe compaiono con «File mancante» e vanno reimportate.
- «Riservata» è un lucchetto sull'interfaccia, non una cifratura: dentro il telefono i dati restano in IndexedDB e i file nella cartella privata dell'app.
- L'app importa una **copia**: l'originale di un file riservato resta nella galleria o in Download, finché non lo cancelli tu.

## Installare l'app

Non è sul Play Store: l'APK si compila e si installa dal PC con il debug USB.

Servono Node.js, Android Studio (per il JDK e l'Android SDK) e un telefono con Android 8.0 o più recente.

```bash
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleDebug        # crea app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Gradle vuole il JDK di Android Studio: `JAVA_HOME` deve puntare alla sua cartella `jbr` e `ANDROID_HOME` all'Android SDK. I dettagli sono in [`android/README.md`](android/README.md).

## Sviluppo

| Comando | Cosa fa |
|---|---|
| `npm install` | Installa le librerie (cartella `node_modules/`). |
| `npm run dev` | Avvia l'app nel browser su `http://localhost:5173`, con i dati vuoti. |
| `npm test` | Esegue tutti i test automatici (Vitest). |
| `npx vue-tsc --noEmit` | Controlla i tipi TypeScript, anche nei file `.vue`. |
| `npm run build` | Controlla i tipi e crea la versione finale in `dist/`. |
| `npx cap sync android` | Copia `dist/` e i plugin nel progetto Android. |

Nel browser le funzioni del telefono hanno una versione di ripiego: i file si scaricano invece di passare dal menù Condividi, i contenuti riservati si aprono senza impronta e gli avvisi non esistono.

Ogni cartella ha un `README.md` che spiega a cosa serve, e ogni file si apre con un commento che dice cosa fa.

## Come è fatta

L'app è divisa in quattro livelli. Ognuno usa solo quelli sotto di sé.

1. **`src/core/`**: la logica pura, in TypeScript senza Vue: date in italiano, riporto, gruppi di Più avanti, export, aggiornamento dei dati vecchi.
2. **`src/db/`**: il database sul telefono (IndexedDB, tramite Dexie): categorie, task, voci del giorno, note, le schede dei PDF, delle immagini, degli audio e dei video (`documents`) e le impostazioni. Ogni modifica passa dal "repository" `repo.ts`, che per le azioni annullabili restituisce anche la funzione "Annulla". Non tocca mai i file: restituisce i nomi dei file da cancellare a chi lo chiama.
3. **`src/platform/`**: ciò che cambia tra telefono e browser: tasto Indietro, file e condivisione, i file dei PDF, delle immagini, degli audio e dei video nella cartella privata, le anteprime, il lettore degli audio, PDF.js, lo schermo intero e il suo orientamento, colore dinamico, barre di sistema, impronta o PIN, pausa e ripresa dell'app.
4. **`src/ui/`**: l'interfaccia in Vue: schermate, componenti e piccoli "store" condivisi (livelli aperti, snackbar, pannelli, conferme).

All'avvio `src/main.ts` crea il repository e lo prepara (categorie predefinite, pulizia del Cestino, riporto). Poi monta `src/App.vue`, che mostra la giornata e apre sopra di essa le altre schermate, il menù e i pannelli.

Sei plugin Android sono scritti a mano, in `android/app/src/main/java/com/sessiontracker/app/`: `DynamicColorPlugin` (il colore dello sfondo del telefono), `DeviceLockPlugin` (impronta o PIN, schermo protetto), `ImportantChannelPlugin` (il canale degli avvisi importanti, anche con «Non disturbare»), `AudioPlayerPlugin` (l'ascolto, che continua a schermo spento grazie al servizio `AudioService`), `VideoPlugin` (sceglie e copia i video, gira lo schermo, sente le cuffie; i file li serve alla pagina `VideoFiles`, anche oltre 2 GB) e `AppIconPlugin` (il colore dello sfondo dell'icona dell'app).

## Cartelle

| Cartella | Cosa contiene |
|---|---|
| `src/` | Il codice dell'app. |
| `tests/` | I test automatici. |
| `docs/` | Spec, brief, piani di lavoro e passaggi di consegne. |
| `android/` | Il progetto Android generato da Capacitor, da cui nasce l'APK. |
| `mockup/` | Il mockup HTML cliccabile: riferimento per aspetto, testi e comportamento. |
| `.impeccable/` | I token di design in JSON e le note dello strumento di design. |
| `dist/`, `node_modules/` | Generate da `npm run build` e da `npm install`; non sono nel repository. |

## File nella radice

- `package.json`: nome, versione (mostrata in Impostazioni → Informazioni), script npm e librerie. È JSON puro, quindi non può contenere commenti: le librerie sono spiegate qui sotto.
- `package-lock.json`: le versioni esatte installate, scritte da npm. Non si modifica a mano.
- `vite.config.ts`: configurazione di Vite (build e dev server) e di Vitest (test).
- `capacitor.config.ts`: nome e identificativo dell'app Android, e la cartella del sito da impacchettare.
- `tsconfig.json`: regole di TypeScript.
- `index.html`: la pagina che carica l'app.
- `PRODUCT.md` e `DESIGN.md`: descrizione del prodotto e sistema di design (colori, caratteri, forme, movimento).
- `.gitignore`: cosa git non deve salvare.

## Librerie

- **App:** `vue` (interfaccia); `dexie` (database IndexedDB); `@capacitor/core`, `@capacitor/android`, `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share` e `@capacitor/text-zoom` (l'app Android e le sue funzioni: tasto Indietro, pausa e ripresa, file, menù Condividi, dimensione del testo); `@material/material-color-utilities` (colore dinamico); `vue-draggable-plus` (riordino tenendo premuto); `jspdf` e `jspdf-autotable` (export in PDF); `pdfjs-dist` (lettura dei PDF in «Leggere», caricato solo quando serve: con il worker e i decodificatori delle scansioni fa crescere l'APK di circa 1 MB); `@fontsource/roboto` e `material-symbols` (carattere e icone, inclusi nell'app: nessun download da internet). Nella parte Android c'è anche **Media3** di Google (`media3-exoplayer` e `media3-session`), che suona gli audio a schermo spento: circa 3,5 MB in più nell'APK di debug.
- **Android:** `androidx.biometric` (la richiesta di sistema per impronta o PIN).
- **Sviluppo:** `vite` e `@vitejs/plugin-vue` (build); `typescript` e `vue-tsc` (tipi); `vitest`, `@vue/test-utils`, `happy-dom` e `fake-indexeddb` (test senza browser né telefono); `@capacitor/cli` (comandi `npx cap`); `@types/node`.

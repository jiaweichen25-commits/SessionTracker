# TODO — 1.1

Le cose da finire e le migliorie dopo la prima parte della 1.1 (categorie speciali e avvisi, su `main` a `95d22bd`).
I dettagli sono in `docs/superpowers/handoff-2026-12-19-avvisi.md`.

## Da provare sul telefono

### Avvisi (1.1 prima parte)

- [ ] Riavvio del telefono prima dell'avviso: l'avviso deve arrivare lo stesso.
- [ ] M1 (vedi sotto): canale «Importante» personalizzato dall'utente e poi «Non disturbare» autorizzato.

### Leggere (1.1 seconda parte)

Unito in `main` il 2026-12-23, dal branch `claude/leggere-pdf-630305`. L'APK di prova si compila così:

```bash
npm run build && npx cap sync android && cd android && ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

**Fatte il 2026-12-20** (Pixel 8a, Android 17, guidate da `adb` con le foto dello schermo e una console aperta sulla WebView):

- [x] Importare un PDF e aprirlo **subito**: nessun «File mancante».
- [x] **Una dispensa scannerizzata in bianco e nero** (CCITT G4): le pagine si vedono. Nel log il modulo WebAssembly servito dall'APK (`https://localhost/pdfjs/wasm/jbig2.wasm`): è la conferma del difetto critico corretto.
- [x] **Venti gesti di fila a schermo intero: 20 arrivati, 0 persi** — ma con scorrimenti iniettati da `adb`, che non possono dire se Android si riprende il gesto. Prima di questa prova il gesto ne perdeva circa due su tre: vedi il difetto corretto nel passaggio di consegne.
- [x] Il PDF si legge per indirizzo e non tutto in memoria (nel log: `_capacitor_file_/.../documents/<id>.pdf`).
- [x] Schermo intero: le barre spariscono, i comandi stanno sopra la pagina e si leggono sul bianco.
- [x] **In orizzontale la pagina riempie la larghezza** e dentro si scorre: una slide da 914×514 punti, leggibile, invece della paginetta con il nero ai lati.
- [x] La pagina ricordata: riaprendo un PDF si torna dov'eri.

**Da fare con le dita** (nessun `adb` può rispondere al posto tuo):

- [x] **Girare pagina con il dito**: provato dall'utente il 2026-12-20, «tutto okay» (senza un conto dei gesti).
- [x] **Girare pagina, più sensibile** (un quinto dello schermo, o un colpetto veloce): approvato dall'utente il 2026-12-23, «va bene così». Numeri in `src/core/pageTurn.ts`.
- [x] **Il pizzicare**: approvato dall'utente il 2026-12-23, con `PINCH_DAMPING` 0,4 e `MIN_PINCH_PX` 120 (`src/core/pdfRender.ts`).
- [x] **In orizzontale**, scorrere con un dito e girare pagina di lato non si confondono: provato dall'utente, «tutto okay».
- [x] **Le slide**: restano una alla volta, scelta dell'utente (spec §7.5).
- [x] **Un PDF pesante** (`LLM_Lez_1.pdf`, 76 MB, 105 pagine): importato, avanzamento da 0 a 100, copia identica all'originale (stesso SHA-1), aperto in 0,6 s. La copia costava circa 26 s; con fette da 1 MB invece di 256 KB se ne stimano circa 15.
- [x] **Un PDF protetto da password**: dice «Questo PDF è protetto da password.», niente nell'elenco e nessun file rimasto sul telefono.
- [x] **Tenere premuta una riga**: il pannello si apre 12 volte su 12 (anche col dito che trema) e, dopo la correzione, trascinando la riga resta chiuso 6 volte su 6.
- [ ] **Il backup, l'unica prova rimasta** (la fa l'utente: sostituisce tutti i dati). Sullo stesso telefono: Esporta → JSON, poi Impostazioni → Importa backup con quel file, poi Leggere: tutti i PDF di prima devono esserci e aprirsi, nessun «File mancante». Fino ad allora tenere i PDF originali in Download. Se qualcosa manca, guardare `importData` in `src/db/repo.ts` e chi cancella i file in `SettingsScreen.vue`; il caso è coperto da `tests/ui/trash-documents.test.ts`.

**Viste facendo Immagini** (c'erano già, non corrette):

- [ ] **In orizzontale a schermo intero, la pagina girata resta scorsa** quanto quella di prima, invece di partire dall'alto. In Immagini riparte dall'alto: per i PDF basta passare `from-top` a `FullscreenPager` in `PdfReaderScreen.vue`.
- [ ] **Girare pagina nei primissimi istanti** dopo l'apertura del lettore (circa 50 ms, prima dello scorrimento iniziale) riporta alla pagina di partenza. Dove: `onScroll` in `PdfReaderScreen.vue`. Con le dita è quasi impossibile.
- [x] **In Leggere le righe toccavano il bordo sinistro:** corretto facendo Audio (2026-12-24), perché valeva anche lì. Il margine di 16px è in `MediaList.vue`.

**Da tenere d'occhio** (visto una volta, non spiegato):

- [ ] **Un gesto perso in Leggere:** il 2026-12-24, sfogliando a circa 5 pagine al secondo, un trascinamento di 230 px in 68 ms non ha girato pagina. L'utente non l'ha notato, e il codice del gesto (`src/ui/usePageTurn.ts`) è lo stesso di prima. Ipotesi, non verificata: i primi pixel del dito andavano in verticale, e il gesto è stato preso per uno scorrimento. Se si nota, partire da `DECIDE_PX`.
- [ ] **Un salto di pagina:** il 2026-12-23, girando all'indietro a schermo intero, il contatore è passato una volta da 2 a 4. Forse un tocco dell'utente in quel momento; ripetuto registrando ogni tocco, 15 giri su 15 giusti. Se ricapita, partire da `src/ui/usePageTurn.ts`.
- [ ] **L'import di un PDF pesante** con le fette da 1 MB è una stima (circa 15 s per 76 MB), non un import intero rifatto.
- [ ] **Girare pagina in orizzontale** dopo la modifica della sensibilità: approvato dall'utente, ma senza misure. Se la pagina cambia da sola scorrendo in su e in giù, alzare `FLICK_SPEED` in `src/core/pageTurn.ts`.

**Difetti minori di Leggere** (dalla revisione finale, rimandati):

- [ ] **L1:** il «+» resta bloccato se il selettore file si chiude senza avvisare. Si sblocca riaprendo la schermata. Dove: `pickPdf` in `src/platform/documentFiles.ts`.
- [ ] **L2:** gli indici `categoryId` e `kind` di `documents` sono dichiarati ma non usati (`src/db/schema.ts`).
- [ ] **L3:** la fascia dei bordi è di 25 px invece di 24 (`inEdgeBand` in `src/core/pageTurn.ts`).

### Immagini (1.1 terza parte)

Unita in `main` il 2026-12-24. Le misure e le decisioni sono in `docs/superpowers/handoff-2026-12-23-immagini.md`.

- [x] **Che nome dà il selettore, e se la scelta multipla c'è** (2026-12-24, Pixel 8a): la scelta multipla c'è, provata con quattro immagini. Il nome invece è solo un numero (`1000001781`), come temeva la spec §5: chi ne importa più d'una si ritrova quattro numeri nell'elenco. Deciso dall'utente: al suo posto la data dell'import, «Immagine 24 dic, 0:22», poi «(2)», «(3)». Fatto.
- [x] **Una foto scattata in verticale** (2026-12-24): dritta nell'anteprima e a schermo intero, detto dall'utente. Il nome di sole cifre è diventato «Immagine 24 dic, 0:32», letto nella scheda.
- [x] **Uno screenshot lungo e una GIF** (2026-12-24): 1080 × 4585 px da 5,6 MB e 220 × 219 px, vanno bene, detto dall'utente. Sono entrate una per volta.
- [x] **Un PNG trasparente** con scritte nere (2026-12-24): si legge, detto dall'utente.
- [x] **Una foto con la rotazione scritta nel file** (EXIF 6, 2026-12-24): dritta, detto dall'utente. Le verticali del Pixel 8a hanno già i pixel dritti, quindi il caso riguarda le foto di altri telefoni.
- [x] **Più immagini insieme** (2026-12-24): 23 in circa 8,5 s, la prima scelta in cima e le altre nell'ordine giusto (verificato dal peso di ogni file).
- [x] **Quanto ci mette l'import** (2026-12-24): una foto della fotocamera da 5,2 MB si copia in circa 1 s dopo «Salva»; quattro immagini leggere (230-370 KB) circa 0,4 s l'una. Non misurato: quanto passa dalla scelta della foto all'apertura del pannello.
- [x] **Quanto pesano le anteprime vere** (2026-12-24, le stesse quattro): 4,0 · 4,5 · 5,9 · 7,8 KB, cioè 5,4-10,5 KB salvate come testo, 7,4 KB di media. È più del doppio dei 3 KB stimati, e sopra gli 8 KB dati come massimo: cento immagini aggiungono al backup circa 0,7 MB, non 0,3. La foto della fotocamera: 3,4 KB, 4,6 come testo; screenshot lungo, PNG e GIF: 6,4, 4,1 e 4,3 KB.
- [x] **Un'immagine vicina ai 100 megapixel** (2026-12-24): due JPG da 99 e da 101 megapixel sono entrati tutti e due, si sono aperti scorrendo, e l'app non si è chiusa. Quello da 101 non è stato rifiutato perché la WebView rimpicciolisce da sola i JPG enormi (qui a 7875 × 9821, 77 megapixel) e l'app vede già la misura ridotta. Il rifiuto resta per gli altri formati, non provato sul telefono.
- [x] **Venti immagini scorse in fretta** (2026-12-24, gesti registrati sul telefono): 25 gesti orizzontali, 25 cambi, **zero persi**, fino a uno ogni 0,25 s; numeri tutti in ordine, detto dall'utente. Tra una e l'altra passano 33 ms senza immagine (mediana), 86 ms al massimo, con quella da 99 megapixel. L'utente non ha segnalato lampi.
- [x] **Zoom, rotazione e uscita** (2026-12-24): bene, detto dall'utente.
- [x] **Un gesto partito da sopra i comandi** (2026-12-24): gira, detto dall'utente e visto nei gesti registrati (due partiti dal contatore, due cambi). Lì restano fermi solo quelli lenti e sotto un quinto della larghezza, come da qualunque altro punto.
- [x] **Un PDF:** gesto e zoom come prima (2026-12-24), detto dall'utente su un PDF da 105 pagine. Nei gesti registrati, 32 su 33 di lato e oltre un quinto hanno girato pagina: vedi sotto quello perso.
- [ ] **Il backup esportato e reimportato** (sostituisce tutti i dati: solo quando lo decide l'utente). Rimandato dall'utente il 2026-12-24 a quando saranno finiti anche Audio e Video. Copiare prima i dati dell'app sul computer. Chiude anche la prova rimasta aperta per Leggere.

**Difetto minore di Immagini** (dalla revisione finale, rimandato):

- [ ] **I1:** importando un backup mentre un import di più immagini è ancora in corso, la conferma può contare meno file di quelli che verranno eliminati: quelli entrati con il dialog aperto non ci sono. Correzione: in `SettingsScreen.vue`, non cominciare finché `useMediaImport().busy` è vero, dicendolo all'utente.

### Audio (1.1 quarta parte)

Unita in `main` il 2026-12-24. **Prima prova sul Pixel il 2026-12-24,** con l'utente e il registro del telefono: import, durata, punto, «Riascolta piano» (anche dalla notifica), velocità, precedente e prossimo dalla schermata di blocco, passaggio da solo al prossimo a telefono bloccato (ma con lo schermo acceso in quel momento). **Trovato e corretto un difetto grave:** la pausa dalla schermata di blocco chiudeva l'app. Restano, con l'APK di debug (`adb install -r`, i dati restano):

- [x] **Pausa e ripresa dalla schermata di blocco,** con la correzione: riprende dallo stesso punto e l'app resta aperta.

- [x] **Ascolto lungo a telefono bloccato:** 40 minuti di fila, dalle 21:52 alle 22:33, senza un salto (tempo passato e punto raggiunto coincidono al mezzo secondo). I primi 11 minuti senza cavo, 9 dei quali con il risparmio energetico pieno di Android; poi in carica. Non è l'ora intera senza cavo.
- [x] **Passaggio da solo al prossimo:** l'utente l'ha visto funzionare su più audio. Nel registro c'è a telefono bloccato con lo schermo acceso; a schermo spento c'è solo la fine dell'ultimo della categoria, che si ferma come deve.
- [x] **Pausa di più di 10 minuti** e ripresa dalla schermata di blocco: 16 minuti, senza cavo e con il risparmio energetico pieno, ripresa dallo stesso punto. I tasti ci sono tutti e tre: precedente, prossimo e «Riascolta piano».
- [ ] **Una telefonata, un'altra app che suona, le cuffie scollegate** e i tasti delle cuffie.
- [x] **App tolta dalle recenti mentre suona,** poi riaperta: barretta e punto giusti.
- [ ] **«Riascolta piano»** su un M4A, un vocale e un MP3 a velocità variabile. Su quest'ultimo, dopo aver chiuso l'app o saltato lontano, il punto può essere spostato di qualche secondo: misurare di quanto.
- [ ] **Un file grande:** tempo di import e primo salto lontano.
- [ ] **Barretta** con pannelli, tastiera, tema chiaro e scuro, carattere grande.
- [ ] **Un MP3 a velocità variabile senza intestazione e un `.aac`,** ascoltati oltre la fine segnata: non devono chiudersi da soli (corretto dopo la revisione, da confermare).
- [ ] **Finito l'ultimo audio, aspettare 15 minuti,** poi Play dall'app e dalla schermata di blocco: deve ripartire dall'inizio (corretto dopo la revisione, da confermare).
- [x] `adb shell dumpsys audio | grep AudioHardening`: nessuna riga dell'app dopo l'ascolto lungo.
- [x] **Pulizia del telefono** (2026-12-24, con l'ok dell'utente): tolti «Prova audio» e `Download/Prova 75 minuti.mp3`. Resta `com.sessiontracker.app.spike`, un'app di prova più vecchia, non di Audio.

**Difetti minori di Audio** (dalla revisione finale, rimandati):

- [ ] **A1:** riaprendo l'app su un audio che sta suonando, niente tiene legato il servizio: dopo una pausa di più di 10 minuti in un'altra app la barretta può sparire. Il punto è salvo. Correzione: collegare il controller in `state()` di `AudioPlayerPlugin.java`.
- [ ] **A2:** finché non si apre un elenco (Leggere, Immagini o Audio), i file mancanti contano come presenti, e «Prossimo» può essere acceso su un file che non c'è. Correzione: rileggere i file all'avvio in `src/ui/player.ts`.
- [ ] **A3:** toccare un altro audio nei pochi millisecondi in cui la × sta chiudendo può annullarlo. Dove: `close` in `src/ui/player.ts`.
- [ ] **A4:** «Riascolta piano» premuto a 0:00 esatto potrebbe restare lento. Dove: `replaySlow` in `AudioService.java`. Non verificato.

### Riservata in Leggere, Immagini e Audio

Unita in `main` e installata sul Pixel il 2026-12-25. Consegne: `docs/superpowers/handoff-2026-12-25-riservata.md`. Da provare, con l'APK di debug installato sopra (`adb install -r`, i dati restano):

Provato dall'utente il 2026-12-25, tutto bene: impronta o PIN e «annulla» aprendo un PDF, un'immagine e un audio riservati; screenshot con uno dei tre aperto; «Audio riservato» nella schermata di blocco, con l'ascolto che continua; PDF chiuso dopo un minuto fuori dall'app. Le voci ancora aperte sotto hanno almeno un caso non provato.

- [x] **Aggiornamento con i dati già presenti:** i file importati prima ci sono tutti, nessuno riservato.
- [ ] **Impronta, PIN e «annulla»** su un PDF, un'immagine e un audio riservati, per aprirli e tenendoli premuti.
- [ ] **Screenshot e app recenti** con ognuno dei tre aperto: niente contenuto. Con uno normale lo screenshot funziona.
- [ ] **Schermata di blocco e notifica** con un MP3 riservato che ha autore e copertina: solo «Audio riservato». Con uno normale si vedono come prima.
- [ ] **Accendere «Riservata» mentre l'audio suona:** non si interrompe e il titolo fuori dall'app cambia subito.
- [ ] **Ascolto oltre un minuto a telefono bloccato:** continua, e il lettore al ritorno resta.
- [ ] **Un avviso di un'altra app mentre si rientra,** dopo più di un minuto di ascolto bloccato: l'audio riparte da solo e non si chiude (corretto dopo la revisione).
- [ ] **In pausa oltre un minuto fuori dall'app:** al ritorno è chiuso, e riaprendolo riparte dal suo punto.
- [ ] **PDF e immagine aperti, un minuto fuori dall'app:** al ritorno si vede l'elenco.
- [ ] **Scorrere le immagini:** da una normale solo normali, da una riservata solo riservate.
- [ ] **«+» dal filtro «Riservata»:** i file entrano già riservati, dopo il selettore di Android.
- [ ] **Creare il backup** con un solo file riservato: chiede l'impronta. L'import di un backup resta rimandato, come per Immagini.

### Video (1.1 quinta parte)

Unita in `main` il 2026-12-26. Consegne: `docs/superpowers/handoff-2026-12-25-video.md`. **Provata sul Pixel dall'utente il 2026-12-26, tutto bene:** dati già presenti, un video vero, schermo intero con la rotazione bloccata, schermo spento e riacceso, cuffie staccate. Restano aperti i casi più particolari:

- [x] **Aggiornamento con i dati già presenti** (2026-12-26): PDF, immagini, audio e categorie ci sono tutti.
- [ ] **Riprese vere del telefono:** H.264, HEVC e HDR. Si aprono, i colori sono giusti, l'anteprima non è vuota né nera.
- [ ] **Fluidità a 4K,** anche a 2×.
- [ ] **Una ripresa oltre 2 GB:** import, salto lontano, ritorno.
- [ ] **Tempo di copia per 1 GB,** da misurare.
- [ ] **«Annulla» a metà copia, e app chiusa a metà:** nessuna riga, e lo spazio torna libero (Impostazioni di Android → spazio dell'app, dopo aver riaperto un elenco).
- [ ] **Schermo intero con la rotazione bloccata e libera:** si gira dal lato in cui si tiene il telefono, e torna verticale con il pulsante, con Indietro e lasciando l'app. La fotocamera non copre i comandi e accanto non c'è una striscia chiara.
- [ ] **2× tenendo premuto,** con il dito che esce dallo schermo e con una notifica che arriva.
- [ ] **Una telefonata** mentre si guarda: alla fine il video non deve ripartire da solo. Lo stesso spegnendo e riaccendendo lo schermo con il tasto laterale.
- [ ] **Cuffie staccate:** il video si ferma. **Il loro tasto** lo ferma e lo fa ripartire, con un audio caricato; senza, non fa niente. Con l'app in secondo piano comanda l'audio, non il video.
- [ ] **Un video preso da un archivio in rete** (per esempio Google Drive, se il selettore lo mostra): entra, con l'avanzamento.
- [ ] **Lo schermo non si spegne** mentre un video va.
- [ ] **Un video riservato:** niente screenshot, anteprima coperta tra le app recenti, e dopo un minuto fuori si torna all'elenco, dritti.
- [ ] **Un MKV con un audio che il telefono non legge:** entra, muto.

**Difetti minori di Video** (dalla revisione finale, rimandati):

- [ ] **V1:** il messaggio alla fine di un import dura 4,5 secondi anche a schermo spento: se l'import si ferma a metà mentre non si guarda, non si legge quali video mancano. Correzione: in `src/ui/mediaImport.ts`, aspettare che l'app sia in vista prima di mostrarlo.
- [ ] **V2:** a schermo intero, con i comandi spariti, TalkBack non ha niente da toccare per farli tornare. Dove: `src/ui/screens/VideoPlayerScreen.vue`.

**Test saltuario, c'era già:** `tests/ui/images-screen.test.ts`, «ogni riga ha anteprima, categoria e data»: con il computer carico a volte guarda le righe prima che arrivino le categorie. Correzione: `vi.waitFor`.

**Test saltuario, c'era già:** `tests/ui/important.test.ts:68` legge il dialog senza aspettarlo, e con il computer carico a volte fallisce. Correzione: `vi.waitFor`.

**Test saltuario, c'era già:** `tests/ui/image-viewer.test.ts:173` tocca il chip di una categoria senza aspettare che sia arrivato, e con il computer carico a volte fallisce. Correzione: `vi.waitFor`.

### Crescita dell'APK di Leggere (misurata, debug)

| | Byte | Circa |
|---|---|---|
| `main` a `2cbff29`, prima di Leggere | 10.978.168 | 10,5 MiB |
| con Leggere | 12.092.082 | 11,5 MiB |
| **differenza** | **+1.113.914** | **+1,06 MiB** |

PDF.js nell'APK pesa 2,6 MB da scompattato, ma l'APK lo comprime: il worker 1,27 MB → 446 KB, la libreria 430 KB → 157 KB, i decodificatori WebAssembly delle scansioni 892 KB → 283 KB, il profilo colore 8 KB. Il sovrapprezzo vero è quindi di circa 1 MB, meno degli +1,7 MB previsti dalla spec.

**Non** inclusi, di proposito: i caratteri di scorta (820 KB, scelta lasciata al builder dalla spec §11: si valuta solo se un PDF di prova si vede male), le tabelle dei caratteri cinesi, giapponesi e coreani (1,5 MB) e `quickjs-eval.wasm`, che eseguirebbe il JavaScript dentro un PDF.

## Difetti minori (dalla revisione finale)

- [ ] **M1:** «Avvisi con Non disturbare» può dire «Consentiti» anche se il canale non scavalca «Non disturbare».
  - Quando succede: l'utente ha cambiato le opzioni del canale (per esempio il suono) prima di dare l'accesso.
  - Correzione: usare solo `canBypassDnd()` del canale, in `ImportantChannelPlugin.java`.
- [ ] **M2:** un import di backup cancella `dndPromptShown` del telefono, quindi il dialog di «Non disturbare» può ricomparire una volta.
  - Correzione: in `importData` (`src/db/repo.ts`), tenere le impostazioni locali.
- [ ] **M3:** toccare un avviso chiude i livelli, ma non porta alla tab di oggi se la Giornata era su ieri.
  - Dove: `src/ui/reminderSync.ts`.
- [ ] **M4:** con il dialog di «Non disturbare» aperto, il pannello della task resta raggiungibile con tastiera o TalkBack.
  - Correzione: in `TaskSheet.vue`, `covered` tiene conto di `layers.isOpen('dialog')`.
- [ ] **M5:** il commento iniziale di `src/platform/appLifecycle.ts` e la sua riga in `src/platform/README.md` non citano `reminderSync.ts` e `SettingsScreen.vue`.
- [ ] **M6:** se il primo giro del ricalcolo dà errore, un ricalcolo arrivato nel frattempo si perde fino al cambio successivo.
  - Correzione: spostare il `try/catch` dentro il ciclo in `src/ui/reminderSync.ts`.

## Migliorie consigliate

- [ ] **Chip «Oggi» tra le scadenze** del pannello della task: oggi per una scadenza oggi serve «Scegli data».
- [ ] **Testo più chiaro per «Orario degli avvisi»**, che si confonde con l'ora della scadenza.
  - Per esempio: «Avviso il giorno prima, alle 09:00».
  - In alternativa, sotto la riga: «Il giorno prima della scadenza».
- [ ] **Avviso nel pannello per una task importante senza scadenza:** oggi c'è il suggerimento «Aggiungi una scadenza…», ma è facile non vederlo. Valutare di renderlo più evidente.

## Le altre parti della 1.1 (ognuna con spec e piano propri)

- [x] Leggere (i PDF) — spec, piano e sviluppo fatti, uniti in `main` il 2026-12-23 dal branch `claude/leggere-pdf-630305`. Spec: `docs/superpowers/specs/2026-12-19-leggere-pdf-design.md`; piano: `docs/superpowers/plans/2026-12-19-leggere-pdf.md`; passaggio di consegne: `docs/superpowers/handoff-2026-12-19-leggere-pdf.md`. Resta una prova sul telefono, il backup reimportato, qui sopra.
- [x] Immagini — spec, piano e sviluppo fatti, unita in `main` il 2026-12-24. Spec: `docs/superpowers/specs/2026-12-23-immagini-design.md`; piano: `docs/superpowers/plans/2026-12-23-immagini.md`; passaggio di consegne: `docs/superpowers/handoff-2026-12-23-immagini.md`. Restano le prove sul telefono, qui sopra.
- [x] Audio — spec, piano e sviluppo fatti, unita in `main` il 2026-12-24. Spec: `docs/superpowers/specs/2026-12-24-audio-design.md`; piano: `docs/superpowers/plans/2026-12-24-audio.md`; passaggio di consegne: `docs/superpowers/handoff-2026-12-24-audio.md`. Restano alcune prove sul telefono, qui sopra.
- [x] Riservata in Leggere, Immagini e Audio — spec, piano e sviluppo fatti, unita in `main` il 2026-12-25. Spec: `docs/superpowers/specs/2026-12-25-riservata-media-design.md`; piano: `docs/superpowers/plans/2026-12-25-riservata-media.md`; passaggio di consegne: `docs/superpowers/handoff-2026-12-25-riservata.md`. Restano le prove sul telefono, qui sopra.
- [x] Video — spec, piano e sviluppo fatti, unita in `main` il 2026-12-26. Spec: `docs/superpowers/specs/2026-12-25-video-design.md`; piano: `docs/superpowers/plans/2026-12-25-video.md`; passaggio di consegne: `docs/superpowers/handoff-2026-12-25-video.md`. Restano le prove sul telefono, qui sopra.
- [ ] Backup dei file pesanti

## Pulizia (non riguarda l'app)

- [ ] **Fine riga:** gli script Python su Windows convertono i file da LF a CRLF e gonfiano i diff (è successo in Leggere, corretto in `2eed6db`, e di nuovo in `000a972`, 7 file). Rimetterli LF e aggiungere un `.gitattributes` con `* text=auto eol=lf` (e `*.bat eol=crlf`).

# SessionTracker 1.1 — Video

- Data: 2026-12-25
- Stato: approvata dall'utente il 2026-12-25, insieme al mockup
- Parte da: `main` a `59566dc`, cioè la v1, gli avvisi, «Leggere», «Immagini», «Audio» e «Riservata». Estende `2026-12-23-immagini-design.md`, `2026-12-24-audio-design.md` e `2026-12-25-riservata-media-design.md`: ciò che qui non è detto è **come in Immagini** per l'elenco e l'import, e **come in Audio** per i comandi.
- Versione 1.1, ultima funzione prima del backup dei file pesanti, che avrà una spec propria.
- Legenda: **[utente]** = deciso dall'utente · **[proposta]** = proposta del progettista, approvata con questa spec e con il mockup · **[misurato]** = visto in una prova, con il dispositivo indicato · **[builder]** = scelta tecnica di chi progetta o costruisce · **[da provare]** = si conferma sul Pixel 8a
- Mockup cliccabile: `mockup/video.html`.

## 1. Intento

L'utente vuole tenere dentro l'app anche i suoi video, divisi per categoria, e guardarli lì, a schermo intero in orizzontale come su YouTube. [utente] È l'ultimo tipo di file della 1.1, dopo PDF, immagini e audio.

## 2. Obiettivi

1. Una voce **«Video»** nel menù, sotto Audio, nello stesso gruppo tra i due divisori. [proposta]
2. Si importano video dal telefono con il **«+»**, con un'anteprima a sinistra nell'elenco, come in Immagini. [proposta]
3. **Categorie proprie,** separate da Leggere, Immagini e Audio. [utente]
4. Un **lettore** in verticale con titolo e comandi sotto al video, e uno **schermo intero** in cui i comandi spariscono da soli e tornano al tocco. [proposta]
5. A schermo intero un video largo **si gira da solo in orizzontale,** anche con la rotazione del telefono bloccata; uscendo si torna in verticale. Un video girato in verticale resta in verticale. [utente]
6. **Uscendo dall'app il video si ferma,** e al ritorno riprende da lì. [utente]
7. Ogni video **riprende da dove si era rimasti**. [proposta]
8. Lo stesso interruttore **«Riservata»** delle altre sezioni. [utente]

## 3. Non-obiettivi

- Finestrella (picture-in-picture) e riproduzione in sottofondo. [utente]
- Passare da solo al video dopo, precedente e prossimo, playlist. [proposta: alla fine si ferma]
- Girare video dall'app, tagliarli, convertirli, comprimerli.
- Sottotitoli, scelta della traccia audio, trasmissione alla TV, zoom, doppio tocco ai lati per saltare, luminosità e volume con il dito.
- Entrare a schermo intero girando il telefono: si entra dal pulsante. [proposta]
- Video da internet, o ricevuti da «Condividi».
- Il trasporto dei file con il backup (parte successiva della 1.1).

## 4. Anti-obiettivi (fallimento anche se tutto funziona)

- **L'app resta bloccata in orizzontale** dopo essere usciti dallo schermo intero, in qualunque modo.
- **Si resta chiusi nello schermo intero.**
- **Il video continua a sentirsi** dopo essere usciti dall'app o dal lettore, o si sente insieme a un audio.
- **Un video lungo non si apre, o non si sposta avanti,** e lo si scopre solo dopo aver cancellato l'originale.
- **Un import interrotto o senza spazio lascia pezzi di file** che occupano gigabyte e che nessuno vede.
- **Un video importato sparisce,** o compare in un'altra sezione.
- Il contenuto o l'anteprima di un video riservato si vedono senza impronta o PIN.
- Leggere, Immagini e Audio cambiano comportamento.

## 5. Vincoli e misure

- Tutto offline; `src/db/` non chiama mai `src/platform/`; Java solo dove Android non lascia alternative.
- A schermo intero, con le barre nascoste, il primo gesto dal bordo le fa ricomparire e solo il secondo fa Indietro (spec Leggere §5).

### La prova (app da buttare, `com.sessiontracker.videotest`)

Fatta finora su un **emulatore** (Android 15, WebView 124). Sul Pixel 8a va ripetuta la parte segnata.

| Cosa | Esito sull'emulatore |
|---|---|
| Spostarsi avanti e indietro in file sotto i 2 GB, serviti da Capacitor come i PDF | sì [misurato, emulatore] |
| **File oltre 2 GB** (2,6 GB, 22 minuti), serviti da Capacitor | **no, non si apre:** «Format error». La sua risposta conta i byte con un numero che si ferma a 2 GB [misurato, emulatore] |
| Lo stesso file con un nostro lettore di circa 40 righe | si apre in 0,4 s e si sposta in meno di 2 s, in avanti e indietro [misurato, emulatore] |
| Formati che si aprono | MP4 e MOV H.264, MP4 HEVC, AV1, WebM VP9, MKV H.264 e HEVC [misurato, emulatore] |
| Formati che non si aprono | AVI; 3GP H.263 e HEVC a 10 bit danno solo l'audio, con larghezza 0 [misurato, emulatore]. L'HEVC a 10 bit (riprese HDR) dipende dal telefono [da provare] |
| MKV con audio AC3 | si vede ma è **muto**, senza errori [misurato, emulatore] |
| Video girato in verticale dal telefono (rotazione scritta nel file) | largo 1080 e alto 1920: le misure sono già quelle giuste [misurato, emulatore] |
| Fotogramma copiato in un canvas, per l'anteprima | sì [misurato, emulatore] |
| `screen.orientation.lock()` della pagina web | non disponibile nella WebView [misurato, emulatore] |
| `setRequestedOrientation` da Java, con la rotazione bloccata | gira in orizzontale; resta girato andando in Home e tornando, senza girare la Home; rimettendolo «libero» torna in verticale [misurato, emulatore] |
| Uscendo con Home mentre si guarda | la WebView mette in pausa da sola, e il punto resta [misurato, emulatore] |
| Mentre si guarda | lo schermo non si spegne, e le altre app che suonano vengono avvisate [misurato, emulatore] |
| Riprese vere del Pixel (H.264, HEVC, HDR), fluidità a 4K, velocità della copia, telefonata | non provati [da provare] |

La copia di oggi (a pezzi, in base64, attraverso la pagina) sul Pixel ci metteva 26 s per 76 MB, e circa 15 stimati dopo la modifica: un video da 1 GB prenderebbe **più di tre minuti**.

## 6. Approcci considerati

### Chi riproduce il file

| Approccio | Pro | Contro | Esito |
|---|---|---|---|
| **A. L'elemento `<video>` della WebView,** con un nostro lettore di file | I comandi sono i nostri, in Vue; uguale nel browser e nei test; audio, pausa e schermo acceso li gestisce già la WebView | Una quarantina di righe di Java per i file oltre 2 GB | **scelto** [builder] |
| B. Media3, come gli audio | Già nell'app | Il video sta fuori dalla pagina: comandi rifatti in Java, o una WebView trasparente sopra il video; niente nel browser. Il suo vantaggio, suonare in sottofondo, qui è escluso dall'utente | scartato |
| C. `<video>` con i file serviti da Capacitor | Nessun Java | Oltre 2 GB non si apre niente: pochi minuti di ripresa in 4K | scartato |

### La rotazione

| Approccio | Esito |
|---|---|
| **`setRequestedOrientation` da un nostro plugin** | **scelto** [builder]: funziona con la rotazione bloccata e vale solo per la nostra app |
| Il blocco della pagina web | scartato: la WebView non ce l'ha |
| Girare il video con il CSS | scartato: barre, gesti e tastiera di Android resterebbero in verticale |

### L'import

| Approccio | Esito |
|---|---|
| **Scelta e copia in Java,** dal file originale alla cartella privata | **scelto** [builder]: non passa dalla pagina, quindi è molto più veloce, si può annullare e sa quanto spazio c'è |
| La copia di oggi, in base64 | scartata per i video: minuti invece di secondi. Resta per PDF, immagini e audio, e nel browser |

## 7. Comportamento

### 7.1 La voce del menù

«Video», sotto Audio. [proposta] L'icona è la **pellicola con il centro chiaro** (`theaters` senza riempimento), scelta tra sette. [utente] Resta così anche nella voce attiva del menù, dove le altre si riempiono: riempita avrebbe il centro scuro. **Cambiata il 2026-12-26** [utente]: quattro angoli e un pallino dentro un cerchio, disegnata in `AppIcon.vue` e uguale anche da attiva; vale ovunque qui sotto si legge `theaters`.

### 7.2 L'elenco

È `MediaList.vue`, come Immagini. Cambia solo:

- **L'anteprima** è un fotogramma del video, nello stesso quadrato da 56 punti. [proposta] Senza anteprima c'è l'icona `theaters`; di un video riservato c'è lo scudo.
- **La riga di supporto** ha anche la durata, come in Audio:

  ```
  ┌────┐  Lezione di laboratorio
  │ ▶  │  ■ Networking · 48:12 · ven 25 dic
  └────┘
  ```

- **Stato vuoto:** «Nessun video», «Importa una lezione o una ripresa: restano solo sul telefono.» Con un filtro: «Nessun video in questa categoria». [proposta]
- **«File mancante»:** il tocco dice «Il file non c'è più. Reimporta il video.»
- **Un tocco apre il lettore e fa partire il video** dal punto in cui si era. [proposta]

### 7.3 Importare

1. Il «+» apre il selettore del telefono limitato ai video, con la scelta multipla.
2. **Uno solo:** si apre il pannello «Nuovo video» con l'anteprima accanto al titolo, nome, categoria e «Riservata», come per le immagini. Solo «Salva» copia il file. [proposta]
   - L'anteprima si ricava dal file originale, prima della copia. Se non si riesce entro 5 secondi il pannello si apre lo stesso, con l'icona, e si riprova sulla copia. [builder]
   - Un file che la WebView rifiuta già dall'originale si ferma qui, prima del pannello e della copia: «Questo video non si può riprodurre.» [builder] Non vale per un originale che arriva da un'altra app un pezzo alla volta, per esempio da un archivio in rete: lì decide la copia. [dalla revisione]
   - Un nome di sole cifre diventa «Video 25 dic, 10:30», come per le immagini.
3. **Più d'uno:** entrano senza pannello, il primo scelto in cima, con un messaggio solo alla fine.
4. **Avanzamento:** «Importazione in corso… 40%», o «2 di 3». **Accanto c'è «Annulla»**, che ferma la copia e ne cancella il pezzo; se erano più d'uno, quelli già entrati restano. [proposta: un video può metterci molto, e da ciò che è in corso si deve poter uscire] Messaggio: «Importazione annullata.» Vale solo per i video.
   - **Se un import di più video si ferma a metà,** annullato o senza spazio, il messaggio dice **quali mancano**, compresi i rifiutati: «Importazione annullata. 1 di 3 importati, mancano «Esercizio 1» e un altro.» Chi legge può star per cancellare gli originali. [builder]
   - Mentre un import è in corso, il «+» di ogni sezione dice «Un'importazione è già in corso.» senza aprire il selettore. L'avanzamento si vede in tutti gli elenchi, come oggi, e «Annulla» con lui. [builder: oggi un secondo import non parte e non dice niente; bastava per secondi, non per minuti]
5. **Si accetta ciò che la WebView sa mostrare.** Lo dice lei, aprendo la **copia**: serve un'immagine larga più di 0, e deve riuscire a spostarsi a metà e a mostrarne un fotogramma. Se dà errore, la copia si cancella e si legge «Questo video non si può riprodurre.» Niente elenco di formati scritto a mano. [builder]
   - **Il controllo aspetta che l'app sia in vista:** una copia lunga può finire a schermo spento. [builder]
   - **Il tempo scaduto non è un rifiuto:** se dopo 15 secondi in vista non c'è risposta, il video resta e si legge «Video importato, ma il controllo non è riuscito: aprilo prima di cancellare l'originale.» [builder]
   - **Una copia tagliata non passa per intera:** se i byte copiati non sono quelli dell'originale l'import non riesce; se la grandezza la dice solo il selettore, il video entra con il messaggio qui sopra. [dalla revisione]
   - Un video senza durata scritta entra: la barra è spenta, come in Audio. [builder]
   - Limite accettato: un MKV con audio AC3 o DTS entra ed è muto. [proposta]
6. **Spazio:** prima di copiare si controlla. Se non basta non si comincia: «Spazio insufficiente: servono 1,8 GB, liberi 900 MB.» [proposta] «Servono» comprende i 200 MB che si lasciano sempre liberi. [builder] Con più video si guarda il totale, prima di cominciare: o ci stanno tutti o non si parte. [builder] Se lo spazio finisce durante la copia, il pezzo si cancella: «Spazio insufficiente.», e con più video anche quali mancano, come al punto 4.
7. **Nessun file orfano:** annullamento ed errori cancellano subito il pezzo. Se l'app viene chiusa a metà la copia si ferma, anche quando un audio la tiene viva in sottofondo; il pezzo lo cancella la pulizia che gira aprendo un elenco qualunque, come oggi.
8. Uscendo dalla schermata la copia continua, come in Immagini. Uscendo dall'app può fermarsi, e riprende al ritorno. [builder]

L'originale nella galleria non si tocca. Finché non lo si cancella, il video occupa il doppio. [utente: lo sa]

### 7.4 Il lettore

```
┌──────────────────────────────┐
│ ←                            │
│┌────────────────────────────┐│
││                            ││
││          (video)           ││
││                         ⛶  ││
│└────────────────────────────┘│
│                              │
│  Lezione di laboratorio      │
│  ■ Networking                │
│  ━━━━━●───────────────────   │
│  5:20                 48:12  │
│                              │
│   1×                    ↺2   │
│       ↺10   ( ⏸ )   30↻      │
└──────────────────────────────┘
```

- **Sempre in verticale,** anche girando il telefono. [proposta] Così uscendo dallo schermo intero si torna sempre in verticale, come chiesto, e non serve un secondo disegno in orizzontale. Lasciando il lettore, l'app torna a seguire il telefono.
- **Il video** riempie la larghezza. Uno verticale è alto al massimo metà schermo, con il nero ai lati, così i comandi restano visibili. [proposta]
- **Un tocco sul video** lo ferma o lo fa ripartire. [proposta]
- **Tenendo premuto sul video** mentre va, si va a **2×** finché il dito non si alza, come su YouTube; poi torna la velocità di prima. [utente] Vale anche a schermo intero, dove intanto i comandi spariscono. In alto si legge «2× ⏩». [proposta]
  - Parte dopo 450 ms, come le altre pressioni lunghe, con una breve vibrazione. Alzare il dito non conta come un tocco: il video non si ferma. [builder]
  - Non cambia la velocità ricordata, e chiude un «Riascolta piano» in corso. Finisce anche se il video si ferma o si esce dall'app. Con il video in pausa non fa niente. [builder]
- **Comandi:** play grande al centro, indietro di 10 secondi a sinistra e avanti di 30 a destra; sopra, la velocità e la freccia con il 2, negli stessi posti di Audio. [proposta]
- **La barra** è quella di Audio, ma mentre il dito trascina il video mostra già quel punto. [proposta]
- **La velocità** è lo stesso controllo di Audio: un tocco per il giro, tenuto premuto si trascina, **da 0,5× a 2×**. [proposta: la chat principale aveva detto da 0,75×, ma «come in Audio» oggi parte da 0,5×] Ogni video ricorda la sua. [proposta]
- **La freccia con il 2** è «Riascolta piano», come in Audio: torna indietro di 2 secondi, li ripete a 0,5× e poi riprende la velocità di prima. [utente]
- **`fullscreen`,** quattro angoli, sul video in basso a destra. [utente: l'icona]
- **Alla fine si ferma** sull'ultimo fotogramma. Play diventa «Ricomincia», e riaprendolo un altro giorno parte dall'inizio.
- **Indietro** chiude il lettore e ferma il video, tenendo il punto.
- **La barretta dell'audio** nel lettore dei video non c'è: ci sarebbero due Play. Se un audio era caricato, torna uscendo, in pausa. [proposta]

### 7.5 Lo schermo intero

```
┌────────────────────────────────────────────────────────┐
│ Lezione di laboratorio                                 │
│                                                        │
│               ↺10      ( ⏸ )      30↻                  │
│                                                        │
│  5:20 ━━━━━●─────────────────────────────────── 48:12  │
│  1×   ↺2                                            ⛶  │
└────────────────────────────────────────────────────────┘
```

- **Largo o alto:** un video più largo che alto gira in orizzontale, dal lato in cui si tiene il telefono. Uno più alto che largo, o quadrato, resta in verticale. [utente; proposta: il quadrato]
- **Il video ci sta tutto,** con il nero attorno; niente ritagli. [proposta]
- **Gli stessi comandi del lettore,** bianchi sopra il video, su un velo scuro. Spariscono dopo 2,5 secondi mentre il video va, e un tocco li fa tornare o sparire. In pausa, alla fine e mentre si trascina restano. [proposta]
- **Spariti non ricevono tocchi:** il primo tocco li riporta e basta.
- **Si esce** con `fullscreen_exit` in basso a destra, o con Indietro: **si torna al lettore,** non all'elenco, e il video continua. [proposta]
- **L'orientamento torna normale in ogni caso** [builder]: non lo rimette chi preme un pulsante, ma segue la schermata che c'è. Schermo intero largo → orizzontale; lettore → verticale; nessuno dei due → libero. Vale quindi per il pulsante, Indietro, la chiusura di un riservato e un errore.
- Andando in un'altra app e tornando si è ancora a schermo intero, girati come prima.

### 7.6 Uscire dall'app, e gli altri suoni

- **Uscendo dall'app** (Home, un'altra app, schermo spento) il video va in pausa e il punto si salva. [utente]
- **Al ritorno resta fermo** sul punto, finché non si tocca Play: così non parte un suono all'improvviso. [utente]
- **Se parte un video mentre suona un audio,** l'audio va in pausa. [proposta] Non riparte da solo.
- **Se si fa ripartire l'audio** dalla notifica o dalle cuffie mentre si guarda, il video va in pausa: mai due insieme. [builder]
- **Il tasto delle cuffie** mentre si guarda, con l'app in vista, ferma o fa ripartire il video, anche se c'è un audio caricato: non deve far partire l'audio. Senza un audio caricato il tasto non comanda niente, perché il video non ha comandi fuori dall'app. [builder, da provare]
- **Staccando le cuffie il video si ferma,** come l'audio: non deve finire all'improvviso dall'altoparlante. Lo sente `VideoPlugin`. [builder]
- **Telefonata, o un'altra app che suona:** il video si ferma. Se riparte da solo lo decide la WebView; il pulsante mostra sempre com'è davvero. [builder, da provare]
- **Niente comandi fuori dall'app:** nessuna notifica e niente nella schermata di blocco.

### 7.7 «Riservata»

Valgono le regole comuni (`2026-12-25-riservata-media-design.md` §7), con queste precisazioni:

- L'anteprima di un video riservato non esce dal database per l'elenco, come per le immagini.
- **Lettore e schermo intero protetti:** niente screenshot, anteprima coperta tra le app recenti.
- **Dopo più di un minuto fuori dall'app** il lettore è chiuso, anche a schermo intero, e si è nell'elenco, che segue il telefono come sempre. Il punto è salvo.
- Il punto raggiunto e la durata restano in chiaro, come il nome.

### 7.8 Rinominare, eliminare, Cestino e backup

- **Pressione lunga** → «Modifica video»: anteprima accanto al titolo, nome, categoria, «Riservata», «Elimina». Snackbar «Video eliminato» con «Annulla».
- **Nel Cestino:** icona `theaters`, etichetta «Video». Il file vero si cancella solo quando il Cestino lo svuota: fino ad allora lo spazio resta occupato.
- **Backup JSON:** scheda e anteprima, non il file.

## 8. Dati

- **`VideoDocument`**, quarta forma dell'unione `Document`, con `kind: 'video'`:

  | Campo | Cosa contiene |
  |---|---|
  | `thumb` | l'anteprima come `data:` URL, o `null` |
  | `durationMs` | la durata letta all'import, o `null` |
  | `lastPositionMs` | il punto raggiunto; 0 all'inizio e quando finisce |
  | `speed` | la velocità scelta; parte da 1 |

- **Database:** resta alla versione **6**. Tabella e indice `kind` ci sono già, e nessuna scheda o categoria esistente cambia. Un test apre un database 6 con dati e controlla che restino identici.
- **Categorie:** `CategoryKind` riceve `'video'` insieme al tipo del documento. L'elenco parte vuoto: le vecchie categorie condivise non si copiano in Video. [proposta]
- **Backup:** `SCHEMA_VERSION` **9**, così un'app vecchia rifiuta un backup con i video. Da 1 a 8 si leggono ancora.
- **I file:** `documents/<id>.<estensione>`, con l'estensione ridotta come per gli audio, o `video` se manca.
- **Il punto si salva** a ogni pausa, salto, fine e uscita, e ogni 10 secondi mentre si guarda. Il video va solo con la pagina visibile, quindi basta il database: niente archivio in Java come per Audio. [builder]
- **Niente si scrive prima che il video sia pronto:** uno che non si apre non deve azzerare il punto.

## 9. Architettura

- **Android** (`android/app/src/main/java/com/sessiontracker/app/`):
  - `VideoPlugin.java`, nuovo: sceglie i video, li copia su un thread a parte con avanzamento e annullamento, controlla lo spazio, cambia l'orientamento, avvisa se si staccano le cuffie; quando l'app si chiude ferma la copia;
  - `AudioService.java`: il tasto delle cuffie passa al video mentre il suo lettore è aperto;
  - `VideoFiles.java`, nuovo: il `BridgeWebViewClient` che risponde a `/_video_/…` leggendo la fetta giusta anche oltre 2 GB, e lascia tutto il resto a Capacitor. Serve solo file della cartella `documents/`, per nome, e gli originali appena scelti;
  - i due trucchi della prova, da non togliere: `available()` risponde 0 finché non si è saltato al punto chiesto, e ogni salto è al massimo di 1 GB, perché la WebView tiene quei numeri in 32 bit. [misurato, emulatore]
  - Nessuna libreria nuova e nessun permesso nuovo.
- **`src/core/`:** il tipo in `model.ts`; `video.ts`, nuovo, con funzioni pure: largo o alto, salti dentro i limiti, dove prendere il fotogramma (a 1 secondo, o a metà se dura meno di 2), grandezze scritte («1,8 GB»). Il ritaglio, le durate e le velocità sono quelli che ci sono già.
- **`src/platform/`:**
  - `videos.ts`, nuovo: scelta, copia, indirizzo per `<video>`, controllo con durata e anteprima. Nel browser usa `<input type="file">` e la copia di oggi;
  - `orientation.ts`, nuovo: `'landscape' | 'portrait' | 'free'`; nel browser non fa niente.
- **`src/ui/`:**
  - `screens/VideoScreen.vue`, l'elenco, e `screens/VideoPlayerScreen.vue`, il lettore;
  - i livelli `video` (voce del menù), `watch` (il lettore) e `watchFull` (lo schermo intero). `watchFull` non è una schermata: è lo stesso lettore, con lo stesso elemento `<video>`, che cambia aspetto senza interrompersi. Essendo un livello, Indietro lo chiude da solo;
  - `components/VideoControls.vue`, i comandi, usati nei due aspetti;
  - `mediaImport.ts`: la copia non è più per forza un `File`; ogni tipo dice come si copia. PDF, immagini e audio non cambiano;
  - `MediaList.vue`: «Annulla» accanto all'avanzamento, quando l'import si può annullare;
  - `MediaThumb.vue`: l'icona di riserva cambia con il tipo.
- **Documenti:** `README.md` delle cartelle, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, gli indici, `TODO-v1.1.md`.

## 10. Test

- **Unit test:** le funzioni di `video.ts`; `documents('video')` separato dagli altri e senza anteprima se riservato; categorie di Video separate; database 6 invariato; backup da 1 a 8 letti, 9 completo; Cestino e file orfani con un video.
- **Interfaccia:**
  - voce nel menù, elenco, anteprima, durata, filtri, stati vuoti, «File mancante»;
  - import di uno e di più; annullato dal pannello e durante la copia, con i nomi di chi manca; rifiutato dall'originale e dalla copia; controllo scaduto o con l'app non in vista; spazio insufficiente prima e durante; anteprima non riuscita; «+» con un import già in corso; nessun file rimasto in ogni caso;
  - lettore: partenza dal punto, salti ai due estremi, barra, velocità ricordata, 2× tenendo premuto e ritorno a quella di prima in ogni modo di finire, fine e «Ricomincia», punto salvato in ogni caso, file che non si apre;
  - schermo intero: comandi che spariscono, tornano e restano in pausa; il tocco su comandi spariti; uscita dal pulsante e da Indietro;
  - **orientamento:** per ogni modo di uscire, l'ultima richiesta è quella giusta;
  - uscita dall'app e ritorno; cuffie staccate; audio che suona, in tutti e due i sensi; riservato oltre il minuto, anche a schermo intero.
- **I test delle altre sezioni restano verdi senza cambiare quello che si aspettano;** può cambiare il numero dello schema del backup.
- **Il Java non ha test automatici:** si prova sul telefono.
- **Sul telefono:** le righe [da provare] del §5; una ripresa vera di più di 2 GB; import annullato e tempo per 1 GB; rotazione bloccata e libera, uscendo con il pulsante, con Indietro e dopo un'altra app; telefonata; cuffie staccate, e il loro tasto con e senza un audio caricato; app chiusa durante una copia; aggiornamento con i dati già presenti; crescita dell'APK.

## 11. Lasciato al builder

- Come dividere tra `VideoPlayerScreen.vue` e `VideoControls.vue`.
- Se sul Pixel spostarsi mentre si trascina va a scatti: aggiornare il video meno spesso, o solo al rilascio.
- Il tempo di attesa dell'anteprima.

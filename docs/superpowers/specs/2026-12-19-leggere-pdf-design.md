# SessionTracker 1.1 — Leggere (i PDF)

- Data: 2026-12-19
- Stato: **approvata** dall'utente il 2026-12-19, dopo aver provato il mockup
- Parte da: `main` a `47b7dd3`, cioè la v1 più note, categorie con forma e colore, icone e la 1.1 prima parte (`2026-12-19-categorie-speciali-avvisi-design.md`). Questo documento estende quelle spec; dove non concordano, vale questo.
- Versione 1.1, seconda parte. Immagini, Audio, Video e il backup dei file pesanti avranno spec proprie, ma **le categorie dei media si decidono qui** (§7.8), perché sono condivise.
- Legenda: **[utente]** = deciso dall'utente · **[proposta]** = proposta del progettista, accettata dall'utente · **[misurato]** = deciso in base a una prova sul Pixel 8a · **[dal mockup]** = corretto dopo aver provato `mockup/leggere.html` · **[builder]** = scelta lasciata a chi costruisce
- Mockup cliccabile: `mockup/leggere.html`. Non apre PDF veri (le pagine sono disegnate in CSS), ma riproduce l'elenco, il lettore, lo schermo intero e il gesto.

## 1. Intento

L'utente vuole **leggere i suoi PDF dentro l'app**, senza passare da un'altra applicazione: li importa dal telefono, li tiene divisi per categoria e li legge, con uno schermo intero che mostra una pagina alla volta e si gira con il dito come un libro. [utente]

A cosa serve: rileggere slide e dispense di studio sul telefono, tra una task e l'altra. [proposta: è la lettura del progettista, non confermata a parole dall'utente]

## 2. Obiettivi

1. Una voce nuova **«Leggere»** nel menù, **sopra Esporta**, separata da un divisore. [utente]
2. Un **elenco dei PDF** importati, con il **«+» in basso a destra**, come per note e task, che importa un PDF dal telefono. [utente]
3. I PDF si **dividono per categorie**, come le note. [utente]
4. **Fuori dallo schermo intero** il PDF si legge **scorrendo**, con le pagine una sotto l'altra. [utente]
5. **Schermo intero**: copre tutto, **una pagina alla volta**. Ci si entra con **⛶** e si esce con un **pulsantino in basso a destra**, che diventa invisibile se non tocchi lo schermo. [utente]
6. **Si gira pagina trascinando dentro la pagina**, con una **freccia che segue il dito** come nel gesto Indietro del Pixel. Dalla metà destra verso sinistra = pagina dopo. [utente; il punto di partenza dentro la pagina è **misurato**, §6]
7. Tutto **offline**: PDF.js è incluso nell'APK, nessuna rete.

## 3. Non-obiettivi

- **Immagini, Audio e Video**: parti successive della 1.1. Qui si costruisce solo la lista di categorie che condivideranno (§7.8).
- **Backup dei file pesanti**: parte successiva della 1.1. Il backup JSON di oggi **non** conterrà i PDF (§8).
- **Annotazioni, evidenziazioni, firma, modifica del PDF.**
- **Ricerca nel testo del PDF.** PDF.js la renderebbe possibile, ma l'utente non l'ha chiesta; si potrà aggiungere dopo senza rifare nulla.
- **Aprire un PDF da fuori l'app** («Condividi con → SessionTracker»). Non chiesto.
- **Un menù di opzioni che si apre da sinistra** dentro lo schermo intero. L'utente lo aveva accennato nel brainstorming precedente, poi ha chiesto il pulsantino al suo posto. Messo da parte. [utente]
- **L'export in PDF** (schermata Esporta, `jspdf`) non cambia e resta separato: è un'altra cosa.

## 4. Anti-obiettivi (fallimento anche se tutto funziona)

- **Un PDF importato non si apre più** perché Android ha revocato l'accesso al file originale, o perché l'utente l'ha spostato o cancellato dal telefono.
- **Il gesto per girare pagina fa tornare indietro o uscire dall'app.** È il rischio misurato in §6: il gesto dal bordo viene rubato da Android circa una volta su cinque.
- **Si resta chiusi nello schermo intero.** A schermo intero l'Indietro di Android è disattivato: se il pulsantino non si trova, non si esce.
- **L'app si apre più lenta** perché carica PDF.js anche quando non serve.
- **Il backup JSON diventa enorme** perché ci finiscono dentro i PDF.

## 5. Vincoli

Valgono quelli delle spec precedenti:
- tutto offline, nessuna chiamata di rete;
- nessun codice di terzi che veda i dati;
- interfaccia in italiano;
- commento iniziale in ogni file e un `README.md` per cartella;
- telefono di prova: Pixel 8a con Android 17; minimo Android 8.0 (Capacitor 9).

In più:
- **PDF.js aggiunge circa 1,7 MB** all'APK (`pdf.min.mjs` 463 KB + `pdf.worker.min.mjs` 1242 KB), più circa 570 KB di caratteri di scorta per i PDF che non si portano dietro i propri. Misurato sul pacchetto `pdfjs-dist` 6.5.438. [utente: accettato]
- **A schermo intero Android disattiva i gesti Indietro e Home** finché le barre di sistema sono nascoste. L'uscita deve quindi essere un comando dell'app.
- **Nessun plugin Java nuovo.** `SystemBars.hide()` e `SystemBars.show()` sono già in `@capacitor/core`, che l'app usa per `setStyle`. Verificato nei tipi installati (`core-plugins.d.ts`).
- **Ruotare il telefono non ricrea la WebView:** `MainActivity` dichiara già `android:configChanges="orientation|…"`, quindi lo stato del lettore (pagina, zoom) sopravvive alla rotazione senza codice in più. Verificato nel manifest. [dalla revisione]

## 6. Approcci considerati

### Come si disegna la pagina

| Approccio | Pro | Contro | Esito |
|---|---|---|---|
| **PDF.js incluso** | Nessun codice Java nuovo; zoom, testo e (in futuro) ricerca già pronti; funziona identico nel browser, quindi `npm run dev` continua a servire; lo mantiene Mozilla | +1,7 MB nell'APK; su file molto pesanti disegna più lento del nativo | **scelto** [utente] |
| `PdfRenderer` di Android, con un plugin Java | Zero MB aggiunti, è già nel telefono, veloce | Un quarto plugin Java da mantenere; niente testo selezionabile; zoom da costruire a mano; nel browser non esiste, serve un ripiego per `npm run dev` | scartato |
| Passare il PDF al visualizzatore di Android (Intent) | Lavoro quasi nullo | Si esce dall'app: si perdono schermo intero, gesto e pagina ricordata, cioè tutto ciò che l'utente ha chiesto | scartato |

Il criterio: l'app scrive Java **solo dove Android non lascia alternative**. I tre plugin esistenti sono tutti così (colore dinamico, impronta, canale degli avvisi). Disegnare un PDF non è uno di quei casi.

### Come si gira pagina a schermo intero

Provato sul Pixel 8a con un APK da buttare (branch `spike/gesto-dal-bordo`), in verticale. Prima un controllo: un gesto dal bordo in modalità normale è stato intercettato da Android (`sinistro x=1 → 0px rubato`), quindi le misure valgono.

| Approccio | Gesti arrivati interi | Rubati da Android | Esito |
|---|---|---|---|
| **Il dito parte dentro la pagina** (68px dal bordo) | **8** | **0** | **scelto** [misurato] |
| Il dito parte dal bordo | 4 | 1 | scartato |
| Il dito parte dal bordo, con le zone riservate accese | 4 | 1 | scartato |

**Perché le zone riservate non servono.** Android le ha accettate per intero — 525px, cioè i 200dp massimi documentati (`mSystemGestureExclusion=SkRegion((0,937,126,1462)(954,937,1080,1462))`) — e il risultato è rimasto identico. Quando le barre di sistema sono momentaneamente visibili, Android si riprende il gesto dal bordo **e ignora le zone riservate**. Ed è un circolo vizioso: il trascinamento dal bordo è proprio ciò che fa ricomparire le barre.

Una volta su cinque la pagina si girerebbe a metà e tornerebbe indietro, o si uscirebbe dal lettore. Per un lettore non è accettabile.

### Come si legge fuori dallo schermo intero

| Approccio | Esito |
|---|---|
| **Scorrimento verticale, pagine una sotto l'altra** | **scelto** [utente] |
| Sempre una pagina alla volta | scartato: per una dispensa lunga è più lento, e lo schermo intero c'è già quando serve leggere davvero |

### Dove stanno i file importati

| Approccio | Esito |
|---|---|
| **Copia nella cartella privata dell'app** | **scelto** [proposta]: Android non può revocarla, e il PDF resta anche se l'originale viene spostato o cancellato. Costa il doppio di spazio |
| Riferimento al file del telefono (permesso persistente SAF) | scartato: Android può revocare il permesso, e il PDF sparirebbe dall'elenco |

## 7. Comportamento

### 7.1 La voce del menù

- **«Leggere»** sta **sopra Esporta**, in un gruppo suo che ospiterà poi Immagini, Audio e Video. [utente]
- **Due divisori, uno sopra e uno sotto:** il gruppo nuovo resta staccato sia dalle voci principali (Giornata, Più avanti, Note, Archivio) sia da Esporta. [utente, dal mockup]

  ```
  Giornata · Più avanti · Note · Archivio
  ────────────────────────────────────────
  Leggere          (poi Immagini, Audio, Video)
  ────────────────────────────────────────
  Esporta
                   …
  Impostazioni
  ```

  Il divisore che oggi sta sopra Esporta non si sposta: se ne aggiunge uno sopra Leggere.
- Icona: `menu_book` di Material Symbols. [proposta; le icone di Immagini, Audio e Video si decidono con le loro spec]

### 7.2 L'elenco dei PDF

- Stessa forma della schermata Note: barra in alto con Indietro e il titolo «Leggere», fila dei chip di filtro, elenco, «+» in basso a destra.
- **I chip** filtrano per categoria: «Tutti» e poi le categorie dei media (§7.8). Nessun chip speciale.
- **Ogni riga** mostra:
  - il nome del PDF (il nome del file, senza `.pdf`);
  - sotto, il segno e il nome della categoria, se c'è, poi il numero di pagine e la data di import.

  ```
  Reti — lezione 4
  ■ Networking · 32 pagine · mer 17 dic
  ```

- **Ordine:** dal più recente importato. [proposta]
- **Stato vuoto:** «Nessun PDF» con il testo «Importa una dispensa o delle slide: restano solo sul telefono.» Con un filtro attivo: «Nessun PDF in questa categoria», come le Note. [proposta]
- **Un tocco** apre il lettore.
- **Una pressione lunga** sulla riga apre un pannello con «Rinomina», «Categoria» ed «Elimina», come per i chip delle categorie. Nessun altro comando nella riga. [utente]

  Nel mockup era stato aggiunto un **⋮** in fondo a ogni riga, perché la pressione lunga non funzionava e sembrava che non ci fosse modo di eliminare un PDF. L'utente ha deciso: **se la pressione lunga funziona, il ⋮ non serve**, ed è stato tolto. Vale anche per una riga «File mancante», che non si apre: la pressione lunga funziona lo stesso.
- **La pressione lunga non si annulla su `pointercancel`.** [builder, dal mockup]

  Il browser manda `pointercancel` appena sospetta che stia iniziando un trascinamento, e nel mockup questo faceva fallire quasi sempre la pressione lunga. Va annullata solo quando il dito **si sposta davvero** (più di una decina di px) o quando **la lista scorre**. Serve anche `preventDefault` su `contextmenu`, o su Android compare il menù del browser.
- **«File mancante».** All'apertura della schermata l'app legge **una volta sola** l'elenco dei file nella cartella privata e segna le righe che non ne hanno più uno (succede dopo l'import di un backup, §8). Non a ogni ridisegno: `useLiveQuery` rilegge spesso e un controllo sul filesystem per riga costerebbe troppo. Una riga così non si apre e si può solo eliminare; per riavere quel PDF lo si reimporta come nuovo. Riagganciare un file a una scheda esistente è fuori da questa versione. [proposta del progettista, dalla revisione]

### 7.3 Importare

- **Il «+»** apre il selettore file di Android, limitato ai PDF. [utente: il «+»; proposta: il selettore]
- Il file scelto viene **copiato nella cartella privata dell'app**. L'originale sul telefono non viene toccato.
- **La copia va a pezzi, non tutta in memoria.** Si legge il file a fette (`File.slice`) e si scrive con `Filesystem.appendFile`. [proposta del progettista, dalla revisione]
  La strada che l'app usa oggi per l'export (`platform/files.ts`) converte tutto il file in base64 in un colpo solo: tiene in memoria circa 2,5 volte il file e su una dispensa scannerizzata pesante farebbe fuori la WebView. A pezzi è un po' più lento, ma **non c'è nessun limite di dimensione** da imporre all'utente, e resta tutto codice nostro: nessuna libreria di terzi che veda i file, nessun plugin Java nuovo.
- **Durante la copia** la schermata mostra «Importazione in corso…» con l'avanzamento. Un PDF pesante può metterci qualche secondo e l'utente deve vederlo. [proposta del progettista, dalla revisione]
- **Con un filtro attivo, il PDF importato entra in quella categoria**, come già succede per le note. [proposta]
- **Il nome** di partenza è quello del file, senza estensione; si cambia con «Rinomina».
- **Se il file non è un PDF valido** o la copia non riesce, una snackbar: «Importazione non riuscita.» Niente record a metà. [proposta]
- **Se il PDF è protetto da password, si rifiuta,** con un messaggio suo: «Questo PDF è protetto da password.» Un PDF cifrato è un file valido, quindi «Importazione non riuscita» sarebbe fuorviante. Aprirlo chiedendo la password è possibile con PDF.js, ma vorrebbe dire un dialog all'import e un altro a ogni riapertura: fuori da questa versione. [proposta del progettista, dalla revisione]
- **Due PDF con lo stesso nome** convivono: il nome è un'etichetta, non una chiave. [proposta]

### 7.4 Il lettore, fuori dallo schermo intero

- Barra in alto: **Indietro**, il nome del PDF, e a destra il pulsante dello **schermo intero**.
- **L'icona è quella a quattro angoli** (`fullscreen` di Material Symbols, e `fullscreen_exit` per tornare indietro), come nei lettori video, **non le due frecce oblique** (`open_in_full` / `close_fullscreen`), che all'utente non piacciono. [utente, dal mockup]
- Sotto, le pagine **una sotto l'altra**, che si scorrono verticalmente. [utente]
- **Lo zoom con due dita** c'è. [proposta; builder: PDF.js lo rende possibile, decidere come]
- **Il lettore riapre il PDF alla pagina in cui eri.** [proposta]

### 7.5 Schermo intero

- Il **pulsante dello schermo intero** nasconde le barre di sistema (`SystemBars.hide()`) e mostra **una pagina alla volta**, al massimo ingrandimento che ci sta. [utente]
- **In basso a destra un pulsantino** (`fullscreen_exit`) riporta allo schermo normale. Accanto, il numero di pagina («4 / 32»). [utente: il pulsantino; proposta: il numero]
- **I comandi spariscono** dopo qualche secondo senza tocchi e **tornano a un tocco** sulla pagina. [proposta]
- **Mentre sono spariti non ricevono tocchi:** il primo tocco li riaccende e basta. Altrimenti un tocco in basso a destra, dove il pulsantino è invisibile, farebbe uscire dallo schermo intero per sbaglio. [proposta del progettista, dal mockup]
- **Girando il telefono, si vede sempre la pagina intera.** Il lettore non blocca l'orientamento: segue l'impostazione del telefono, come l'utente si aspetta. In orizzontale una slide (che è larga) diventa grande, ed è il motivo per cui si gira il telefono; una pagina A4 diventa piccola, e allora si resta in verticale o si ingrandisce con due dita. [utente]

  Scartata l'alternativa «in orizzontale si adatta alla larghezza e dentro la pagina si scorre»: leggerebbe meglio un A4 girato, ma lo scorrimento verticale con un dito finirebbe a litigare con il trascinamento che gira pagina (§7.6), cioè con la parte più delicata di tutta la funzione.

  **Cambiato il 2026-12-20, su richiesta dell'utente dopo averlo visto sul telefono: vale l'alternativa che era stata scartata.** [utente] La pagina **riempie la larghezza** dello schermo, senza bande nere ai lati; se così viene più alta dello schermo, **dentro si scorre**. Girando il telefono per leggere meglio, una pagina rimpicciolita per starci tutta è proprio ciò che non si vuole.

  Conseguenza da sapere: in orizzontale, su un Pixel 8a (914×411 punti), a tutta larghezza **anche una slide 16:9 esce dallo schermo in altezza** (514 punti contro 411), non solo un A4 (1293). In verticale invece non cambia niente: un'A4 a tutta larghezza viene alta 582 su 914 e ci sta.

  **Resta una pagina alla volta,** anche quando ne starebbero più d'una. In verticale una slide 16:9 riempie la larghezza ed è alta un quarto dello schermo: il resto è nero. L'alternativa — mostrare tutte le pagine intere che ci stanno, cioè tre slide una sotto l'altra in verticale e nulla di diverso per gli A4 — è stata **considerata e scartata dall'utente** il 2026-12-20: «per le slide resta una alla volta, siccome sono in formato diverso e non c'è nulla da fare». Per leggere una slide in grande si gira il telefono, dove riempie lo schermo. [utente]

  **Il conflitto tra i due gesti è risolto, non aggirato:** si decide dalla **direzione del dito**, con lo stesso criterio che la Giornata usa già per cambiare giorno (`ui/useDaySwipe.ts`, `|dx| > 1,2·|dy|`). Dopo 8 px di movimento il gesto è deciso una volta per tutte: prevalentemente di lato gira pagina, prevalentemente in su e in giù scorre dentro la pagina. Finché non è deciso il puntatore non si cattura, così lo scorrimento resta al browser. Non cambiano né la soglia di un terzo né la partenza dentro la pagina. [proposta del progettista]
- **Lo zoom con due dita c'è anche a schermo intero.** [proposta]
  - **A pagina non ingrandita** un dito gira pagina (§7.6).
  - **A pagina ingrandita** un dito sposta la pagina, e non la gira.
  - **Mentre la pagina è ingrandita compare «Riduci», in basso a sinistra, e non sparisce mai.** Rimette l'ingrandimento a posto. Restano anche il doppio tocco e il pizzicare all'indietro. [proposta del progettista, dal mockup]

    Provando il mockup si restava bloccati dentro l'ingrandimento: l'unico modo di uscirne era un doppio tocco, che nessuno vede. La regola generale che ne esce: **da uno stato in cui si entra si deve poter uscire con un comando visibile**, non solo con un gesto.
  - Cambiando pagina l'ingrandimento torna a posto. [builder: se dia fastidio su una dispensa letta tutta ingrandita, si valuta di conservarlo]
- **Perché il pulsantino è necessario:** a schermo intero Android disattiva il gesto Indietro finché le barre sono nascoste. Senza il pulsantino non si uscirebbe. [misurato]
- **Uscendo**, le barre tornano (`SystemBars.show()`) e si resta sulla stessa pagina.
- **Per tornare a quella pagina si scorre solo l'elenco delle pagine,** non con `scrollIntoView`. [builder, dal mockup]

  `scrollIntoView` scorre anche i contenitori sopra: nel mockup usciva dallo schermo intero e si portava via la barra in alto, con la freccia Indietro, che finiva a −64px. Si imposta direttamente lo `scrollTop` del contenitore delle pagine.

### 7.6 Girare pagina

- **Il dito parte dentro la pagina**, non dal bordo. [misurato, §6]
- Mentre trascini, **una freccia compare al bordo e segue il dito**, come nel gesto Indietro del Pixel. [utente]
- **Dalla metà destra verso sinistra = pagina dopo.** Dalla metà sinistra verso destra = pagina prima. Come girare il foglio di un libro: prendi la pagina a destra e la tiri verso sinistra. [utente]

  ```
  Pagina DOPO (avanti)          Pagina PRIMA (indietro)
  ┌──────────────────┐          ┌──────────────────┐
  │   pagina 4    ←● │          │ ●→   pagina 4    │
  └──────────────────┘          └──────────────────┘
   parte a destra                parte a sinistra
   e va verso sinistra           e va verso destra
  ```

- **Comanda la direzione, non la metà di partenza.** Trascinare verso sinistra porta sempre alla pagina dopo, verso destra sempre a quella prima, da qualunque punto della pagina si parta. La metà di partenza decide soltanto da quale bordo esce la freccia. [proposta del progettista, dalla revisione]

  Serviva una regola per i due casi che «dalla metà destra verso sinistra» non copre: partire a sinistra e andare a sinistra, partire a destra e andare a destra. L'altra regola possibile — «non succede niente» — farebbe sembrare l'app rotta a chi appoggia il dito dalla parte sbagliata, che è l'errore più facile da fare. La metafora del libro resta: il movimento del dito è quello che gira il foglio.
- **Soglia:** oltre un terzo della larghezza la pagina cambia; sotto, torna indietro con un'animazione. [proposta; builder: il valore esatto, prendendo spunto da `useDaySwipe.ts`, che usa 56px per cambiare giorno]

  **Cambiato il 2026-12-23, dopo la prova sul telefono:** la soglia è **un quinto** della larghezza; un terzo costringeva a trascinare troppo. [utente] In più un **colpetto veloce** gira pagina anche se è più corto: almeno 30 px, a 0,3 px al millisecondo. Trascinando piano sotto la soglia la pagina torna indietro, come prima. [proposta del progettista: il colpetto]
- **La fascia esterna di circa 24px per lato non riceve il gesto**: lì il dito appartiene ad Android. [misurato]
- **Il puntatore va catturato** (`setPointerCapture`) appena comincia il trascinamento, come già fa `useDaySwipe.ts`. [builder, dal mockup]

  Senza, se il dito (o il mouse) esce dalla pagina prima di staccarsi, il rilascio non arriva: il gesto resta a metà e la pagina non cambia né torna al suo posto. Nel mockup succedeva quasi sempre col mouse.
- **Alla prima e all'ultima pagina** il trascinamento si muove e torna indietro, senza cambiare pagina. [proposta]
- **Lo zoom con due dita** ha la precedenza sul trascinamento: due dita sullo schermo annullano un trascinamento cominciato. E con la pagina ingrandita il trascinamento con un dito sposta la pagina invece di girarla (§7.5). [proposta]

### 7.7 Rinominare, cambiare categoria, eliminare

- **Rinomina** e **Categoria** dal pannello della pressione lunga.
- **Elimina** manda il PDF **nel Cestino**, come tutto il resto, con «Annulla» nella snackbar. [proposta]
- **Il file vero viene cancellato solo quando il Cestino lo svuota** (dopo 30 giorni, o con «Svuota Cestino»). Finché è nel Cestino si può ripristinare e si riapre. [proposta]
- Nel Cestino la riga mostra il nome del PDF.

### 7.8 Le categorie dei media

- **Una sola lista condivisa** da PDF, immagini, audio e video, separata da quelle delle task e delle note. «Matematica» vale sia per una dispensa sia per uno screenshot, e quattro elenchi da tenere allineati sarebbero una seccatura. [proposta]
- Funzionano **come le altre**: nome, colore, forma, si creano con «Nuova» e si modificano o eliminano tenendo premuto il chip.
- **Si creano dal pannello di un PDF, non dalla fila dei filtri:** pressione lunga su un PDF → «Categoria» → «Nuova». È lo stesso `CategoryChips.vue` dei pannelli della task e della nota. La fila in cima alla schermata **filtra e basta**, come quella delle Note, dove la pressione lunga non fa niente. [proposta del progettista, dalla revisione]

  Conseguenza voluta: finché non hai importato nessun PDF non puoi creare una categoria dei media. Va bene — una categoria senza niente dentro non servirebbe a nulla, e l'ordine naturale è importare e poi mettere in ordine.
- **Nessuna categoria predefinita**: l'elenco parte vuoto e lo riempie l'utente. [proposta]
- **Eliminando una categoria**, i PDF che ce l'avevano restano senza categoria, come già succede per note e task.

## 8. Dati

- **Tabella nuova `documents`:**

  | Campo | Cosa contiene |
  |---|---|
  | `id`, `createdAt`, `updatedAt`, `deletedAt` | come tutti i record (`Stamped`) |
  | `kind` | `'pdf'`, per quando arriveranno immagini, audio e video |
  | `name` | il nome mostrato, di partenza il nome del file senza estensione |
  | `fileName` | il nome del file nella cartella privata, ricavato dall'`id` |
  | `size` | byte, per mostrare quanto occupa |
  | `pageCount` | numero di pagine, letto all'import |
  | `lastPage` | la pagina in cui si era (§7.4) |
  | `categoryId` | una categoria dei media, o `null` |

  Indici: `id, createdAt, categoryId, kind`.
- **`CategoryKind`** diventa `'task' | 'note' | 'media'`.
- **Database:** versione **4** di Dexie. L'aggiornamento crea la tabella `documents`, vuota; le categorie esistenti non cambiano (hanno già il loro `kind`).
- **Backup JSON:** `SCHEMA_VERSION` **4**. `parseBackup` accetta 1, 2, 3 e 4; i backup più vecchi ricevono `documents: []`.
- **Il backup contiene le schede dei PDF, non i file.** Importando un backup su un altro telefono i PDF compaiono nell'elenco ma **non si aprono**: la riga lo dice («File mancante») e si può solo eliminarla o reimportare il PDF. Il trasporto dei file è la parte successiva della 1.1. [proposta]
- **I file** stanno in `Directory.Data`, sottocartella `documents/`. Non finiscono nel backup automatico di Android, che è spento.
- **Importando un backup i file si riconciliano,** non si cancellano prima. `importData` oggi svuota tutte le tabelle e riscrive; con `documents` dentro, le schede vecchie spariscono ma i file no. Quindi: prima si importa, poi **si cancellano solo i file che nessuna scheda nomina più**. [proposta del progettista, dalla revisione]

  Cancellare prima dell'import sarebbe una trappola: chi reimporta un backup fatto dallo stesso telefono si ritroverebbe tutti i PDF con «File mancante», cioè esattamente l'anti-obiettivo del §4. Non cancellare niente lascerebbe file orfani che occupano spazio e che l'utente non vede.
- **PDF e CSV dell'export:** non cambiano.

## 9. Architettura

- **`src/core/`:**
  - i tipi `Document` e `DocumentKind` in `model.ts`;
  - `CategoryKind` con `'media'`;
  - `upgradeDocument` in `upgrade.ts`, per i backup vecchi.
- **`src/db/`:**
  - schema 4 con la tabella `documents`;
  - nel repository: elenco (filtrabile per categoria), import, rinomina, cambio categoria, eliminazione morbida con «Annulla», ripristino.
  - **Il repository non tocca il filesystem.** Il `README.md` dice che ogni livello usa solo quelli sotto di sé, quindi `src/db/` non può chiamare `src/platform/`. Perciò svuotamento del Cestino, eliminazione definitiva e import di un backup **restituiscono i `fileName` da cancellare**, e chi chiama li passa a `documentFiles.ts`. Così `createRepo` non cambia firma e i test che ci sono restano validi. [proposta del progettista, dalla revisione]
- **`src/platform/`:**
  - un file nuovo, per esempio `documentFiles.ts`: scegliere un PDF, copiarlo nella cartella privata, leggerlo, cancellarlo. Nel browser (sviluppo) usa `<input type="file">` e tiene i byte dove può. [builder]
  - `fullscreen.ts`, oppure due funzioni in `systemBars.ts`, che chiamano `SystemBars.hide()` e `show()`. Nel browser non fanno niente.
- **`src/ui/`:**
  - `screens/ReadScreen.vue`: l'elenco con i chip e il «+»;
  - `screens/PdfReaderScreen.vue`: il lettore, con le due modalità;
  - un componente per il gesto, sulla falsariga di `useDaySwipe.ts`;
  - `components/DocumentSheet.vue`: rinomina, categoria, elimina;
  - la voce «Leggere» in `NavDrawer.vue` e il livello `read` in `layers.ts` (più `reader` per il lettore);
  - i chip delle categorie dei media riusano `CategoryChips.vue` e `CategorySheet.vue`.
- **PDF.js:**
  - dipendenza `pdfjs-dist`;
  - **caricato solo quando serve**, con un import dinamico, come già fa `core/export/pdf.ts` con jsPDF: l'avvio dell'app non deve rallentare;
  - il worker va servito dall'APK, non da internet. [builder: come configurarlo con Vite 8]
- **Documenti di design:** si aggiornano `README.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` e il mockup.

## 10. Test

- **Unit test:**
  - aggiornamento del database dalla 3 alla 4;
  - backup 1, 2 e 3 importati con `documents: []`; backup 4 completo;
  - l'elenco filtrato per categoria;
  - import, rinomina, cambio categoria, eliminazione con «Annulla» e ripristino;
  - la cancellazione del file quando il Cestino svuota, e la riconciliazione dopo l'import di un backup: **un backup reimportato sullo stesso telefono non deve perdere nessun PDF**;
  - un PDF protetto da password rifiutato con il suo messaggio;
  - il calcolo della pagina dal trascinamento (soglia, prima e ultima pagina).
- **Test dell'interfaccia:**
  - la voce «Leggere» nel menù, nel posto giusto;
  - l'elenco, i chip, lo stato vuoto, il «+» che eredita il filtro;
  - la pressione lunga apre il pannello, e non si perde per un `pointercancel`; uno spostamento vero, o la lista che scorre, la annullano;
  - un trascinamento che finisce fuori dalla pagina cambia pagina lo stesso (puntatore catturato);
  - l'entrata e l'uscita dallo schermo intero, con i comandi che spariscono e che, spariti, non ricevono tocchi;
  - «Riduci» compare con l'ingrandimento, non sparisce, e lo rimette a posto;
  - la riga «File mancante».
- **Sul telefono** (è l'unico posto dove queste cose si vedono davvero):
  - importare un PDF vero, anche grande, e misurare quanto ci mette;
  - girare pagina a schermo intero molte volte di fila, **contando quante volte il gesto non arriva**: deve essere zero;
  - uscire dallo schermo intero con il pulsantino;
  - ruotare il telefono mentre si legge: si deve restare sulla stessa pagina, vederla intera e poterla ancora girare;
  - ingrandire con due dita, spostare la pagina, e verificare che così il trascinamento non giri pagina;
  - quanto è cresciuto l'APK.

## 11. Lasciato al builder

- Come configurare il worker di PDF.js con Vite 8, perché venga servito dall'APK e non dalla rete.
- Se includere i caratteri di scorta (+570 KB) subito o solo se un PDF di prova si vede male.
- Il selettore file su Android e il ripiego nel browser per `npm run dev`. (Il **come si copia** non è più una scelta libera: a pezzi, §7.3.)
- La dimensione delle fette nella copia a pezzi, e ogni quanto aggiornare l'avanzamento.
- Lo zoom con due dita e la sua convivenza con il trascinamento.
- Come disegnare la freccia che segue il dito.
- La soglia esatta del trascinamento.
- Se tenere in memoria le pagine vicine per girare più in fretta, e quante.

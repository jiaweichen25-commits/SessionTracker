# SessionTracker 1.1 — Immagini

- Data: 2026-12-23
- Stato: **approvata** dall'utente il 2026-12-23, dopo aver provato il mockup
- Parte da: `main` a `b6c441e`, cioè la v1, gli avvisi e «Leggere» (`2026-12-19-leggere-pdf-design.md`). Questo documento estende quella spec: ciò che qui non è detto è **come in Leggere**.
- Versione 1.1, terza parte. Audio, Video e il backup dei file pesanti avranno spec proprie.
- Legenda: **[utente]** = deciso dall'utente · **[proposta]** = proposta del progettista, accettata dall'utente con il mockup · **[misurato]** = deciso in base a una misura · **[builder]** = scelta tecnica di chi progetta o costruisce · **[dalla revisione]** = aggiunto dopo la rilettura di un revisore con il contesto pulito
- **[dal mockup]** = trovato provando il mockup
- Mockup cliccabile: `mockup/immagini.html`. Il «+» apre immagini vere del PC o del telefono, che non escono dalla pagina; quelle già in elenco sono disegnate.

## 1. Intento

L'utente vuole tenere dentro l'app le immagini che gli servono, per esempio gli screenshot, divise per categoria e riconoscibili **per nome**, e guardarle a schermo intero scorrendo da una all'altra come le pagine di un PDF. [utente]

A cosa serve: ritrovare in fretta uno screenshot di studio senza cercarlo nella galleria, dove si chiama `Screenshot_20261223-184212`. [proposta: è la lettura del progettista]

## 2. Obiettivi

1. Una voce **«Immagini»** nel menù, sotto Leggere, nello stesso gruppo tra i due divisori. [utente]
2. Un **elenco** come quello di Leggere, con nome e categoria, più **una piccola anteprima quadrata a sinistra**. [utente]
3. Le immagini si importano dal telefono con il **«+»** e si dividono con **le stesse categorie dei PDF**. [utente]
4. Appena importata un'immagine **si apre il pannello con nome e categoria**. [utente]
5. **A schermo intero si scorre da un'immagine all'altra** con il gesto delle pagine, nell'ordine dell'elenco e dentro la categoria filtrata. [utente]
6. Tutto offline, nessuna libreria nuova.

## 3. Non-obiettivi

- Modificare le immagini: ritagliare, ruotare, disegnarci sopra.
- Riconoscere il testo dentro le immagini, o un campo per cercare per nome: Leggere non ce l'ha e l'utente non l'ha chiesto. [proposta]
- Scattare una foto dall'app, o ricevere immagini da «Condividi».
- Una vista a griglia: l'utente riconosce le immagini per nome e categoria. [utente]
- Rinominare, spostare o eliminare dallo schermo intero: si fa dall'elenco, con la pressione lunga.
- HEIC, AVIF, SVG e TIFF.
- Il trasporto dei file con il backup (parte successiva della 1.1).

## 4. Anti-obiettivi (fallimento anche se tutto funziona)

- **Un'immagine importata sparisce,** perché una pulizia dei file orfani, il Cestino o l'import di un backup l'hanno cancellata.
- **Le immagini compaiono in Leggere,** o i PDF in Immagini.
- **Si resta chiusi nello schermo intero.**
- **L'elenco scatta o l'app muore** perché per mostrare un quadratino si decodifica una foto da molti megapixel.
- **Leggere si comporta in modo diverso da prima** perché ne è stato estratto un pezzo comune. L'unica differenza voluta è quella del §7.6: il gesto parte anche da sopra i comandi.
- **Il backup JSON diventa enorme.**

## 5. Vincoli

Quelli di Leggere (§5 di quella spec), in particolare: a schermo intero Android disattiva Indietro e Home finché le barre sono nascoste; il gesto parte dentro l'immagine e mai dai 24px di bordo; nessun plugin Java nuovo.

In più:

- **Il selettore file di Capacitor accetta già più file e più formati** (`BridgeWebChromeClient.showFilePicker`: `EXTRA_ALLOW_MULTIPLE` e `EXTRA_MIME_TYPES`). Letto nel sorgente installato, da confermare sul telefono.
- **Il selettore di foto di Android può dare un numero al posto del nome vero** (per esempio `1000034567`). **Succede davvero** (Pixel 8a, 2026-12-24): vedi §7.3.

## 6. Approcci considerati

### Dove sta l'anteprima

| Approccio | Pro | Contro | Esito |
|---|---|---|---|
| **Dentro la scheda, nel database** | Compare insieme alla riga; se ne va con la scheda, quindi Cestino, pulizia degli orfani e import di un backup non possono né dimenticarla né cancellarla per errore; resta visibile anche con «File mancante» | Viaggia nel backup JSON: circa 3 KB per immagine | **scelto** [builder, misurato] |
| Un file accanto all'originale, in `documents/` | Il backup non cresce | Quattro punti da correggere perché non venga cancellata o dimenticata; un indirizzo da chiedere ad Android per ogni riga | scartato |
| Nessuna copia: si rimpicciolisce l'originale ogni volta | Niente da salvare | Decodifica immagini intere a ogni apertura dell'elenco | scartato |

**La misura.** 25 immagini (3 schermate dell'app a densità 2,625 e 22 foto), ritaglio quadrato in WebP qualità 80:

| Lato | Media | Massimo |
|---|---|---|
| 112 px | 1,4 KB | 3,6 KB |
| **160 px** | **2,2 KB** | **5,8 KB** |
| 192 px | 2,8 KB | 7,3 KB |

A 160 px il quadratino da 56 punti è nitido sul Pixel 8a (147 px veri). Salvata come testo pesa un terzo in più: **circa 3 KB di media, meno di 8 KB al massimo**. Cento immagini aggiungono al backup circa 0,3 MB.

**Corretto sul telefono (2026-12-24):** con le prime quattro immagini vere sono 7,4 KB di media e 10,5 al massimo, quindi circa 0,7 MB ogni cento. Detto all'utente; la misura dell'anteprima non cambia.

### L'elenco

| Approccio | Esito |
|---|---|
| **Un componente comune, usato da Leggere e Immagini** (poi da Audio e Video) | **scelto** [proposta] |
| Una copia di `ReadScreen.vue` | scartato: ogni correzione, come quelle sulla pressione lunga, andrebbe rifatta in quattro posti |

### Lo schermo intero

| Approccio | Esito |
|---|---|
| **Estrarre dal lettore di PDF lo strato a schermo intero** (gesto, freccia, zoom, comandi, «Riduci») e usarlo in entrambi | **scelto** [builder]: i numeri del gesto e dello zoom, regolati sul telefono in tre giri, restano in un posto solo |
| Copiarlo | scartato, per lo stesso motivo dell'elenco |

### I dati

| Approccio | Esito |
|---|---|
| **La tabella `documents`, con `kind: 'image'`** | **scelto** [proposta]: Cestino, backup, categorie e file orfani funzionano già su quella tabella |
| Una tabella nuova | scartato: raddoppierebbe tutto quel codice |

## 7. Comportamento

### 7.1 La voce del menù

«Immagini», icona `image` [proposta], subito sotto Leggere, tra i due divisori. [utente]

### 7.2 L'elenco

Come Leggere (§7.2 di quella spec): barra con Indietro e titolo, chip di filtro («Tutte» e le categorie dei media), righe dalla più recente importata, «+» in basso a destra, pressione lunga per il pannello, «File mancante». Cambia solo:

- **L'anteprima a sinistra:** un quadrato da 56 punti con angoli da 8 e un filo di contorno (`outline-variant`), ritagliato al centro. [utente: il quadratino; proposta: le misure]
- **La riga di supporto** dice categoria e data di import, senza numero di pagine.

  ```
  ┌────┐  Tabella delle porte TCP
  │ ▦  │  ■ Networking · mer 23 dic
  └────┘
  ```

- **«File mancante»:** l'anteprima resta visibile, sbiadita, così si capisce quale immagine reimportare. [proposta]
- **Se l'anteprima non c'è** (non si è riusciti a crearla), al suo posto l'icona `image` su `surface-container-highest`.
- **Stato vuoto:** «Nessuna immagine», «Importa uno screenshot o una foto: restano solo sul telefono.» Con un filtro: «Nessuna immagine in questa categoria». [proposta]
- **I chip mostrano tutte le categorie dei media,** anche quelle usate finora solo dai PDF: l'elenco è condiviso. **Dal 2026-12-24 non vale più:** ogni sezione ha le sue categorie. [utente] Vedi `2026-12-24-audio-design.md` §7.10.

### 7.3 Importare un'immagine

1. Il «+» apre il selettore del telefono, limitato a JPG, PNG, WebP e GIF, con la scelta multipla. [proposta: i formati]
2. L'app controlla il file e ne ricava l'anteprima.
3. **Si apre subito il pannello «Nuova immagine»** [utente], con l'anteprima accanto al titolo [proposta], il campo «Nome», la categoria, «Annulla» e «Salva».
   - **Il nome parte vuoto,** con il fuoco nel campo, e sotto si legge «Se lo lasci vuoto resta «Screenshot_20261223-184212».» [proposta] «Salva» è quindi sempre attivo.
   - **Se il nome del file è fatto di sole cifre,** al suo posto va il momento dell'import: «Immagine 24 dic, 0:22». [utente, 2026-12-24]
   - **La categoria parte dal filtro attivo,** come in Leggere. Dal pannello se ne può creare una con «Nuova».
4. **Solo con «Salva»** il file viene copiato nella cartella privata (a pezzi, con «Importazione in corso…») e nasce la scheda. Snackbar «Immagine importata.»
5. **«Annulla», Indietro o un tocco fuori:** l'immagine non viene importata. [proposta] Non essendo ancora stato copiato niente, non c'è niente da ripulire.

L'originale nella galleria non viene toccato e si può cancellare.

### 7.4 Importare più immagini insieme

- Scegliendone due o più **non si apre nessun pannello:** entrano tutte con il nome del file, nella categoria filtrata, e si rinominano dopo con la pressione lunga. [proposta] Quelle con un nome di sole cifre prendono la data dell'import, numerate nell'ordine di scelta: «Immagine 24 dic, 0:22», poi «(2)», «(3)». [utente, 2026-12-24]
- Si importano una alla volta. L'avanzamento dice «Importazione in corso… 3 di 8».
- **La prima scelta finisce in cima,** quindi a schermo intero si scorrono nell'ordine in cui sono state scelte. Dato che l'elenco va dalla più recente, si importano dall'ultima alla prima. [dalla revisione]
- Se una non va, le altre entrano lo stesso. Alla fine una snackbar sola: «8 immagini importate.» oppure «7 immagini importate, 1 no: «IMG_0042.heic».» Con più rifiuti: «5 immagini importate, 3 no: «IMG_0042.heic» e altre 2.» Il nome serve a non cancellare dalla galleria proprio quella che non è entrata. [dalla revisione]
- **Uscendo dalla schermata l'import continua,** e rientrando si vede l'avanzamento; un secondo import non parte finché il primo non è finito. Vale anche per i PDF. [dalla revisione]
- **Se Android chiude l'app a metà,** restano le immagini già entrate; le altre vanno scelte di nuovo.
- Conta quante ne sono state **scelte**, non quante sono valide.

### 7.5 Quando un'immagine si rifiuta

| Caso | Messaggio |
|---|---|
| Formato diverso da JPG, PNG, WebP e GIF | «Formato non supportato: servono JPG, PNG, WebP o GIF.» |
| Più di 100 megapixel | «Immagine troppo grande.» |
| File rovinato, copia fallita, spazio finito | «Importazione non riuscita.» |

- **Il formato si riconosce dai primi byte del file,** non dall'estensione né dal tipo dichiarato, che possono mentire. L'estensione del file copiato viene da lì. [builder]
- Il tetto di 100 megapixel evita che la WebView muoia per la memoria, cosa che non si può intercettare; una foto del Pixel 8a ne ha 12 o 16. Le misure si leggono prima di decodificare. Il valore si verifica sul telefono. [builder]
- **Visto sul telefono (2026-12-24):** la WebView rimpicciolisce da sola i JPG enormi prima di dirne le misure: uno da 101 megapixel risulta da 77, quindi entra e si apre. Per i JPG il tetto in pratica non scatta, e non serve; resta per PNG, WebP e GIF.

### 7.6 Lo schermo intero

- **Un tocco sulla riga apre direttamente l'immagine a schermo intero,** senza un lettore intermedio. [proposta]
- **È lo schermo intero di Leggere** (§7.5 e §7.6 di quella spec, con le modifiche datate): l'immagine riempie la larghezza e, se è più alta dello schermo, dentro si scorre; zoom con due dita o doppio tocco e «Riduci» che non sparisce mai; ingrandita, un dito la sposta; comandi che spariscono dopo 2,5 secondi e, spariti, non ricevono tocchi; soglia di un quinto o colpetto veloce; la freccia segue il dito.
  - Riempire la larghezza rende leggibile anche uno screenshot lungo. Uno screenshot normale del telefono in verticale ci sta tutto o quasi.
- **Verso sinistra l'immagine dopo, verso destra quella prima.** «Dopo» vuol dire più in basso nell'elenco. [utente: l'ordine]
- **Alla prima e all'ultima non si va oltre:** l'immagine segue il dito e torna indietro. [proposta]
- **Comandi:** in basso a destra «3 / 12» e il pulsantino `fullscreen_exit`, che **torna all'elenco**. In alto a sinistra **il nome dell'immagine**, in una pillola uguale che sparisce con gli altri. [proposta: senza un lettore intermedio il nome non si leggerebbe da nessuna parte]
  - Stanno sopra l'immagine, come in Leggere. Con un'immagine molto bassa e larga la loro cornice non scende sotto i 128 punti, o il nome e il pulsantino si coprirebbero. Questo minimo e il fondo bianco valgono solo per le immagini, non per i PDF. [builder]
- **Il gesto si può cominciare ovunque, anche sopra i comandi.** [dal mockup] Con un'immagine bassa i comandi stanno a metà schermo a destra, proprio dove si appoggia il pollice: finché il gesto lo ascoltava solo l'immagine, partendo da lì andava perso. Un tocco sul pulsantino continua a essere un tocco.
  - Vale anche per Leggere, dove oggi quel gesto va perso allo stesso modo. [dalla revisione]
  - Lo ascolta quindi tutto lo strato a schermo intero, non l'elemento che segue il dito; l'immagine non riceve eventi. Se un giorno il ritorno al posto avrà un'animazione, come nel mockup, un secondo gesto veloce non cadrà fuori.
  - Due tocchi sui comandi non contano come doppio tocco.
- **L'elenco da scorrere si fissa all'apertura:** le righe visibili con quel filtro, senza quelle con «File mancante».
- **Uscendo** si ritrova l'elenco dov'era, con lo stesso filtro. Indietro, quando Android lo lascia passare, fa lo stesso.
- **Dietro l'immagine c'è il bianco,** nell'anteprima e a schermo intero: un PNG trasparente con scritte nere sul nero non si leggerebbe. Attorno resta nero. [proposta]
- **Le GIF si muovono** a schermo intero; l'anteprima è il primo fotogramma. [proposta]
- **Se un'immagine non si legge,** al suo posto l'icona `broken_image` e «Questa immagine non si apre.»; si può scorrere oltre e uscire.

### 7.7 Rinominare, cambiare categoria, eliminare

Come in Leggere: pressione lunga → «Modifica immagine», con l'anteprima accanto al titolo, nome, categoria ed «Elimina». Snackbar «Immagine eliminata» con «Annulla». Qui il nome vuoto non si salva, come per i PDF.

Nel Cestino la riga ha l'icona `image` e l'etichetta «Immagine». Il file vero si cancella solo quando il Cestino lo svuota.

## 8. Dati

- **`DocumentKind`** diventa `'pdf' | 'image'`, e `Document` un'unione di due forme:
  - comuni: `id`, date, `name`, `fileName`, `size`, `categoryId`;
  - solo PDF: `pageCount`, `lastPage`;
  - solo immagini: `thumb: string | null`, l'anteprima come `data:` URL.
- **`repo.documents(kind)`** chiede sempre il tipo: dimenticarlo deve essere un errore di compilazione, non un'immagine che compare in Leggere.
- **`repo.documentFileNames()`** resta senza filtro: serve a capire quali file sono orfani, e deve nominare i file di tutti i tipi.
- **Database:** resta alla versione **4**. La tabella e l'indice `kind` ci sono già, e nessuna scheda esistente cambia.
- **Backup:** `SCHEMA_VERSION` **5**, così un'app vecchia rifiuta un backup con le immagini invece di mostrarle come PDF rotti. I backup da 1 a 4 si leggono ancora.
- **Il backup contiene schede e anteprime, non i file.** Su un altro telefono le righe dicono «File mancante».
- **I file** stanno in `documents/`, insieme ai PDF, come `<id>.jpg`, `.png`, `.webp` o `.gif`.

### Chi cancella i file, e perché nessuna immagine va persa

| Momento | Cosa succede |
|---|---|
| Apertura di Leggere **o** di Immagini | Si cancellano i file che nessuna scheda, di nessun tipo e Cestino compreso, nomina |
| «Elimina per sempre», 30 giorni | Il repository restituisce il nome del file, chi chiama lo cancella (già così) |
| Import di un backup | Si cancellano, **dopo** aver scritto, solo i file che le schede nuove non nominano (già così) |

**Un difetto già presente, da chiudere qui.** Mentre una copia è in corso il suo file non ha ancora una scheda. Se intanto si esce e si riapre la schermata, o si va nell'altra, la pulizia lo prende per un avanzo e lo cancella: la scheda nasce subito dopo, con «File mancante». Con otto immagini in fila diventa facile. I file in corso di copia vanno quindi segnati, dall'inizio della copia alla nascita della scheda, e la pulizia li salta. Vale anche per i PDF.

L'ordine conta: la pulizia legge **prima** i file presenti e quelli in corso di copia, **poi** i nomi nelle schede. Al contrario, una scheda nata in mezzo non risulterebbe da nessuna delle due parti. [dalla revisione]

**Altri due casi in cui un'immagine andrebbe persa** [dalla revisione], che oggi riguardano anche i PDF:

- **Un backup fatto quando l'immagine era nel Cestino.** Se poi è stata ripristinata, reimportare quel backup la rimette nel Cestino con la data di allora; se sono passati 30 giorni, la pulizia subito dopo l'import ne cancella il file. All'import i documenti nel Cestino ripartono quindi da 30 giorni interi.
- **Un backup più vecchio dell'immagine.** L'import sostituisce tutto, quindi le immagini che il backup non conosce spariscono con il loro file, senza passare dal Cestino. Resta così, ma la conferma lo dice: «Sostituire tutti i dati con quelli del backup del 9 dicembre 2026? 3 file importati dopo verranno eliminati.» [proposta]

## 9. Architettura

- **`src/core/`:**
  - `model.ts`: l'unione dei due tipi;
  - `imageFile.ts`, nuovo: il formato dai primi byte, il ritaglio quadrato, il tetto dei megapixel. Funzioni pure.
- **`src/db/repo.ts`:** `documents(kind)`, `addDocument` per i due tipi, il tipo del documento nelle righe del Cestino.
- **`src/platform/`:**
  - `documentFiles.ts`: un selettore generico (formati, uno o più file);
  - `images.ts`, nuovo: apre l'immagine scelta, ne legge le misure e crea l'anteprima; dà a `<img>` l'indirizzo di un'immagine importata.
- **`src/ui/`:**
  - `components/MediaList.vue`, nuovo: barra, chip, avanzamento, righe, stati vuoti, pressione lunga, file mancanti e pulizia degli orfani. Leggere e Immagini gli danno tipo, testi e contenuto della riga;
  - `components/FullscreenPager.vue`, nuovo: lo strato a schermo intero preso da `PdfReaderScreen.vue`; chi lo usa ci mette dentro un canvas o un'immagine;
  - `mediaImport.ts`, nuovo: quali file ci sono, quelli in corso di copia e l'import in corso, fuori dalle schermate. Oggi stanno dentro `ReadScreen.vue`: uscendo e rientrando durante una copia si perde l'avanzamento, e il file appena arrivato risulta «mancante»; [dalla revisione]
  - `screens/ImagesScreen.vue` e `screens/ImageViewerScreen.vue`, nuove, con i livelli `images` (voce del menù) e `viewer`;
  - `DocumentSheet.vue`: i testi per le immagini e la modalità «Nuova immagine», che restituisce nome e categoria a chi importa.
- **Memoria e orientamento** [builder]:
  - a schermo intero l'immagine è un `<img>` che la WebView legge dal disco per indirizzo, mai byte tenuti dall'app; se ne monta **una alla volta**. Se sul telefono si vede un lampo nero cambiando immagine, si prepara la vicina;
  - all'import si apre un `<img>` sul file scelto, si disegna una volta sola nel quadrato da 160 px e si libera;
  - `<img>` applica da sé l'orientamento EXIF, e lo stesso `<img>` disegnato nel canvas lo porta nell'anteprima. Va provato con una foto vera scattata in verticale.
- **Documenti:** `README.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, gli indici e `TODO-v1.1.md`.

## 10. Test

- **Unit test:**
  - il formato dai primi byte, compresi un HEIC e un file con l'estensione sbagliata; il ritaglio; il tetto;
  - `documents('pdf')` non dà immagini e viceversa;
  - backup da 1 a 4 letti, 5 completo di anteprime; un backup rifatto sullo stesso telefono non perde nessuna immagine;
  - un backup con un'immagine nel Cestino da più di 30 giorni non ne cancella il file; la conferma conta i file che il backup non conosce;
  - Cestino: ripristino, «Elimina per sempre» e 30 giorni restituiscono il file giusto; `documentFileNames` nomina PDF e immagini.
- **Interfaccia:**
  - la voce nel menù; elenco, anteprima, filtro, stati vuoti, «File mancante»;
  - import di una: il pannello, il nome vuoto, l'annullamento che non copia niente, la categoria del filtro;
  - import di più d'una: nessun pannello, una rotta in mezzo alle altre, un avanzamento solo, l'ordine; uscire e rientrare a metà;
  - **aprire Leggere durante l'import di un'immagine non ne cancella il file**;
  - schermo intero: apertura sull'immagine toccata, ordine e filtro, prima e ultima, salto delle mancanti, gesto cominciato sopra i comandi, nome che cambia, uscita all'elenco, «Riduci».
- **I test di Leggere restano verdi senza cambiare quello che si aspettano:** è la prova che i pezzi estratti si comportano come prima. Può cambiare solo la preparazione (l'elemento a cui si dà una misura finta) e, nei test del backup, il numero dello schema.
- **Sul telefono:**
  - importare uno screenshot, una foto verticale, una GIF, uno screenshot lungo, un PNG trasparente e otto immagini insieme;
  - che nome dà il selettore;
  - peso vero delle anteprime, tempo di import di una foto, un'immagine vicina al tetto;
  - scorrere venti immagini **in fretta**, foto orizzontali comprese, contando quelle perse (zero); zoom, rotazione, uscita;
  - aprire e leggere un PDF: gesto e zoom come prima;
  - esportare e reimportare un backup;
  - crescita dell'APK, che dovrebbe essere trascurabile.

## 11. Lasciato al builder

- Come `MediaList.vue` e `FullscreenPager.vue` ricevono ciò che cambia tra i tipi.
- Se preparare in anticipo l'immagine vicina, dopo aver provato sul telefono.
- Il valore finale del tetto dei megapixel.

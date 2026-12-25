# src/platform — telefono o browser

Qui sta solo ciò che cambia tra l'app Android (Capacitor) e il browser del PC. Il resto del codice chiama queste funzioni e non sa dove gira. È il "piccolo strato piattaforma" chiesto dalla spec, così la futura versione per PC riusa tutto il resto.

| File | Cosa contiene |
|---|---|
| `backButton.ts` | Il tasto Indietro. Su Android chiude il livello più in alto (pannello, menù, schermata) e, se non c'è niente da chiudere, mette l'app in secondo piano. Nel browser fanno lo stesso il tasto Esc e il tasto Indietro del browser. |
| `files.ts` | `saveAndShare`: su Android salva il file nella cache dell'app e apre il menù Condividi; nel browser lo scarica. `toBase64` converte un Blob, e la usa anche `documentFiles.ts`. |
| `fullscreen.ts` | Lo schermo intero del lettore: su Android nasconde (`SystemBars.hide`) e rimette (`show`) le barre di sistema; nel browser non fa niente. Mentre sono nascoste Android disattiva i gesti Indietro e Home: dallo schermo intero si esce solo con il pulsantino dell'app. |
| `pdf.ts` | PDF.js: `openPdf` apre un PDF dai suoi byte (rifiutando quelli protetti da password, con `PdfPasswordError`, e quelli senza pagine) e disegna una pagina su un canvas. `pdfjs-dist` si carica solo qui, con un import dinamico; il worker e i decodificatori WebAssembly delle scansioni sono file dell'APK (`?url` e `/pdfjs/`, copiati dal plugin `pdfjs-assets` di `vite.config.ts`), mai della rete. |
| `documentFiles.ts` | I file importati, PDF e immagini, nella cartella privata (`documents/` dentro `Directory.Data`): `pickFiles` apre il selettore (con i tipi e la scelta multipla che servono) e `pickPdf` ne chiede uno solo, `copyToPrivate` copia a fette di 1 MB raccontando l'avanzamento, `documentSource` dà a PDF.js e alle immagini un indirizzo che la WebView legge dal disco (su Android) o i byte (nel browser), `readDocument` rilegge i byte, `listDocumentFiles` elenca i file presenti in una lettura sola, `deleteDocuments` cancella senza fermarsi su un file già sparito. |
| `images.ts` | Le immagini: `pickImages` le fa scegliere, `openImage` ne controlla formato e grandezza e crea l'anteprima quadrata (`ImageRefusedError` per quelle che l'app non prende), `imageSource` dà l'indirizzo per `<img>`. |
| `audioPlayer.ts` | Il lettore degli audio visto dall'app: i comandi, lo stato e i punti salvati. Su Android parla con il servizio Java (plugin `AudioPlayer`), che continua a suonare a schermo spento; nel browser usa `webAudioPlayer.ts`. `pickAudio` apre il selettore, `AudioRefusedError` è un file che non si può suonare. |
| `webAudioPlayer.ts` | Lo stesso lettore per il browser del PC, con un `<audio>` e le stesse regole del servizio Android: playlist, «Riascolta piano», punto salvato ogni 5 secondi. |
| `videos.ts` | I video: `pickVideos` li fa scegliere (e ognuno si copia, si annulla e si libera), `freeSpace` dice lo spazio, `checkVideo` apre un file per sapere se si vede, quanto dura e che anteprima ha, `videoSource` dà l'indirizzo per `<video>`, e due funzioni ascoltano le cuffie. |
| `videoPlugin.ts` | I tipi del plugin Java `Video`, usato da `videos.ts` e `orientation.ts`. |
| `orientation.ts` | Lo schermo in orizzontale, in verticale o libero mentre si guarda un video; nel browser niente. |
| `textZoom.ts` | Su Android il testo segue la dimensione del carattere scelta nelle impostazioni del telefono. |
| `systemBars.ts` | Su Android le icone della barra di stato e della barra dei gesti seguono il tema dell'app (anche quello scelto con il pulsante), non quello del telefono. |
| `dynamicColor.ts` | Su Android 12 e successivi i colori seguono lo sfondo del telefono (il plugin Java `DynamicColor` dà il colore di base), sia nel tema chiaro sia in quello scuro. Altrove restano i colori di riserva di `tokens.css`. |
| `appIcon.ts` | Il colore dello sfondo dell'icona dell'app: i sei pastelli, quale è acceso e come cambiarlo (plugin Java `AppIcon`). Nel browser non c'è un'icona da cambiare. |
| `deviceLock.ts` | I contenuti riservati (note, PDF, immagini, audio): su Android chiede impronta o PIN (plugin Java `DeviceLock`) e protegge lo schermo mentre uno è aperto; nel browser si aprono senza richiesta. Le regole comuni stanno in `src/ui/reserved.ts`. |
| `appLifecycle.ts` | Quando l'app va in secondo piano e quando torna (eventi `pause`/`resume` su Android, `visibilitychange` nel browser): serve a richiudere un contenuto riservato dopo un minuto fuori dall'app. |
| `reminders.ts` | Gli avvisi delle task importanti: su Android li programma con il plugin ufficiale `@capacitor/local-notifications` sul canale «Importante» (creato dal plugin Java `ImportantChannel`), chiede il permesso per le notifiche e apre le pagine di Android per «Non disturbare» e per le notifiche. Nel browser non fa niente. |
| `storage.ts` | Chiede al telefono di non cancellare i dati dell'app quando lo spazio scarseggia (archiviazione persistente). |

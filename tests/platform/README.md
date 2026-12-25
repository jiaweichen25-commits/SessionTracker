# tests/platform — test dello strato piattaforma

Provano `src/platform/` sia come nel browser sia come su Android. Per Android, `@capacitor/core` e i plugin sono sostituiti da finti oggetti che registrano le chiamate.

| File | Cosa controlla |
|---|---|
| `audioPlayer.test.ts` | Il ponte con il servizio Android che suona: comandi, stato, punti salvati, durata e file rifiutati, con un plugin finto. |
| `webAudioPlayer.test.ts` | Il lettore del browser, che ha le regole del servizio Android: punto di partenza e salvataggi, «Riascolta piano», passaggio al prossimo, file che non si aprono. |
| `backButton.test.ts` | Esc e il tasto Indietro del browser; la cronologia del browser quando si aprono e chiudono i livelli; su Android, Indietro che chiude un livello alla volta e poi mette l'app in secondo piano. |
| `textZoom.test.ts` | La dimensione del testo presa dal telefono su Android, e niente nel browser. |
| `dynamicColor.test.ts` | I colori dallo sfondo del telefono su Android 12+, nei due temi; i colori di riserva nel browser, su Android più vecchi e se il plugin non risponde. |
| `appIcon.test.ts` | Il colore dell'icona dell'app: lettura, cambio, browser ed errori; e che i colori dell'app siano gli stessi dei file di Android. |
| `systemBars.test.ts` | Le icone delle barre di sistema di Android: scure con il tema chiaro, chiare con il tema scuro; niente nel browser. |
| `files.test.ts` | Il download sul web e, su Android, il file scritto nella cache e passato al menù Condividi. |
| `fullscreen.test.ts` | Lo schermo intero: le barre nascoste entrando e rimesse uscendo su Android, niente nel browser, e nessuna eccezione se il plugin non risponde. |
| `pdf.test.ts` | PDF.js finto: che non si carichi finché non si apre un PDF, il numero di pagine, il rifiuto di un PDF protetto da password e di uno senza pagine, il disegno alla scala chiesta e la chiusura. |
| `documentFiles.test.ts` | I file importati: la copia a pezzi (il primo crea il file, gli altri si aggiungono) con l'avanzamento che arriva a 1 e non tiene mai in memoria tutto il file, la rilettura dei byte, l'elenco in una lettura sola (vuoto se la cartella non c'è), la cancellazione che non si ferma su un file sparito, e il selettore che chiede solo PDF e dà null se si annulla. |
| `images.test.ts` | L'apertura di un'immagine scelta: il formato dai byte, i rifiuti con il loro messaggio, l'anteprima quadrata su fondo bianco, gli indirizzi temporanei sempre liberati, e la sorgente per `<img>`. |
| `videos.test.ts` | I video: scelta, copia con avanzamento, annullamento e spazio finito, con un plugin finto; il controllo di un file (anteprima, durata, rifiuti, tempo scaduto solo con l'app in vista) con un `<video>` finto; lo stesso giro nel browser; le cuffie. |
| `orientation.test.ts` | Ogni orientamento chiesto al telefono una volta sola, mai nel browser. |
| `deviceLock.test.ts` | Impronta o PIN e schermo protetto: niente richiesta nel browser, il plugin su Android, sblocco senza richiesta se il telefono non ha più un blocco schermo, nota chiusa se il plugin dà errore. |
| `reminders.test.ts` | Gli avvisi: niente nel browser; su Android i pendenti cancellati e la lista programmata sul canale «Importante» (subito = tra un secondo), il canale creato prima e una volta sola, niente avvisi senza permesso, gli avvisi da tenere non cancellati, il tocco su un avviso, avvisi esatti solo se Android li concede, nessuna eccezione se un plugin dà errore. |
| `appLifecycle.test.ts` | Pausa e ripresa dell'app: `visibilitychange` nel browser, `pause`/`resume` su Android, e la funzione che toglie l'ascolto. |

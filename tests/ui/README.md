# tests/ui — test dell'interfaccia

Montano l'app intera su un database finto, di solito con i dati di esempio del mockup, e la usano come una persona: toccano, scrivono, premono Indietro. Poi controllano testi e risultati. Le letture dal database sono asincrone, quindi i test aspettano il risultato con `vi.waitFor`.

| File | Cosa controlla |
|---|---|
| `helpers.ts` | `mountApp` (monta l'app su un database nuovo), `pressBack` (Indietro sul web, cioè Esc), `settle` (una breve attesa), i selettori comuni (pannelli, chip, pulsanti, dialog, schermate) e `longPress` (una pressione lunga con l'orologio finto). |
| `fakePlayer.ts` | Un lettore degli audio finto, in memoria: segna i comandi e cambia stato come quello vero, senza suonare. |
| `fakeVideo.ts` | Un `<video>` finto: misure, durata, punto, velocità ed eventi come nella WebView, senza immagini; il tempo lo fa scorrere il test. |
| `app.test.ts` | La data di oggi come titolo, all'apertura. |
| `theme.test.ts` | Il tema: segue il telefono, il pulsante luna/cerchio lo cambia e la scelta resta salvata; le barre di sistema di Android lo seguono. |
| `shell.test.ts` | Menù, livelli, pallino delle scadenze, snackbar, aggiornamento automatico dei dati. |
| `bootstrap.test.ts` | I passi dell'avvio in ordine e la richiesta di archiviazione persistente. |
| `read-menu.test.ts` | Le voci «Leggere», «Immagini» e «Audio» nel menù: posto, icona, i due divisori attorno, la schermata che aprono e Indietro che la chiude. |
| `read-screen.test.ts` | L'elenco dei PDF: ordine, categoria, pagine e data, i chip che filtrano, gli stati vuoti, la riga «File mancante» che non si apre e il controllo dei file fatto una volta sola. |
| `read-import.test.ts` | L'import di un PDF: l'avanzamento, la categoria del filtro, il nome del file dall'id, e i casi storti (password, PDF illeggibile o senza pagine, copia interrotta, doppio tocco sul «+»). |
| `fullscreen-pager.test.ts` | Lo schermo intero comune, da solo: gesto e tocchi sopra i comandi, cornice minima, nome, ritorno in cima, quando chiede di ridisegnare, uscita mai al primo tocco. |
| `image-sheet.test.ts` | Il pannello di un'immagine: modificarla ed eliminarla, e «Nuova immagine», che risponde una volta sola con nome e categoria, o con null. |
| `image-viewer.test.ts` | Le immagini a schermo intero: quale si apre, l'ordine, il filtro, nome, numero e immagine sempre insieme, una che non si apre, l'uscita e gli indirizzi liberati. |
| `images-import.test.ts` | L'import delle immagini: una sola chiede nome e categoria, più d'una entrano da sole; rifiuti, copie fallite, uscita a metà. |
| `images-screen.test.ts` | La schermata «Immagini»: anteprima, categoria e data nelle righe, chip, stati vuoti, «File mancante», e i due elenchi che non si mescolano. |
| `video-screen.test.ts` | La schermata «Video»: la voce del menù con la pellicola mai riempita, anteprima, durata e data nelle righe, stati vuoti, «File mancante», il video riservato, «Modifica video» e il tocco che apre il lettore. |
| `media-import.test.ts` | L'import fuori dalle schermate: uscire e rientrare durante una copia non la interrompe, non ne cancella il file e non la fa sembrare mancante. |
| `long-press.test.ts` | La pressione lunga sulle righe: non si annulla su `pointercancel`, si annulla su uno spostamento vero o sullo scorrimento, ferma il menù contestuale e non lascia passare il clic che segue. |
| `document-sheet.test.ts` | Il pannello di un PDF: si apre tenendo premuta la riga, rinomina, «Nuova» tra le categorie di Leggere, una categoria modificata ed eliminata dal suo chip, elimina con «Annulla», e una riga «File mancante» che si elimina lo stesso. |
| `reader.test.ts` | Il lettore a scorrimento: una pagina per ogni pagina del PDF, la pagina ricordata (e quella fuori dall'intervallo che riparte da 1), il salvataggio scorrendo, l'icona dello schermo intero e Indietro. |
| `reader-fullscreen.test.ts` | Lo schermo intero: barre nascoste e rimesse, una pagina alla volta, il gesto che la gira, i comandi che spariscono e che spariti non ricevono tocchi, «Riduci» sempre visibile con l'ingrandimento, e l'uscita che resta sulla stessa pagina senza `scrollIntoView`. |
| `audio-screen.test.ts` | La schermata «Audio»: voce del menù, righe con durata, categoria e data, «In ascolto» e «In pausa», il tocco che fa partire, «File mancante», stati vuoti. |
| `audio-import.test.ts` | L'import degli audio: uno solo chiede nome e categoria, più d'uno entrano da soli, la durata letta dopo la copia, un file che non si può suonare non lascia avanzi. |
| `video-import.test.ts` | L'import dei video: pannello con l'anteprima, più d'uno insieme, originale e copia controllati, spazio per tutti prima di cominciare, «Annulla» in ogni momento anche da un'altra sezione, e chi manca quando ci si ferma a metà. |
| `video-playback.test.ts` | La riproduzione dei video: da dove riparte, quando il punto torna nella scheda, salti, velocità, «Riascolta piano», 2× tenendo premuto, trascinare la barra, e chi ferma chi tra video, audio, cuffie e uscita dall'app. |
| `video-player.test.ts` | Il lettore di un video: testi, comandi, barra, tocco che ferma, velocità salvata, senza durata, un file che non si apre, la barretta dell'audio, «Riservata» e la regola del minuto. |
| `video-fullscreen.test.ts` | Lo schermo intero dei video: chi si gira, l'orientamento che torna giusto in ogni modo di uscire, il video che non si interrompe, i comandi che spariscono, il 2× tenendo premuto. |
| `audio-sheet.test.ts` | «Modifica audio»: rinominare e cambiare categoria, anche di quello che suona, ed eliminare. |
| `app-icon.test.ts` | Un'icona dell'app: glifo o disegno, stessa grandezza, piena nella voce attiva. |
| `icon-color.test.ts` | La scelta del colore dell'icona dell'app nelle Impostazioni. |
| `audio-delete.test.ts` | Eliminare, importare un backup ed esportarlo mentre si ascolta: cosa si ferma e quale punto resta, anche se il lettore non risponde. |
| `mini-player.test.ts` | La barretta dell'audio: dove c'è e dove no (lettore, schermo intero), i suoi tasti, inerte con un pannello aperto. |
| `player-screen.test.ts` | Il lettore di un audio: testi, tasti, barra che salta solo al rilascio, playlist, velocità salvata, un audio senza durata, Indietro che non ferma. |
| `speed-control.test.ts` | Il numero della velocità: il giro con i tocchi, la barra che si apre tenendo premuto e si trascina, un solo salvataggio al rilascio, la tastiera. |
| `player.test.ts` | L'audio caricato: da dove riparte, quando i punti tornano nelle schede, due tocchi in fretta, l'app riaperta mentre suona, eliminare e importare un backup, la playlist rimandata quando cambia, un file che non si apre. |
| `trash-documents.test.ts` | I file dei PDF e delle immagini cancellati solo quando non servono, e la conferma che dice quanti ne spariscono: «Elimina per sempre», la pulizia dei 30 giorni e l'import di un backup, che riconcilia invece di cancellare prima (un backup rifatto sullo stesso telefono non perde nessun PDF). |
| `later-icon.test.ts` | L'icona di Più avanti: un disegno e non due glifi sovrapposti, il cerchio aperto dove passa la freccia, la punta che supera il bordo, il colore del testo attorno. |
| `page-turn.test.ts` | Il gesto per girare pagina: il puntatore catturato, un trascinamento che finisce fuori dalla pagina, la fascia del bordo ignorata, il gesto spento con la pagina ingrandita e un secondo dito che lo annulla. |
| `day.test.ts` | La giornata: tab, scorrimento, righe, spunta, giorni passati, stati vuoti, "Completate". |
| `dayClock.test.ts` | Il cambio di giorno a mezzanotte, al ritorno nell'app e quando Android riprende l'app. |
| `flip.test.ts` | L'animazione delle righe: al primo caricamento nessuna riga lampeggia, dopo solo quelle nuove. |
| `motion.test.ts` | Le animazioni spente con "riduci animazioni". |
| `sheet.test.ts` | Il pannello della task, le chip e il selettore di data. |
| `category-sheet.test.ts` | Il pannello della categoria sopra quello della task: Nuova con colore obbligatorio e forma, pressione lunga per modificare ed eliminare, Indietro in ordine. |
| `later.test.ts` | Più avanti. |
| `notes-archive.test.ts` | Note e Archivio. |
| `settings-export.test.ts` | Impostazioni (con la sezione Avvisi), Cestino ed Esporta. |
| `marks.test.ts` | Il segno della categoria (forma e colore) al posto del pallino, e le icone di Giornata e Più avanti nel menù. |
| `note-sheet.test.ts` | Il pannello della nota: titolo, categorie delle note, «Riservata» con il titolo obbligatorio, lo schermo protetto e il telefono senza blocco schermo. |
| `reserved.test.ts` | Le regole comuni di «Riservata»: una richiesta alla volta, lo schermo protetto con due cose aperte, il minuto esatto, e la chiusura di una schermata con ciò che ha sopra. |
| `reserved-media.test.ts` | «Riservata» negli elenchi di Leggere, Immagini e Audio: chip, scudo, impronta o PIN per aprire e modificare, e normali e riservati che non si mescolano scorrendo. |
| `reserved-sheet.test.ts` | «Riservata» nel pannello di un file: accenderla e spegnerla, lo schermo protetto, il minuto che salva e chiude anche ciò che sta sopra, «Nuova immagine» già riservata. |
| `reserved-import.test.ts` | L'import dal filtro «Riservata»: i file entrano riservati e senza categoria; senza blocco schermo il «+» non apre il selettore. |
| `reserved-open.test.ts` | Un PDF o un'immagine riservati mentre sono aperti: schermo protetto, il ritorno all'elenco dopo più di un minuto, e l'audio che continua. |
| `reserved-audio.test.ts` | Un audio riservato: il titolo fuori dall'app, la playlist di soli riservati, il lettore protetto, e quando si chiude da sé (in pausa o finito, mai se suona). |
| `reserved-switch.test.ts` | L'interruttore «Riservata» da solo: acceso solo con il blocco schermo, il motivo quando manca. |
| `important.test.ts` | «Importante»: l'interruttore nel pannello, la campanella nella riga della Giornata e di Più avanti, l'invito ad aggiungere la scadenza, «Notifiche spente» e il dialog di «Non disturbare» che compare una volta sola. |
| `reminders.test.ts` | Il ricalcolo automatico degli avvisi: dopo «Importante», spunta e Annulla (senza ripetere un avviso già partito), cambio dell'orario e ritorno in primo piano; il tocco sull'avviso riporta alla Giornata. |
| `notes-screen.test.ts` | La schermata Note: righe con titolo, senza titolo e riservate (scudo e «Riservata» al posto del testo), filtro per categoria e «Riservata», il + nella categoria del filtro o già riservato, l'apertura di una riservata con impronta o PIN e il doppio tocco. |

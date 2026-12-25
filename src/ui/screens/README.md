# src/ui/screens — le schermate

Le schermate intere dell'app. La Giornata è sempre sotto. Le altre si aprono sopra di lei come "livelli" (vedi `src/ui/layers.ts`), entrano da destra e si chiudono con la freccia o con Indietro.

| Schermata | Cosa mostra | Come ci arrivi |
|---|---|---|
| `DayScreen.vue` | La giornata: tre tab (ultimi tre giorni), la lista delle task, il FAB per aggiungerne. Si cambia giorno toccando le tab o scorrendo di lato. | È la schermata principale. |
| `LaterScreen.vue` | Più avanti: task a lungo termine divise per categoria, ognuna con il pulsante "In oggi"; le importanti hanno la campanella. | Menù → Più avanti. |
| `NotesScreen.vue` | Le note, dalla più recente, ognuna con la sua data: titolo, categoria, filtro in alto («Tutte», «Riservata» e le categorie); le riservate mostrano lo scudo e «Riservata» al posto del testo e si aprono con impronta o PIN. | Menù → Note. |
| `ArchiveScreen.vue` | Le giornate più vecchie delle tab, con quante task erano fatte; toccandone una si apre in sola lettura. | Menù → Archivio. |
| `ReadScreen.vue` | «Leggere»: i PDF importati, nell'elenco comune `MediaList.vue`; il «+» importa un PDF dal telefono, un tocco apre il lettore, dopo impronta o PIN se è riservato (vale per tutti gli elenchi dei media). | Menù → Leggere. |
| `PdfReaderScreen.vue` | Il lettore di un PDF: le pagine una sotto l'altra, la pagina ricordata, lo zoom con due dita, e lo schermo intero (quello comune, `FullscreenPager.vue`) con una pagina alla volta. Un PDF riservato protegge lo schermo e si richiude dopo un minuto fuori dall'app. | Leggere → un tocco su un PDF. |
| `ImagesScreen.vue` | «Immagini»: le immagini importate, nell'elenco comune `MediaList.vue`, con l'anteprima a sinistra. | Menù → Immagini. |
| `ImageViewerScreen.vue` | Le immagini a schermo intero, una alla volta, nell'ordine dell'elenco, le normali e le riservate mai insieme; usa `FullscreenPager.vue`. Quelle riservate proteggono lo schermo e si richiudono dopo un minuto fuori dall'app. | Immagini → un tocco su un'immagine. |
| `AudioScreen.vue` | «Audio»: gli audio importati, nell'elenco comune `MediaList.vue`, con la durata e «In ascolto» o «In pausa» su quello caricato. | Menù → Audio. |
| `VideoScreen.vue` | «Video»: i video importati, nell'elenco comune `MediaList.vue`, con un fotogramma a sinistra e la durata. | Menù → Video. |
| `VideoPlayerScreen.vue` | Il lettore di un video e il suo schermo intero, che è la stessa schermata con un altro aspetto: i tocchi sul video (ferma e riparte, 2× tenendo premuto), i comandi che spariscono, l'orientamento, «Riservata». | Un tocco su un video dell'elenco. |
| `PlayerScreen.vue` | Il lettore di un audio, sopra qualunque schermata; uscendo l'audio continua. Con un audio riservato protegge lo schermo. | Audio → un tocco su un audio. |
| `ExportScreen.vue` | Export in PDF, CSV o backup JSON, da condividere o salvare. Il backup chiede impronta o PIN se contiene qualcosa di riservato. | Menù → Esporta. |
| `SettingsScreen.vue` | Avvisi (orario, «Non disturbare», notifiche spente), Cestino, import di un backup, pulizia automatica dell'Archivio, versione dell'app. | Menù → Impostazioni. |
| `TrashScreen.vue` | Gli elementi eliminati, ognuno con l'icona del suo tipo, da ripristinare o eliminare per sempre. | Impostazioni → Apri il Cestino. |

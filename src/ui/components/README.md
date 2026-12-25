# src/ui/components — i pezzi dell'interfaccia

I componenti Vue usati dalle schermate. Riproducono i componenti del mockup con lo stile di `src/styles/base.css`.

| Componente | Cosa fa |
|---|---|
| `TopBar.vue` | La barra in alto: pulsante del menù (con il pallino rosso) oppure freccia indietro, e il titolo. |
| `ThemeButton.vue` | Il pulsante del tema nella barra della Giornata: la luna passa al tema scuro, il cerchio pieno torna al chiaro. |
| `DocumentSheet.vue` | Il pannello di un PDF, di un'immagine o di un audio: nome, categoria della sua sezione, «Riservata» ed «Elimina» (nel Cestino, con «Annulla»). Si apre tenendo premuta la riga in «Leggere», «Immagini» o «Audio»; è anche «Nuova immagine» o «Nuovo audio», durante l'import. |
| `NavDrawer.vue` | Il menù laterale: Giornata, Più avanti, Note, Archivio, poi Leggere, Immagini, Audio e Video (il gruppo dei media, tra due divisori), Esporta (con la data dell'ultimo backup) e Impostazioni. |
| `DayTabs.vue` | Le tre tab dei giorni con l'indicatore sotto quella scelta; si usano anche con le frecce della tastiera. |
| `TaskList.vue` | La lista di una giornata: le task da fare (riordinabili tenendo premuto) e la sezione "Completate (N)". |
| `TaskRow.vue` | Una riga: casella, titolo e riga di supporto (Importante con la campanella, categoria, scadenza, riporto). |
| `EmptyState.vue` | Icona, titolo e testo quando una lista è vuota. |
| `MediaList.vue` | L'elenco comune di «Leggere», «Immagini», «Audio» e «Video»: chip delle categorie della sezione, righe (con uno spazio a sinistra per l'anteprima, uno in testa per lo stato, e le pagine o la durata), avanzamento dell'import, stati vuoti, «File mancante» e «+». Ciò che è riservato ha lo scudo e il suo chip, e si apre o si modifica solo dopo impronta o PIN. |
| `MediaThumb.vue` | L'anteprima quadrata di un'immagine o di un video (56 punti), nell'elenco e nel pannello; un'icona se manca, lo scudo nell'elenco se è riservata. |
| `FullscreenPager.vue` | Lo schermo intero comune a PDF e immagini: una alla volta, il gesto che gira (anche da sopra i comandi), zoom, «Riduci», nome, numero e uscita. |
| `MiniPlayer.vue` | La barretta in basso finché un audio è caricato: titolo che apre il lettore, play o pausa, × che lo chiude, filo del punto raggiunto. |
| `SpeedControl.vue` | La velocità nel lettore degli audio: un tocco sul numero passa a quella dopo, tenerlo premuto apre una barra da trascinare. |
| `VideoControls.vue` | I comandi di un video: barra, tempi, velocità, «Riascolta piano», −10 s, play, +30 s; gli stessi nel lettore e, bianchi sul video, a schermo intero. |
| `Fab.vue` | Il pulsante tondo "+" in basso a destra. |
| `Snackbar.vue` | Il messaggio in basso con "Annulla". |
| `BottomSheet.vue` | Il contenitore dei pannelli che salgono dal basso. |
| `TaskSheet.vue` | Il pannello per creare o modificare una task, con l'interruttore «Importante» (permesso delle notifiche e, una volta, il dialog di «Non disturbare»), Rimanda, Porta in oggi ed Elimina. |
| `CategoryChips.vue` | Le chip della categoria nei pannelli della task, della nota e del documento: un tocco sceglie, la pressione lunga modifica o elimina, "Nuova" crea. |
| `DueChips.vue` | Le chip della scadenza: Domani, il prossimo lunedì, Scegli data. |
| `DatePickerDialog.vue` | Il calendario per scegliere la scadenza (settimana da lunedì, giorni passati disattivati). |
| `NoteSheet.vue` | Il pannello per scrivere, modificare o eliminare una nota: titolo, testo, categoria delle note e «Riservata» (schermo protetto mentre è aperta; dal filtro «Riservata» una nota nuova parte già riservata). |
| `ReservedSwitch.vue` | L'interruttore «Riservata» dei pannelli: si accende solo se il telefono ha un blocco schermo, altrimenti dice perché. |
| `CategorySheet.vue` | Il pannello della categoria, sopra quello della task, della nota o del documento: crearne una (nome, colore, forma) o modificarla ed eliminarla. |
| `ConfirmDialog.vue` | La finestra di conferma per le azioni che non si possono annullare, e per l'invito ad autorizzare «Non disturbare» («Non ora» / «Apri Impostazioni»). |
| `CategoryMark.vue` | Il segno di una categoria: la sua forma piena nel suo colore, al posto del pallino. |
| `AppIcon.vue` | Un'icona dell'app: un glifo di Material Symbols, o il disegno di «Audio» (Play con le onde), pieno nella voce attiva del menù. |
| `IconColorPicker.vue` | La sezione «Icona dell'app» delle Impostazioni: le sei anteprime tra cui scegliere lo sfondo. |
| `LaterIcon.vue` | L'icona di Più avanti: l'orologio con la freccia (`update`), lo stesso font della spunta di Giornata. |
| `ArchiveDay.vue` | Una giornata dell'Archivio in sola lettura. |

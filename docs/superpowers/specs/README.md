# docs/superpowers/specs — la spec

| File | Cosa contiene |
|---|---|
| `2026-12-09-sessiontracker-design.md` | La spec approvata della v1: obiettivi, cose escluse, comportamento di ogni parte (giornata, riporto, Più avanti, categorie, note, Archivio, Cestino, export), dati, privacy e architettura. Quando il piano e la spec non concordano, vale la spec. |
| `2026-12-11-note-categorie-icone-design.md` | L'estensione dopo la v1: note con titolo, categoria e «riservate» (impronta o PIN), categorie con forma e colore scelti dall'utente e gestite dai chip, icone di Giornata e Più avanti. Dove non concorda con la spec della v1, vale questa. |
| `2026-12-19-categorie-speciali-avvisi-design.md` | La 1.1, prima parte: Riservata (note) e Importante (task) come categorie speciali con interruttore e simbolo, e l'avviso il giorno prima per le task importanti, anche con «Non disturbare». |
| `2026-12-19-leggere-pdf-design.md` | La 1.1, seconda parte: «Leggere», il lettore di PDF. Import dal telefono, elenco diviso per categorie, lettura a scorrimento, schermo intero con una pagina alla volta e il gesto per girarla. Qui si decidono anche **le categorie dei media**, condivise con Immagini, Audio e Video. |
| `2026-12-23-immagini-design.md` | La 1.1, terza parte: «Immagini». Elenco come quello di Leggere con una piccola anteprima, nome chiesto subito all'import, schermo intero in cui si scorre da un'immagine all'altra; dati nella tabella `documents` e pezzi in comune con Leggere. |
| `2026-12-24-audio-design.md` | La 1.1, quarta parte: «Audio». Ascolto anche a schermo spento con Media3, barretta in tutte le schermate, «Riascolta piano» (indietro di 2 secondi a 0,5×), categorie come playlist, punto ricordato per ogni audio e le regole per non perderlo. |
| `2026-12-25-riservata-media-design.md` | «Riservata» anche in Leggere, Immagini e Audio: chip, scudo e impronta come nelle Note, file normali e riservati in due gruppi che non si mescolano, «Audio riservato» fuori dall'app, la chiusura dopo un minuto e cosa succede con backup e Cestino. |
| `2026-12-25-video-design.md` | La 1.1, quinta parte (bozza, da approvare): «Video». Riproduzione con l'elemento `<video>` e un nostro lettore per i file oltre 2 GB, copia fatta in Java che si può annullare, schermo intero che si gira da solo in orizzontale, pausa uscendo dall'app, punto ricordato per ogni video. |

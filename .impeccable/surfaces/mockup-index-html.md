---
version: 1
slug: "mockup-index-html"
primary_target: "mockup/index.html"
related_targets: []
---

## Surface

Mockup cliccabile di SessionTracker (prototipo HTML usa e getta, formato telefono 390×844). Modalità: Operate. Schermate: Giornata, Nuova task, Menù laterale, Più avanti. Fonte: `docs/design/2026-12-10-sessiontracker-brief.md` (confermato) e la spec approvata.

## Job

Lo studente proprietario, sul telefono Android, a sprazzi durante la giornata: capire cosa resta oggi e cosa scade, spuntare, aggiungere in pochi tocchi. Contenuti d'esempio inventati, dal suo mondo (studio, ProgettoArcieri2, giochi, video).

## Open decisions

- Colori delle categorie: palette armonizzata con lo schema M3, decisa in questo build.
- Libreria Material 3 per Vue: nel piano di implementazione, non qui.

## Direction contract

THESIS: lo standard Android delle task, al livello di Microsoft To Do e Todoist: una giornata che si legge in due secondi e si spunta col pollice. Rifiuta ogni mondo visivo proprio, decorazione o controllo che un utente Android non riconosca al volo.

OWN-WORLD: Material 3 in purezza. Superfici tonali (surface, surface-container), primary viola baseline come riserva del colore dinamico, colori di categoria custom armonizzati; Roboto sulla scala tipografica M3; Material Symbols Rounded; tab primarie, liste a due righe, chip, FAB, drawer modale, bottom sheet, snackbar; tema chiaro e scuro di pari livello.

STORY: apri, vedi subito cosa resta oggi e cosa scade, spunti ciò che hai fatto, aggiungi col +, ritrovi le cose a lungo termine in Più avanti dal menù.

FIRST VIEWPORT: barra in alto con menù e titolo "Oggi"; tab primarie Lun 7 · Mar 8 · Oggi; lista a due righe con casella a sinistra, titolo, riga di supporto con categoria colorata, scadenza e riporto "(da ieri)"; "Completate (2)" in fondo; FAB + in basso a destra, azione primaria. Interazione firma: spuntare fa riempire la casella, barra il titolo e fa scivolare la riga in Completate (200 ms, easing enfatizzato). Grammatica di movimento: asse condiviso orizzontale tra i giorni, pannelli che salgono dal basso, 150-250 ms; con animazioni ridotte, cambi istantanei.

FORM: lo standard della categoria (canon), scelto dall'utente al posto della direzione sorteggiata; fuori dalla mia lista ordinata. seed:b387734585921f6c

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

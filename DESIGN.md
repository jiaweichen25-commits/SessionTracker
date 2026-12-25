---
name: SessionTracker
description: Le task della giornata su Android, in Material 3 puro, lette in due secondi e spuntate col pollice.
colors:
  primary: "#6750A4"
  on-primary: "#FFFFFF"
  primary-container: "#EADDFF"
  on-primary-container: "#4F378B"
  secondary-container: "#E8DEF8"
  on-secondary-container: "#4A4458"
  error: "#B3261E"
  warn: "#8A5100"
  surface: "#FEF7FF"
  on-surface: "#1D1B20"
  on-surface-variant: "#49454F"
  surface-container-low: "#F7F2FA"
  surface-container: "#F3EDF7"
  surface-container-high: "#ECE6F0"
  surface-container-highest: "#E6E0E9"
  outline: "#79747E"
  outline-variant: "#CAC4D0"
  inverse-surface: "#322F35"
  inverse-on-surface: "#F5EFF7"
  inverse-primary: "#D0BCFF"
  scrim: "rgba(0,0,0,.32)"
  cat-1: "#2E7D32"
  cat-2: "#1A73E8"
  cat-3: "#C75D00"
  cat-4: "#00796B"
  cat-5: "#C2185B"
  cat-6: "#7B5800"
  cat-7: "#3F51B5"
  cat-8: "#80868B"
  cat-9: "#7A9400"
  cat-10: "#0089A8"
  cat-11: "#8E24AA"
  cat-12: "#D417E0"
  cat-13: "#1D1B20"
  primary-dark: "#D0BCFF"
  on-primary-dark: "#381E72"
  primary-container-dark: "#4F378B"
  on-primary-container-dark: "#EADDFF"
  secondary-container-dark: "#4A4458"
  on-secondary-container-dark: "#E8DEF8"
  error-dark: "#F2B8B5"
  warn-dark: "#FFB869"
  surface-dark: "#141218"
  on-surface-dark: "#E6E0E9"
  on-surface-variant-dark: "#CAC4D0"
  surface-container-low-dark: "#1D1B20"
  surface-container-dark: "#211F26"
  surface-container-high-dark: "#2B2930"
  surface-container-highest-dark: "#36343B"
  outline-dark: "#938F99"
  outline-variant-dark: "#49454F"
  inverse-surface-dark: "#E6E0E9"
  inverse-on-surface-dark: "#322F35"
  inverse-primary-dark: "#6750A4"
  scrim-dark: "rgba(0,0,0,.5)"
  cat-1-dark: "#81C995"
  cat-2-dark: "#8AB4F8"
  cat-3-dark: "#FCAD70"
  cat-4-dark: "#4DD0C4"
  cat-5-dark: "#F48FB1"
  cat-6-dark: "#E2C36B"
  cat-7-dark: "#9FA8DA"
  cat-8-dark: "#9AA0A6"
  cat-9-dark: "#D4F04A"
  cat-10-dark: "#4DD9FF"
  cat-11-dark: "#C77DFF"
  cat-12-dark: "#F564FF"
  cat-13-dark: "#FFFFFF"
typography:
  headline-large:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 400
    lineHeight: "40px"
  title-large:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 400
    lineHeight: "28px"
  body-large:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  body-medium:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  body-small:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
  label-large:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "20px"
    letterSpacing: "0.1px"
  label-medium:
    fontFamily: "Roboto, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
rounded:
  checkbox: "2px"
  extra-small: "4px"
  small: "8px"
  medium: "12px"
  large: "16px"
  full: "20px"
  extra-large: "28px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  row-min: "56px"
  touch: "48px"
  fab-clearance: "104px"
components:
  top-app-bar:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.title-large}"
    height: "64px"
  top-app-bar-scrolled:
    backgroundColor: "{colors.surface-container}"
  tab:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-large}"
    height: "48px"
  tab-selected:
    textColor: "{colors.primary}"
  list-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-large}"
    padding: "8px 16px 8px 0"
    height: "56px"
  checkbox-checked:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.checkbox}"
    size: "18px"
  button-filled:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-large}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "40px"
  button-text:
    textColor: "{colors.primary}"
    typography: "{typography.label-large}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "40px"
  button-tonal:
    backgroundColor: "{colors.secondary-container}"
    textColor: "{colors.on-secondary-container}"
    typography: "{typography.label-large}"
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "40px"
  fab:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    rounded: "{rounded.large}"
    size: "56px"
  chip-filter:
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-large}"
    rounded: "{rounded.small}"
    padding: "0 16px"
    height: "32px"
  chip-filter-selected:
    backgroundColor: "{colors.secondary-container}"
    textColor: "{colors.on-secondary-container}"
    padding: "0 16px 0 8px"
  text-field-outlined:
    textColor: "{colors.on-surface}"
    typography: "{typography.body-large}"
    rounded: "{rounded.extra-small}"
    padding: "15px 16px"
    height: "56px"
  navigation-drawer:
    backgroundColor: "{colors.surface-container-low}"
    width: "320px"
    padding: "12px"
  nav-item-active:
    backgroundColor: "{colors.secondary-container}"
    textColor: "{colors.on-secondary-container}"
    typography: "{typography.label-large}"
    rounded: "{rounded.extra-large}"
    height: "56px"
  bottom-sheet:
    backgroundColor: "{colors.surface-container-low}"
    rounded: "{rounded.extra-large}"
    padding: "0 16px"
  date-picker-dialog:
    backgroundColor: "{colors.surface-container-high}"
    rounded: "{rounded.extra-large}"
    width: "328px"
  snackbar:
    backgroundColor: "{colors.inverse-surface}"
    textColor: "{colors.inverse-on-surface}"
    typography: "{typography.body-medium}"
    rounded: "{rounded.extra-small}"
    padding: "6px 8px 6px 16px"
    height: "48px"
---

# Design System: SessionTracker

## Overview

**Creative North Star: "La giornata in due secondi"**

SessionTracker non ha un mondo visivo proprio, per scelta dell'utente: è Material 3 in purezza, al livello di cura di Microsoft To Do e Todoist. Ogni elemento è un componente che un utente Android riconosce al volo (barra in alto, tab primarie, liste a due righe, chip, FAB, menù laterale modale, pannello dal basso, snackbar, selettore di data). L'originalità non sta nella forma ma nella precisione: la giornata si legge in due secondi, si spunta col pollice, e niente sulla schermata chiede attenzione senza motivo.

La densità è quella di una lista Material: righe da almeno 56px, margine laterale di 16px, una sola colonna. La profondità è tonale (superfici `surface` e `surface-container`), le ombre esistono solo dove M3 le prevede. Il colore è scarso e funzionale: il primary viola baseline fa da riserva al colore dinamico di Android 12+, le categorie hanno una loro palette armonizzata di dodici colori, le scadenze usano warn ed error solo quando servono. Tema chiaro e tema scuro sono di pari livello e seguono l'impostazione del telefono.

Rifiutati esplicitamente: interfaccia carica, effetti decorativi, controlli in stile iPhone, qualsiasi cosa che un utente Android non riconosca al volo.

**Key Characteristics:**
- Material 3 standard, senza stravaganze: componenti, ruoli colore e scala tipografica M3.
- Superfici tonali al posto delle ombre; ombre solo su FAB, snackbar e riga sollevata durante il trascinamento.
- Colore come informazione: primary per lo stato attivo, warn ed error per le scadenze, palette di categoria per il segno della categoria.
- Movimento breve e standard (150-350ms, easing enfatizzato in entrata), azzerato con le animazioni ridotte.
- Aree da toccare di almeno 48px; contrasto del testo almeno 4.5:1.

## Colors

Lo schema baseline di Material 3 (viola) come riserva del colore dinamico, più una palette di dodici colori di categoria e un colore di attenzione per le scadenze, ciascuno con valore chiaro e scuro.

### Primary
- **Viola Baseline** (`primary`, scuro `primary-dark`): casella spuntata, tab selezionata e il suo indicatore, etichetta del riporto ("Da ieri", "Da N giorni", "Riportata"), pulsante pieno "Salva", giorno selezionato nel selettore di data, bordo del campo a fuoco, cursore. È la riserva: su Android 12+ la sostituisce il colore dinamico preso dallo sfondo del telefono, e tutti i ruoli `primary*`, `secondary*` e `surface*` seguono il colore dinamico.
- **Lavanda Contenitore** (`primary-container`): solo il FAB "+".

### Secondary
- **Malva Tonale** (`secondary-container`): voce attiva del menù laterale, chip selezionato, pulsante tonale "In oggi", lampeggio della riga appena portata in oggi.

### Tertiary
- **Ambra Scadenza** (`warn`, scuro `warn-dark`): scadenza entro 2 giorni o oggi; testo "Ultimo backup" quando è vecchio. Non è un ruolo M3 di serie: è un colore custom, scelto per contrasto 4.5:1 su `surface` in entrambi i temi.
- **Rosso Errore** (`error`, scuro `error-dark`): scadenza passata ("Scaduta ieri", "Scaduta lun 7"), pallino rosso sul pulsante menù e sulla voce "Più avanti", azione "Elimina".

### Categorie
- **Verde Studio** (`cat-1`), **Blu Progetti** (`cat-2`), **Arancio Distrazioni** (`cat-3`), **Verde Acqua** (`cat-4`), **Magenta** (`cat-5`), **Indaco** (`cat-7`), **Grigio** (`cat-8`), **Lime** (`cat-9`), **Ciano** (`cat-10`), **Viola Acceso** (`cat-11`), **Fucsia** (`cat-12`), **Nero** (`cat-13`, bianco nel tema scuro), ciascuno con la variante `-dark`. **Senape** (`cat-6`) non si sceglie più: resta alle categorie che ce l'hanno. Il rosso non c'è di proposito: è della scadenza passata. Le prime tre sono le categorie predefinite delle task. Il colore di ogni categoria, delle task o delle note, lo sceglie l'utente quando la crea. Compaiono solo nel segno della categoria (forma da 16px), mai come sfondo o testo.

### Neutral
- **Carta Lilla** (`surface`): sfondo di schermata, righe, barra in alto a riposo.
- **Contenitori** (`surface-container-low` / `surface-container` / `surface-container-high`): rispettivamente menù laterale e pannello dal basso; barra in alto e tab quando il contenuto è scorso, e il riquadro "Hai finito tutto per oggi"; dialog del selettore di data e riga sollevata.
- **Inchiostro** (`on-surface`): titoli delle task e testo principale. **Inchiostro Tenue** (`on-surface-variant`): riga di supporto, tab non selezionate, intestazioni di sezione, titoli delle task fatte.
- **Contorni** (`outline` per bordi di campi e chip non selezionati; `outline-variant` per divisori, bordo sotto le tab e barra di scorrimento).
- **Inverso** (`inverse-surface`, `inverse-on-surface`, `inverse-primary`): solo la snackbar e la sua azione "Annulla".

### Named Rules
**La Regola delle Tre Scadenze.** Una scadenza è neutra (`on-surface-variant`, icona `event`) oltre i 2 giorni; diventa `warn` (icona `schedule`) entro 2 giorni o se scade oggi; diventa `error` (icona `error`) quando è passata. Vale sia nella Giornata sia in Più avanti. La soglia dei 7 giorni non colora mai una riga: accende solo il pallino rosso sul pulsante menù e sulla voce "Più avanti" del menù.

**La Regola della Forma.** La categoria si mostra con il suo segno, una forma piena da 16px (stella ed esagono, Material Symbols `star` e `hexagon`; rombo, cuore, mezzaluna, semicerchio e fulmine, disegnati in `src/ui/shapes.ts`) nel suo colore, più il nome, dentro la riga di supporto. Forma e colore li sceglie l'utente; la forma di partenza è la stella. Cerchio, quadrato e triangolo non si scelgono più: restano alle categorie che li hanno. A 14px l'esagono si confonde con il cerchio, quindi mai sotto i 16px. Mai chip colorati nelle righe, mai testo o sfondo nel colore di categoria. I chip di categoria esistono solo nei pannelli della task e della nota, come selettore, e in cima alla schermata Note, come filtro.

**La Regola delle Categorie Fisse.** I colori di categoria non seguono il colore dinamico: sono custom e armonizzati, e cambiano solo tra tema chiaro e scuro.

## Typography

**Font:** Roboto (con system-ui, sans-serif), pesi 400 e 500.
**Icone:** Material Symbols Rounded, 24px (16px nella riga di supporto, 18px nei chip), riempite solo nello stato attivo.

**Character:** la scala tipografica M3 senza variazioni: nessuna dimensione fuori scala, nessun terzo peso. In app i valori sono in sp, così il testo segue la dimensione del carattere scelta nel telefono.

### Hierarchy
- **Headline large** (400, 32px/40px): solo la data scelta nel selettore di data.
- **Title large** (400, 22px/28px): titolo della barra in alto ("Mercoledì 9", "Martedì 8", "Più avanti"), titolo del pannello dal basso, titolo degli stati vuoti.
- **Body large** (400, 16px/24px): titolo della task (al massimo due righe, poi i puntini), testo nei campi, azioni del pannello ("Rimanda a Più avanti", "Elimina").
- **Body medium** (400, 14px/20px): riga di supporto delle righe, snackbar, testo degli stati vuoti (al massimo 30ch).
- **Body small** (400, 12px/16px): seconda riga nel menù ("Ultimo backup: 3 giorni fa").
- **Label large** (500, 14px/20px, 0.1px): tab, pulsanti, chip, voci del menù, intestazioni di sezione ("Completate (N)", gruppi di Più avanti).
- **Label medium** (500, 12px/16px): conteggio a destra delle intestazioni di gruppo.

### Named Rules
**La Regola della Scala M3.** Ogni testo usa uno dei sette ruoli sopra. Se serve un'enfasi, si cambia ruolo o colore, non si inventa una dimensione.

## Layout

Una colonna a tutta larghezza, schermo fino ai bordi sotto le barre di sistema. Struttura della Giornata, dall'alto: barra in alto (64px), tab primarie a larghezza uguale (48px, bordo inferiore `outline-variant`), contenuto che scorre, FAB in basso a destra a 16px dai bordi. Il contenuto ha 8px sopra e 104px sotto, così l'ultima riga non finisce mai sotto il FAB.

Ritmo: 4 / 8 / 12 / 16 / 24px. Margine laterale di 16px; colonna della casella da 56px con area di tocco di 48px; righe da almeno 56px; intestazioni di sezione da 48px. Quando il contenuto scorre, barra e tab passano a `surface-container`.

Più avanti ha la stessa struttura senza tab: barra con freccia indietro, gruppi per categoria con intestazione (segno della categoria, nome, conteggio a destra; "Senza categoria" senza segno), righe senza casella con il pulsante "In oggi" a destra.

## Elevation & Depth

Profondità tonale prima di tutto: menù laterale e pannello dal basso stanno su `surface-container-low`, il dialog su `surface-container-high`, sopra uno scrim (`scrim`). Le ombre sono quelle dei livelli M3 e appaiono solo su tre elementi.

### Shadow Vocabulary
- **Livello 3, FAB** (`box-shadow: 0 1px 3px rgba(0,0,0,.3), 0 4px 8px 3px rgba(0,0,0,.15)`; al passaggio `0 2px 3px rgba(0,0,0,.3), 0 6px 10px 4px rgba(0,0,0,.15)`).
- **Livello 2, snackbar e riga sollevata** (`box-shadow: 0 2px 6px 2px rgba(0,0,0,.15), 0 1px 2px rgba(0,0,0,.3)`): la snackbar sempre; la riga solo mentre la si trascina per riordinarla, insieme a `surface-container-high` e angoli di 4px.

### Named Rules
**La Regola Tonale.** Barre, righe, menù, pannelli e dialog non hanno ombra: si separano col colore della superficie. Un'ombra su qualcos'altro è un errore.

## Shapes

La scala degli angoli M3, applicata per componente: 2px la casella; 4px campi, snackbar e riga sollevata; 8px chip; 12px riquadri e azioni del pannello; 16px FAB e bordo destro del menù laterale; 20px (pillola) pulsanti; 28px pannello dal basso (solo angoli in alto), dialog e voci del menù (pillola). Cerchi per pulsanti icona, giorni del selettore, colori del pannello della categoria, pallini di avviso. L'indicatore della tab è alto 3px, largo quanto l'etichetta, con angoli superiori arrotondati.

Le maniglie dello stato (passaggio 8%, pressione 12%) riempiono la stessa forma dell'elemento; sui pulsanti icona e sulla casella sono un cerchio da 40px.

## Components

### Riga della task (componente firma)
Lista a due righe M3. A sinistra la casella (18px, bordo 2px `on-surface-variant`, angoli 2px) in una colonna da 56px; poi il titolo in body large, al massimo due righe; sotto la riga di supporto in body medium `on-surface-variant`, con gli elementi separati da "·": segno e nome della categoria, scadenza con icona da 16px, riporto ("Da ieri", "Da N giorni", o "Riportata" nei giorni passati). Senza categoria non c'è etichetta.
- **Riporto in viola:** l'etichetta del riporto è in `primary`. Portare avanti le task non finite è il lavoro dell'app, non un errore: si nota senza allarmare. Il rosso resta solo per una scadenza fissata e mancata.
- **Spunta:** la casella si riempie di `primary` con il segno che cresce (250ms, enfatizzato), il titolo si barra con una linea da 1.5px (220ms), poi la riga scivola in "Completate" (260ms, enfatizzato).
- **Fatta:** titolo `on-surface-variant` e barrato; niente scadenza né riporto.
- **Tocco sulla riga:** apre il pannello di modifica. **Pressione lunga (450ms):** solleva la riga per riordinarla.
- **Eliminazione:** solo dal pannello della task ("Elimina", in `error`), seguita dalla snackbar "Task eliminata" con "Annulla".
- **Importante:** una task importante apre la riga di supporto con la campanella `notification_important` (16px, a linee) e la parola "Importante", in `on-surface-variant`, prima della categoria. Sulla task fatta sparisce, ma resta salvato.

### Categorie speciali
Due categorie fisse, che non si creano, non si modificano e non si eliminano: **Riservata** per le note e per i file di Leggere, Immagini, Audio e Video, e **Importante** per le task. Si mettono e si tolgono con un interruttore nel pannello e convivono con una categoria normale (al massimo due categorie). Il loro segno è un'icona a linee di Material Symbols, non una forma colorata, sempre in `on-surface-variant`: lo scudo con il lucchetto (`shield_lock`) per Riservata, la campanella con il "!" (`notification_important`) per Importante. Non compaiono tra i chip delle categorie normali dei pannelli.

### Sezione "Completate (N)"
Dopo un divisore, intestazione in label large con freccia che ruota (200ms): aperta di default, richiudibile. Se non resta nulla da fare, sopra la lista compare il riquadro `surface-container` (angoli 12px) "Hai finito tutto per oggi." con l'icona `done_all` in `primary`.

### Riga della nota
Con il titolo: il titolo in body large, sotto l'inizio del testo su una riga in body medium `on-surface-variant` (tagliato con "…"), poi segno e nome della categoria · data. Senza titolo: il testo su due righe al massimo, poi categoria · data. Una nota riservata mostra il titolo (o "Nota riservata") e **nessun testo**: nella riga di supporto, lo scudo `shield_lock` da 16px con la parola "Riservata" sta **prima** della categoria normale, perché Riservata è una categoria, non una didascalia — `[scudo] Riservata · ■ Pensieri · mer 9 dic`. Si apre con impronta o PIN del telefono. Elenco filtrato vuoto: "Nessuna nota in questa categoria".

### Riga di Più avanti
Stessa riga senza casella (16px a sinistra) e senza segno della categoria (è nell'intestazione del gruppo); una task importante ha la campanella e "Importante" prima della scadenza, senza un gruppo suo; come azione diretta, a destra, il pulsante tonale "In oggi", che porta la task nella giornata e mostra la snackbar "Portata in oggi" con "Annulla".

### Buttons
- **Shape:** pillola (20px), alti 40px, label large; area di tocco estesa a 48px dove serve.
- **Pieno:** `primary` su `on-primary`, 0 24px ("Salva"); disabilitato con `on-surface` al 12% e testo al 38%.
- **Testo:** `primary`, 0 12px ("Annulla", "OK", "Aggiungi").
- **Tonale:** `secondary-container`, 0 16px ("In oggi").
- **Stati:** strato del colore del testo all'8% al passaggio e al 12% alla pressione (150ms); fuoco da tastiera con contorno 3px `primary`.

### FAB
56px, angoli 16px, `primary-container`, icona `add`, ombra livello 3. Quando c'è la snackbar sale di 48px (250ms, enfatizzato).

### Chips
- **Filtro (categoria, scadenza):** 32px, angoli 8px, bordo `outline`, testo `on-surface-variant`; selezionato senza bordo su `secondary-container`, con il segno di spunta a sinistra. I chip di categoria portano il segno della categoria.
- **Chip di categoria nei pannelli:** un tocco sceglie o toglie; la pressione lunga (450ms, annullata se il dito si sposta di più di 10px), il menù contestuale o Maiusc+F10 aprono il pannello della categoria. Sotto i chip, in body small `on-surface-variant`: "Tieni premuta una categoria per modificarla."
- **Filtro della schermata Note:** sotto la barra, una fila che scorre di lato e c'è sempre: "Tutte", "Riservata" con lo scudo in `on-surface-variant`, poi un chip per ogni categoria delle note. Con "Riservata" il + crea una nota già riservata, senza categoria normale.
- **Filtro delle schermate Leggere, Immagini, Audio e Video:** come quella delle Note: "Tutti" (in Immagini "Tutte"), "Riservata" con lo scudo, poi un chip per ogni categoria di quella sezione. Con "Riservata" il + importa file già riservati, senza categoria normale. Filtra e basta: la pressione lunga non fa niente; queste categorie si creano dal pannello di un PDF, di un'immagine, di un audio o di un video.
- **Assist ("+ Nuova"):** testo `on-surface` con icona in `primary`; apre il pannello della categoria.

### Inputs / Fields
- **Style:** campo con contorno, 56px, bordo 1px `outline`, angoli 4px, etichetta flottante che sale e si riduce al 75%.
- **Focus:** bordo 2px `primary`, etichetta in `primary`.

### Navigation
- **Barra in alto:** pulsante menù (o freccia indietro) e titolo in title large; pallino rosso da 6px sul menù quando una scadenza di Più avanti è entro 7 giorni. Nella Giornata, a destra, il pulsante del tema: la luna (`dark_mode`) passa al tema scuro, il cerchio pieno (`circle` riempito) torna al chiaro. Al primo avvio il tema segue il telefono, poi resta quello scelto.
- **Tab primarie:** tre, "Lun 7 · Mar 8 · Mer 9": anche il giorno corrente si chiama con la sua data, a destra e selezionato all'apertura; il titolo della barra è la data intera ("Mercoledì 9"); selezionata in `primary` con indicatore da 3px; anche lo scorrimento orizzontale sul contenuto cambia giorno.
- **Menù laterale modale:** largo 320px (massimo larghezza meno 56px), `surface-container-low`, angoli 16px a destra. Voci pillola da 56px: la voce attiva su `secondary-container` con l'icona riempita. Note ha il pennino (`ink_pen`) e Archivio lo scaffale (`shelves`). Dopo Archivio un gruppo a sé, tra **due divisori**, uno sopra e uno sotto: «Leggere» con l'icona `auto_stories`, «Immagini» con `photo_library`, «Audio» con Play e le onde e «Video» con quattro angoli e un pallino dentro un cerchio, tutte e due disegnate (`AppIcon.vue`). Quella di Video è **uguale anche da attiva**: linee da 1,7 e il pallino sempre pieno, nel colore delle altre icone e mai rosso. Poi "Esporta" (con "Ultimo backup" in body small) e "Impostazioni" in fondo.
- **Icone di Giornata e Più avanti:** Giornata è il cerchio con la spunta (`task_alt`), anche per "Porta in oggi". Più avanti è l'orologio con la freccia (`update`), scelto dall'utente il 2026-12-23, anche per "Rimanda a Più avanti" e per lo stato vuoto di Più avanti. Sono due glifi dello stesso font, quindi tratto e grandezza sono identici. L'orologio dice il tempo che passa, non una direzione: in Più avanti le cose aspettano il loro momento.
- **Lettore di PDF:** barra in alto con Indietro, il nome del PDF e, a destra, lo schermo intero con l'icona a quattro angoli (`fullscreen`, e `fullscreen_exit` per tornare: mai le frecce oblique `open_in_full`). Sotto, le pagine una sotto l'altra su `surface-container-highest`, ognuna bianca con l'ombra di livello 1.
  **A schermo intero** la pagina **riempie la larghezza** dello schermo, su fondo nero, una alla volta; se viene più alta dello schermo, dentro si scorre (spec §7.5, cambiata il 2026-12-20). Un dito deve quindi fare due mestieri, e si decide dalla **direzione**: dopo 8px, prevalentemente di lato (`|dx| > 1,2·|dy|`, come nella Giornata) gira pagina, prevalentemente in verticale scorre dentro la pagina. **I comandi stanno sopra il foglio, non sul nero attorno:** una cornice invisibile grande quanto la pagina che si vede li porta con sé, perché tenere da parte una fascia nera solo per loro sarebbe spazio sprecato; con la pagina ingrandita la cornice si ferma ai bordi dello schermo. Siccome poggiano sul bianco, hanno tutti sfondo nero al 70% e contenuto bianco (al 55% il bianco sotto li schiariva e il numero di pagina si leggeva male): in basso a destra il numero di pagina («4 / 32») in una pillola e il pulsantino `fullscreen_exit` da 48px con angoli 14px. Spariscono dopo 2,5 s senza tocchi e tornano a un tocco; **spariti non ricevono tocchi**, così un tocco in basso a destra non fa uscire per sbaglio. Con la pagina ingrandita compare in basso a sinistra «Riduci» (`zoom_out`), una pillola da 36px, che **non sparisce mai**: da uno stato in cui si entra si deve poter uscire con un comando visibile.
  **Il gesto per girare pagina** parte dentro la pagina, anche da sopra i comandi, mai nella fascia di 24px ai lati, che è di Android. Mentre il dito trascina, una freccia (`chevron_left` / `chevron_right`) esce dal bordo da cui è partito, bianca al 92%, alta 60px e larga 44px, con il lato esterno arrotondato a 30px. Comanda la direzione: verso sinistra la pagina dopo, verso destra quella prima, oltre un quinto della larghezza; basta anche un colpetto veloce, più corto.
- **Riga di un'immagine:** come quella di un PDF, con davanti l'anteprima quadrata da 56px, angoli 8px, ritagliata al centro; senza anteprima, il glifo `image` in `on-surface-variant` su `surface-container-highest`. Sotto il nome, il segno e il nome della categoria e la data di import. Un'immagine riservata ha lo scudo `shield_lock` al posto dell'anteprima, come una nota riservata non mostra il testo.
- **Riga di un file riservato** (PDF, immagine, audio, video): il nome resta, e nella riga di supporto lo scudo da 16px con "Riservata" sta prima della categoria normale, come nelle Note. Aprirlo o tenerlo premuto chiede impronta o PIN.
- **Immagine a schermo intero:** gli stessi comandi, lo stesso gesto e lo stesso zoom del lettore di PDF. In più, in alto a sinistra, il **nome** in una pillola nera al 70% con testo bianco, su una riga sola con i puntini; sparisce e ricompare con gli altri comandi. L'immagine riempie la larghezza su fondo nero e ha il bianco dietro, perché un PNG trasparente con scritte nere si legga. La cornice dei comandi è alta almeno 128px: con un'immagine bassa e larga il nome e il pulsantino non si coprono. Un'immagine che non si apre mostra `broken_image` e «Questa immagine non si apre.» in bianco sul nero.
- **Riga di un audio:** come quella di un PDF, con la durata al posto delle pagine. L'audio caricato ha in testa alla riga di supporto il glifo `graphic_eq` e «In ascolto», o «In pausa», in `primary`.
- **Lettore di un audio:** barra in alto con il solo Indietro; al centro l'icona di Audio da 48px su un quadrato da 112px, angoli 28px, `surface-container-highest`, che sparisce sotto i 500px di altezza. I comandi stanno **in basso**, dove arriva il pollice: nome in title large (al massimo tre righe), categoria con il posto nella playlist («1 di 3»), barra del punto, tempo e durata. Sotto, a sinistra la velocità e a destra «Riascolta piano», in diagonale rispetto ai tre tasti: precedente e prossimo da 56px, spenti al 38% ai capi della playlist, e in mezzo play da 72px, pieno `primary`. «Riascolta piano» è la freccia `replay` con un 2 dentro, su `secondary-container` mentre va piano.
- **Barra da trascinare** (punto dell'audio e velocità): traccia da 4px, piena in `primary` fino al cursore e poi `surface-container-highest`, cursore tondo da 20px, area di tocco da 48px. Trascinando il punto si muove solo il tempo scritto: l'audio salta al rilascio.
- **Velocità:** da chiusa è solo il numero («1×», label large da 16px, cifre a larghezza fissa). Un tocco passa alla velocità dopo, in giro: 0,5 → 1 → 1,5 → 2. Tenendolo premuto 450ms si allunga su `surface-container-high` in una barra da 0,5× a 2×, a passi di 0,05, che si trascina subito senza staccare il dito; si richiude toccando altrove.
- **Barretta dell'audio:** in basso finché un audio è caricato, alta 64px più la barra di Android, `surface-container-high`, **senza ombra** (Regola Tonale), con un filo di 2px in alto che dice il punto. Titolo in label large su una riga, che apre il lettore; play o pausa; × per chiudere. Le schermate si accorciano, quindi non copre niente: il FAB resta a 16px sopra di lei e la snackbar sta in mezzo. Non c'è nel lettore dell'audio, in quello dei video né a schermo intero. Compare e sparisce senza animazione.
- **Riga di un video:** come quella di un'immagine, con la durata; senza anteprima c'è l'icona di Video.
- **Import di un video:** nel riquadro dell'avanzamento, accanto alla barra, «Annulla» come pulsante di testo. C'è solo per i video, e si vede da tutte le sezioni.
- **Lettore di un video:** sempre verticale. Barra in alto con il solo Indietro; sotto, il video su nero, largo quanto lo schermo e alto al massimo metà; in basso a destra sul video `fullscreen`, 48px, angoli 14px, nero al 60%. I comandi stanno in basso, negli stessi posti di Audio; al posto di precedente e prossimo ci sono `replay_10` e `forward_30`. Trascinando la barra il video mostra già quel punto. Un tocco sul video lo ferma o lo fa ripartire.
- **Video a schermo intero:** lo stesso video e gli stessi comandi, bianchi su un velo nero al 45%: nome in alto, tasti al centro, barra con i tempi ai lati, poi velocità, «Riascolta piano» e `fullscreen_exit` in basso a destra. Un video largo gira lo schermo, uno verticale o quadrato no. I comandi spariscono dopo 2,5 s mentre va e restano in pausa, alla fine e trascinando; un tocco li mostra o li toglie.
- **2× tenendo premuto** sul video (450ms, con una breve vibrazione): in alto al centro una pillola nera al 60% con «2×» e `fast_forward`; a schermo intero i comandi intanto si tolgono. Alzando il dito torna la velocità di prima.
- **Impostazioni:** Avvisi, Icona dell'app, Cestino, Importa backup, Pulizia automatica dell'Archivio, Informazioni. Le categorie non ci sono: si gestiscono dai chip. **Avvisi:** "Orario degli avvisi" (icona `schedule`) con il campo dell'ora a destra su `surface-container-highest`, che apre il selettore dell'ora del telefono; "Avvisi con Non disturbare" (`do_not_disturb_on`) con "Consentiti" o "Non consentiti", che apre l'impostazione di Android; "Notifiche spente" (`notifications_off`) solo se le notifiche dell'app sono negate. **Icona dell'app:** sei anteprime tonde da 44px in una riga, con il nome sotto (12px); quella scelta ha un anello `primary` da 3px staccato di 2px.

### Pannello dal basso e dialog
- **Pannello:** `surface-container-low`, angoli 28px in alto, maniglia 32×4px, titolo in title large, azioni a tutta larghezza da 56px separate da un divisore, piede con pulsanti a destra. Si apre con la tastiera già sul titolo.
- **Pannello della categoria:** si apre sopra il pannello della task o della nota, che resta sotto con quello che c'era scritto; Indietro chiude prima lui. "Nuova categoria" o "Modifica categoria": campo "Nome" (24 caratteri), "Colore" (dodici cerchi da 48px ordinati per tinta, nessuno scelto in una categoria nuova: "Salva" si attiva con nome e colore), "Forma" (sette pulsanti da 48px, quello scelto su `secondary-container`, le forme disegnate nel colore scelto), "Elimina" solo in modifica, con conferma.
- **Pannello della nota:** "Titolo" (facoltativo, 80 caratteri), "Nota", "Categoria" con i chip delle categorie delle note, l'interruttore "Riservata" (switch M3 su una riga da 56px che è tutta il pulsante; lo stesso nel pannello di un PDF, di un'immagine, di un audio e di un video), "Elimina" per una nota esistente. Una nota riservata vuole il titolo: sotto il campo compare "Serve un titolo per le note riservate" in `error`.
- **Pannello della task:** "Titolo", "Categoria", "Scadenza", poi l'interruttore "Importante" (come "Riservata": switch M3 su una riga da 56px che è tutta il pulsante). Acceso e senza scadenza, sotto compare "Aggiungi una scadenza per ricevere l'avviso" in body small `on-surface-variant` (un suggerimento, non un errore); con le notifiche negate, "Notifiche spente: attivale per ricevere l'avviso" in `error`.
- **Dialog di «Non disturbare»:** la prima volta che si accende "Importante" (con le notifiche concesse e senza autorizzazione), il dialog di conferma dice "Per ricevere l'avviso anche con Non disturbare, autorizza SessionTracker nelle Impostazioni di Android." con "Non ora" e "Apri Impostazioni". Compare una volta sola.
- **Avviso:** notifica di Android sul canale "Importante", con la campanella come icona piccola: titolo "Scade domani" (o "Scade oggi"), testo = titolo della task, niente altro. Toccarlo apre la Giornata.
- **Selettore di data:** dialog M3 da 328px su `surface-container-high`, angoli 28px; oggi con contorno `primary`, giorno scelto pieno `primary`.
- **Snackbar:** `inverse-surface`, angoli 4px, a 8px dai bordi, azione "Annulla" in `inverse-primary`; resta 4.5 secondi.

### Icona dell'app
Icona adattiva: sfondo di un solo pastello, di base menta (`#A9E5C8`) e nelle Impostazioni anche lilla `#CDB8FF`, rosa `#FFC2D9`, pesca `#FFCFA8`, giallo `#FFE48F` o cielo `#AFD8FF`, e una lista di tre task con il segno della categoria (stella `#F2B705`, rombo `#E5484D`, mezzaluna `#1971E0`) e righe bianche, dentro la zona sicura di 66dp; versione monocromatica per le icone a tema di Android 13+. Lo stesso disegno sta al centro della schermata di avvio.

### Movimento
- Easing: enfatizzato in entrata `cubic-bezier(.05,.7,.1,1)`, standard `cubic-bezier(.2,0,0,1)`, accelerato in uscita `cubic-bezier(.3,0,.8,.15)`.
- Cambio giorno: asse orizzontale, solo in entrata. Il giorno nuovo viene disegnato subito e scivola dentro di 32px in 220ms (enfatizzato); nessuna fase di uscita, così un'animazione rallentata non lascia mai a schermo il giorno vecchio. L'indicatore della tab scorre in 300ms.
- Pannelli: il pannello dal basso sale in 350ms e scende in 250ms; il menù entra in 300ms ed esce in 250ms; il dialog entra in 300ms; Più avanti entra da destra (32px) in 260ms, enfatizzato, ed esce in 150ms, accelerato.
- Riordino delle righe in 260ms, righe nuove in dissolvenza 200ms.
- Con le animazioni ridotte del telefono, tutti i cambi sono istantanei.

## Do's and Don'ts

### Do:
- **Do** usare i componenti Material 3 di serie (tramite la libreria scelta per Vue) e i ruoli colore M3, lasciando che il colore dinamico sostituisca il viola baseline.
- **Do** colorare le scadenze con la Regola delle Tre Scadenze: neutra oltre 2 giorni, `warn` entro 2 giorni o oggi, `error` se passata.
- **Do** mostrare la categoria con il suo segno (forma da 16px nel suo colore) più il nome nella riga di supporto.
- **Do** disegnare le categorie speciali (Riservata, Importante) con la loro icona a linee in `on-surface-variant`, mai con una forma colorata.
- **Do** spostare le task fatte in "Completate (N)", aperta di default e richiudibile.
- **Do** offrire "Annulla" nella snackbar dopo ogni eliminazione, spostamento o spunta che tocca altri giorni.
- **Do** tenere ogni area da toccare ad almeno 48px e il testo ad almeno 4.5:1, in entrambi i temi.
- **Do** rendere istantaneo ogni movimento quando il telefono ha le animazioni ridotte.

### Don't:
- **Don't** aggiungere l'eliminazione scorrendo la riga: lo scorrimento orizzontale sul contenuto cambia già giorno, e due gesti orizzontali sulla stessa schermata litigano. Si elimina solo da "Elimina" nel pannello della task.
- **Don't** usare la soglia dei 7 giorni per colorare righe: serve solo al pallino rosso del menù e della voce "Più avanti".
- **Don't** mettere chip colorati, sfondi o testo nel colore di categoria dentro le righe.
- **Don't** aggiungere ombre a barre, righe, menù, pannelli o dialog.
- **Don't** usare dimensioni o pesi fuori dalla scala M3 di Roboto.
- **Don't** introdurre controlli in stile iPhone, effetti decorativi o elementi che un utente Android non riconosca al volo.

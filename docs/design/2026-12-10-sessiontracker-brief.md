# SessionTracker — Brief di design (Impeccable shape)

- Data: 2026-12-10
- Stato: **confermato** dall'utente il 2026-12-10, comprese le scelte segnate [proposta]
- Fonti: spec approvata (`docs/superpowers/specs/2026-12-09-sessiontracker-design.md`), `PRODUCT.md`, schizzo scelto (`.impeccable/mocks/decision/canon.html`)
- Legenda: **[utente]** deciso dall'utente · **[proposta]** da confermare con questo brief

## 1. Chi lo usa e per fare cosa

- Lo studente proprietario dell'app, sul suo telefono Android, a sprazzi durante la giornata: a scuola, a casa, al PC.
- Apre l'app per vedere cosa resta da fare oggi, spuntare, aggiungere una task in pochi tocchi.
- Modalità: **Operate**, cioè uno strumento da usare, non da guardare.

## 2. Risultato

- Azione principale: spuntare e aggiungere task nella giornata.
- Successo: in due secondi capisci cosa resta oggi e cosa sta per scadere; niente manutenzione a mano.
- Cosa rende l'app diversa da una lista qualsiasi: riporto automatico con "(da ieri)" e "(da N giorni)", lista "Più avanti" separata, categorie colorate.

## 3. Direzione scelta

- **Lo standard della categoria** [utente]: Material 3 come le app Google, seguito fino in fondo, senza stravaganze.
- Livello di cura di riferimento: **Microsoft To Do** e **Todoist** [utente].
- Colore dinamico preso dallo sfondo del telefono (Android 12 e successivi), con uno schema fisso di riserva. Tema chiaro e scuro, segue l'impostazione del telefono. [proposta]
- Font Roboto con la scala tipografica Material; testo in sp, così segue la dimensione del carattere scelta nel telefono.
- Componenti Material: barra in alto, tab, liste a due righe con casella, chip, pulsante + flottante (FAB), menù laterale (navigation drawer), snackbar, pannello dal basso (bottom sheet), selettore di data.
- Conseguenza per il codice: nella fase codice serve una libreria di componenti Material 3 per Vue (es. Vuetify 3); la scelta va fatta nel piano.

## 4. Cosa copre il mockup

- Prototipo HTML usa e getta, cliccabile, al formato telefono (390×844), con dati d'esempio inventati. Non è il codice dell'app. [utente]
- Schermate:
  1. **Giornata** con le 3 tab;
  2. **Nuova task** (pannello dal basso);
  3. **Menù laterale**;
  4. **Più avanti**.
- Interazioni da poter provare: spuntare e togliere la spunta, cambiare giorno (tocco e scorrimento), aprire e chiudere il menù, aggiungere una task, eliminare con "Annulla", portare una task da Più avanti a oggi.
- Fuori dal mockup: Note, Archivio, Esporta e Impostazioni compaiono solo come voci del menù. Il Cestino si apre dalle Impostazioni, come dice la spec (§7.10), quindi non è una voce del menù.
- Da evitare: interfaccia carica, effetti decorativi, controlli in stile iPhone, qualsiasi cosa che un utente Android non riconosca al volo.

## 5. Stati e quantità

- **Giornata:**
  - vuota: un messaggio breve e il pulsante +;
  - di solito 4-8 task, al massimo circa 20 (si scorre);
  - titoli lunghi: due righe, poi i puntini.
- **Task fatte:** barrate, in una sezione "Completate (N)" in fondo alla giornata, aperta di default e richiudibile. [proposta]
- **Task riportate:** "(da ieri)" o "(da N giorni)" nella riga di supporto.
- **Scadenze:**
  - normale: "Entro lun 14";
  - vicina (entro 2 giorni): colore di attenzione;
  - passata: colore di errore e la scritta "Scaduta".
- **Task senza categoria:** nessuna etichetta.
- **Più avanti:**
  - gruppi per categoria, da 0 a circa 30 task;
  - stato vuoto;
  - pallino nel menù quando una scadenza è entro 7 giorni.
- **Primo avvio:** categorie predefinite (Studio, Progetti, Distrazioni), nessuna task.
- Tema chiaro e tema scuro.

## 6. Layout e interazione

**Giornata**
- Barra in alto con il pulsante del menù e il titolo del giorno ("Oggi", "Martedì 8").
- Sotto, le tab "Lun 7 · Mar 8 · Oggi", con Oggi a destra e selezionata all'apertura.
- Si cambia giorno scorrendo in orizzontale.

**Riga della task**
- Casella a sinistra (area da 48dp).
- Titolo, e sotto la riga di supporto: categoria con il suo colore, scadenza, "(da ieri)".
- Tenendo premuto la riga si trascina per riordinare (la priorità).
- Si elimina solo dal pannello della task ("Elimina"), con la snackbar "Task eliminata · Annulla". Niente eliminazione scorrendo la riga: in orizzontale si scorre già per cambiare giorno, e due gesti orizzontali sulla stessa schermata litigano. (Modificato il 2026-12-10 durante il mockup.)
- Toccando la riga si apre un pannello dal basso per modificarla, con "Rimanda a Più avanti" ed "Elimina". [proposta]

**Pulsante +**
- Apre il pannello "Nuova task", con la tastiera già aperta sul titolo.
- Contiene: chip della categoria (con "+ Nuova"), scadenza con il selettore di data Material, "Salva".

**Menù laterale**
- Voci: Più avanti (con il pallino), Note, Archivio, Esporta (con "Ultimo backup: N giorni fa").
- In fondo, Impostazioni con l'ingranaggio.

**Più avanti**
- Barra con freccia indietro.
- Gruppi per categoria con intestazione; scadenza più vicina in alto.
- Pulsante + per aggiungere una task qui.
- "Porta in oggi" sulla riga o nel pannello della task.

**Comportamento generale**
- Movimento standard Material: scorrimento laterale tra i giorni, transizioni brevi. Se il telefono ha le animazioni disattivate, cambi istantanei.
- Lo schermo arriva fino ai bordi, sotto le barre di sistema.
- Il tasto Indietro di Android chiude sempre menù e pannelli.

## 7. Vincoli e decisioni aperte

**Vincoli**
- Android e Material 3.
- Aree da toccare di almeno 48dp.
- Contrasto del testo almeno 4.5:1.
- Interfaccia in italiano.

**Decisioni aperte (per chi costruisce)**
- Colori delle categorie [proposta]: 6-8 colori armonizzati con lo schema Material, uno per categoria, scelti costruendo il mockup.
- Libreria Material 3 per Vue: si sceglie nel piano di implementazione.

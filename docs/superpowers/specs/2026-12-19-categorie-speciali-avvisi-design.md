# SessionTracker 1.1 — Categorie speciali (Riservata, Importante) e avvisi

- Data: 2026-12-19
- Stato: **approvata** dall'utente il 2026-12-19
- Parte da: `main` a `6f90904`, cioè la v1 più note, categorie con forma e colore e icone (`2026-12-11-note-categorie-icone-design.md`). Questo documento estende quelle spec; dove non concordano, vale questo.
- Versione 1.1, prima parte. Le altre parti della 1.1 (Leggere per i PDF, poi Immagini, Audio e Video) avranno spec proprie.
- Legenda: **[utente]** = deciso dall'utente · **[proposta]** = proposta del progettista, accettata dall'utente · **[builder]** = scelta lasciata a chi costruisce

## 1. Intento

- **Riservata.** L'utente vuole che diventi una **categoria speciale delle note**, predefinita e non eliminabile, con un simbolo suo. L'interruttore resta. Le note riservate si devono poter filtrare dai chip in cima alla schermata Note. Nell'elenco, al posto dei punti `••••••••`, vuole il simbolo e la parola «Riservata»: lo trova più bello.
- **Importante.** Vuole poter segnare una task come **importante**, con lo stesso schema (interruttore, simbolo), e ricevere un **avviso il giorno prima** della scadenza, anche con «Non disturbare» attivo.

Gli avvisi delle scadenze erano già previsti per la 1.1 nella spec della v1 (§7.8). L'utente li ha ristretti: arrivano solo per le task importanti. [utente]

## 2. Obiettivi

1. Riservata come categoria speciale delle note: interruttore, chip di filtro fisso, simbolo e scritta nella riga. [utente]
2. Importante come categoria speciale delle task: interruttore, simbolo e scritta nella riga. [utente]
3. Una nota o una task ha **al massimo due categorie**: quella speciale (con l'interruttore) e una normale. [utente]
4. Un avviso il giorno prima della scadenza per le task importanti non ancora fatte, che suona anche con «Non disturbare» se l'utente lo autorizza. [utente]

## 3. Non-obiettivi

- Avvisi per le task che non sono importanti: le loro scadenze restano solo colorate nell'app, come oggi. [utente]
- Chip di filtro per le task, nella Giornata o in Più avanti. In Più avanti le task sono già ordinate per scadenza. [utente]
- Un gruppo «Importante» in Più avanti: ogni task resta nel gruppo della sua categoria normale. [utente]
- Più avvisi per la stessa task (per esempio anche il giorno stesso), avvisi ripetuti o posticipabili.
- Leggere, Immagini, Audio, Video e il backup dei file pesanti: altre parti della 1.1.
- Importante e Riservata nel PDF e nel CSV: l'export resta com'è. [utente]

## 4. Anti-obiettivi (fallimento anche se tutto funziona)

- **Un avviso arriva per una task già fatta, eliminata o senza più scadenza,** oppure non arriva per una task importante con scadenza.
- **Il testo di una nota riservata compare senza impronta o PIN.** Valgono tutte le protezioni della versione precedente.
- **L'aggiornamento perde dati,** oppure un backup vecchio non si importa più.
- **Gli avvisi richiedono un server o la rete.**

## 5. Vincoli

Valgono quelli delle spec precedenti:
- tutto offline;
- nessun codice di terzi che veda i dati;
- interfaccia in italiano;
- commento iniziale in ogni file e un README per cartella;
- telefono di prova: Pixel 8a con Android 17; minimo Android 8.0 (Capacitor 9).

«Non disturbare» si scavalca solo con un'autorizzazione che l'utente dà una volta nelle Impostazioni di Android: l'app non può farlo da sola.

## 6. Approcci considerati

**Gli avvisi**

| Approccio | Pro | Contro | Esito |
|---|---|---|---|
| **Plugin ufficiale `@capacitor/local-notifications` più un piccolo plugin Java nostro** | Il plugin ufficiale programma gli avvisi, li rimette dopo il riavvio del telefono e chiede il permesso per le notifiche. Il plugin Java crea il canale che può suonare con «Non disturbare» e apre l'impostazione giusta di Android. È poco codice nostro, e la parte difficile è già provata su molti telefoni. Lavora solo sul telefono. | Due pezzi da far collaborare (canale creato da noi, usato dal plugin). | **scelto** [utente] |
| Tutto con un plugin Java nostro (sveglie di Android, riavvio, canale, permessi) | Controllo totale | Molto più codice, provabile solo sul telefono (riavvio, risparmio energetico, Android 14+) | scartato |

**Riservata come categoria**

| Approccio | Esito |
|---|---|
| **Categoria speciale in più: la nota tiene anche la sua categoria normale** | **scelto** [utente] |
| Categoria al posto di quella normale | scartato: si perderebbe la distinzione tra password, pensieri privati e altro |

## 7. Comportamento

### 7.1 Categorie speciali: regole comuni

- Ci sono due categorie speciali fisse: **Riservata** per le note e **Importante** per le task. [utente]
- **Non si creano, non si modificano e non si eliminano.** Non compaiono tra i chip delle categorie normali nei pannelli e non si aprono con la pressione lunga. [proposta]
- **Si mettono e si tolgono con un interruttore nel pannello.** «Riservata» c'è già nel pannello della nota; «Importante» è nuovo, nel pannello della task, sotto la scadenza. [utente]
- **Una nota o una task tiene anche la sua categoria normale**, quindi ha al massimo due categorie. [utente]
- **Simboli:** icone a linee di Material Symbols, non emoji, nel colore dei testi secondari (`on-surface-variant`), così si distinguono dalle forme colorate delle categorie normali. [utente: icone; proposta: colore]
  - Riservata: lo scudo con il lucchetto (`shield_lock`).
  - Importante: la campanella con il «!» (`notification_important`).

### 7.2 Riservata (note)

- **L'interruttore e tutte le protezioni restano come oggi:**
  - impronta o PIN per aprire la nota;
  - niente screenshot mentre è aperta;
  - la regola del minuto fuori dall'app;
  - fuori dal PDF;
  - il backup che chiede l'impronta.
- **Nell'elenco** il titolo resta la riga principale. Sotto, al posto dei punti `••••••••`, c'è il simbolo dello scudo e la parola «Riservata». Poi, come oggi, la categoria normale, se c'è, e la data. [utente]

  **Cambiato il 2026-12-20, su richiesta dell'utente:** siccome Riservata *è* una categoria, lo scudo e la parola stanno **nella stessa riga delle categorie e prima** di quella normale, non su una riga a parte: `[scudo] Riservata · ■ Pensieri · mer 9 dic`. Il testo di una nota riservata non compare affatto. [utente]

  ```
  Wi-Fi casa
  [scudo] Riservata
  ■ Password · 8 dic
  ```

- **Nota riservata senza titolo** (da dati incoerenti): la riga principale è «Nota riservata», come oggi. Sotto, la riga «[scudo] Riservata».
- **Chip di filtro.** Il chip «Riservata», con lo scudo, sta subito dopo «Tutte» ed è sempre presente, anche senza categorie normali delle note. Quindi la fila del filtro compare sempre. Mostra tutte le note riservate, di qualunque categoria normale. [utente: chip; proposta: posizione]
- **Con il filtro «Riservata» attivo, il «+»** crea una nota con l'interruttore «Riservata» già acceso e senza categoria normale. È la stessa regola già decisa per le altre categorie («il + crea la nota già nella categoria del filtro»). Una nota così vuole il titolo, come ogni nota riservata.
- **Se non ci sono note riservate,** il filtro «Riservata» mostra lo stato vuoto «Nessuna nota in questa categoria». [proposta]
- **Il Cestino** non cambia: per una riservata mostra il titolo, o «Nota riservata».

### 7.3 Importante (task)

- **Interruttore «Importante»** nel pannello della task, sotto la scadenza, con la stessa forma dell'interruttore «Riservata»: la riga intera è il pulsante. Vale per le task della Giornata e di Più avanti. [utente]
- **Nella riga della task** la campanella e la parola «Importante» stanno all'inizio della riga di supporto, prima della categoria, della scadenza e del riporto. [proposta]

  ```
  Consegna tesina
  [campanella] Importante · ★ Studio · Entro lun 14
  ```

- **Quando la task è fatta,** la riga tiene solo la categoria, come oggi. «Importante» sparisce dalla riga, ma resta salvato: se si toglie la spunta, ricompare. [proposta]
- **Più avanti:** nessun gruppo nuovo. La task resta nel gruppo della sua categoria normale (o in «Senza categoria»), con la campanella nella riga. [utente]
- **Importante senza scadenza è ammesso.** Nessun avviso arriva, e sotto l'interruttore compare «Aggiungi una scadenza per ricevere l'avviso» in `on-surface-variant`. [proposta]
- **Le azioni** «Rimanda a Più avanti», «Porta in oggi», il riporto e «Annulla» conservano «Importante».

### 7.4 Avvisi

- **Per quali task:** arriva un avviso per ogni task che, insieme:
  - è importante;
  - ha una scadenza;
  - non è eliminata;
  - non è fatta. [utente]
- **«Non fatta»** vuol dire:
  - per una task della Giornata: la sua voce più recente è da fare;
  - per una task di Più avanti: sempre (in Più avanti non si spunta). [builder: ricavarlo con le funzioni che ci sono]
- **Quando:** il giorno prima della scadenza, all'orario degli avvisi (di base le 9:00). [utente: giorno prima; proposta: orario]
  - Se quel momento è già passato quando l'avviso viene programmato (scadenza oggi o domani, ma sono già passate le 9:00 di oggi), l'avviso arriva subito, una volta sola. [proposta]
  - Se la scadenza è già passata, nessun avviso. [proposta]
- **Il testo** [proposta]:
  - titolo «Scade domani», oppure «Scade oggi» se arriva il giorno stesso;
  - sotto, il titolo della task;
  - nessuna categoria, nessun dettaglio in più.
- **Toccare l'avviso** apre l'app sulla Giornata di oggi. [proposta]
- **Gli avvisi si ricalcolano tutti insieme,** dai dati del database, ogni volta che qualcosa può cambiarli [proposta]:
  - all'avvio e al ritorno in primo piano;
  - dopo ogni cambio di una task (spunta e tolta spunta, modifica della scadenza o di «Importante», eliminazione, ripristino dal Cestino, Rimanda e Porta in oggi, riporto);
  - dopo un import di un backup;
  - quando cambia l'orario nelle Impostazioni.

  Un ricalcolo cancella gli avvisi programmati dall'app e li riprogramma. È lo stesso calcolo ovunque, quindi un'azione dimenticata al massimo si sistema al ritorno in primo piano.
  Un avviso già partito, per una task ancora importante e da fare, non si cancella: Android può non averlo ancora mostrato. [builder]
- **Un avviso per scadenza, mai ripetuto.** Ogni task ricorda per quale scadenza l'avviso è già stato gestito (`remindedDue`, §8) e in quale momento parte o è partito (`remindedAt`). Il calcolo segue quattro regole [proposta del progettista, dalla revisione; `remindedAt` dalla revisione finale del codice]:
  - un avviso **già partito** (`remindedDue = due` e `remindedAt` passato) non si ripete mai;
  - un avviso il cui momento è **nel futuro** si programma, e la task segna `remindedDue = due` e `remindedAt` = quel momento;
  - un avviso il cui momento è **già passato** parte subito se `remindedDue` è diverso da `due`, e poi la task segna `remindedDue = due` e `remindedAt` = adesso;
  - un avviso **in attesa** (`remindedDue = due` e `remindedAt` futuro, ma il momento nuovo è già passato) resta al suo momento, o parte subito se era più tardi.

  Senza `remindedAt` non si distinguerebbe un avviso programmato da uno partito: spostare l'orario più tardi dopo l'invio lo ripeterebbe, e una spunta seguita da «Annulla» prima dell'invio lo perderebbe. Si segna solo un avviso davvero programmato: con le notifiche spente niente si segna, e l'avviso arriva quando l'utente le riattiva.

  Quindi:
  - l'avviso torna solo se **cambia la scadenza**;
  - cambiare l'orario nelle Impostazioni sposta gli avvisi futuri, ma non ripete quelli già passati;
  - spegnere e riaccendere «Importante» dopo l'orario dell'avviso non lo fa ripartire.
- **Riavvio del telefono:** gli avvisi programmati restano; il plugin ufficiale li rimette.

### 7.5 Permessi e «Non disturbare»

- **Notifiche.** La prima volta che l'utente accende «Importante», l'app chiede il permesso per le notifiche, che Android 13+ richiede. Se l'utente rifiuta, l'interruttore resta acceso, la task resta importante, e sotto l'interruttore compare «Notifiche spente: attivale per ricevere l'avviso». [proposta]
- **«Non disturbare».** Dopo il permesso per le notifiche, la prima volta, un dialog spiega: «Per ricevere l'avviso anche con Non disturbare, autorizza SessionTracker nelle Impostazioni di Android.» Ha due pulsanti, «Non ora» e «Apri Impostazioni». Il secondo apre la pagina di Android in cui si autorizza l'app (accesso a «Non disturbare», o il canale «Importante»). [proposta; builder: la pagina giusta su Android 17 e sulle versioni vecchie]
  - Il dialog compare una volta sola. Dopo, la stessa cosa si fa dalle Impostazioni dell'app.
- **Se l'utente non autorizza,** gli avvisi arrivano lo stesso, ma rispettano «Non disturbare».
- **Canale.** Gli avvisi usano un canale di notifica «Importante», ad alta priorità, creato dal plugin Java con il permesso di scavalcare «Non disturbare» (quando Android lo concede).

### 7.6 Impostazioni

Una sezione nuova **«Avvisi»**, prima di «Cestino» [proposta]:
- **«Orario degli avvisi»**, con il valore attuale (di base 09:00). Un tocco apre un selettore dell'ora. [builder: un selettore semplice in stile M3; non serve un componente nuovo complesso]
- **«Avvisi con Non disturbare»**, con lo stato («Consentiti» o «Non consentiti»). Un tocco apre l'impostazione di Android.
- **Se le notifiche dell'app sono spente,** una riga «Notifiche spente» apre le impostazioni delle notifiche dell'app.

Nel browser (sviluppo) la sezione c'è, ma non ha effetto: gli avvisi non esistono.

## 8. Dati

- **Task:** si aggiunge `important: boolean`.
- **Task:** si aggiunge anche `remindedDue: DateKey | null`, la scadenza per cui l'avviso è già stato programmato o mandato (§7.4), e `remindedAt: number | null`, il momento di quell'avviso. Vanno nel backup: su un altro telefono un avviso già gestito non si ripete.
- **Nota:** non cambia. «Riservata» è il campo `reserved` che c'è già. La categoria speciale è un concetto dell'interfaccia, non un record nella tabella delle categorie. [proposta]
- **Impostazioni:**
  - `reminderTime` (`'HH:MM'`, di base `'09:00'`);
  - `dndPromptShown` (booleano), per mostrare il dialog di «Non disturbare» una volta sola.
- **Database:** versione 3 di Dexie. L'aggiornamento porta le task esistenti a `important: false`, `remindedDue: null` e `remindedAt: null` (in `core/upgrade.ts`, come per la versione 2).
- **Backup JSON:** `SCHEMA_VERSION` 3. `parseBackup` accetta 1, 2 e 3; i backup 1 e 2 ricevono `important: false`, `remindedDue: null` e `remindedAt: null`.
- **`dndPromptShown` non viaggia con il backup:** all'export non si scrive, e all'import si ignora. Su un telefono nuovo l'autorizzazione per «Non disturbare» non c'è, e il dialog deve ricomparire. `reminderTime` invece viaggia. [proposta del progettista, dalla revisione]
- **PDF e CSV:** non cambiano. [utente]

## 9. Architettura

- **`src/core`:**
  - il calcolo degli avvisi da programmare: una funzione pura che, dalle task, dalle voci e dall'orario, restituisce l'elenco degli avvisi (id numerico stabile, quando, titolo, testo);
  - `upgradeTask`.
- **`src/db`:**
  - schema 3;
  - `important` in `NewTask` e in `updateTask`;
  - una lettura con quello che serve al calcolo degli avvisi.
- **`src/platform/reminders.ts`:**
  - permesso per le notifiche (chiedere, sapere se c'è);
  - ricalcolo (cancella e riprogramma con il plugin ufficiale, sul canale «Importante»);
  - stato e apertura dell'autorizzazione per «Non disturbare».
  - Nel browser non fa niente.
- **Android:**
  - la dipendenza `@capacitor/local-notifications`;
  - un plugin Java nostro, per esempio `ImportantChannelPlugin`, accanto a `DeviceLockPlugin`, per creare il canale, dire se «Non disturbare» è consentito e aprire le impostazioni;
  - nel manifest, i permessi che servono: notifiche, eventualmente le sveglie esatte, `ACCESS_NOTIFICATION_POLICY`. [builder: verificare cosa chiede il plugin ufficiale con Capacitor 9 e Android 17, e se servono le sveglie esatte per un avviso alle 9:00]
- **`src/ui`:**
  - l'interruttore «Importante» nel pannello della task;
  - la riga della task con la campanella;
  - il chip «Riservata» e la riga riservata nella schermata Note;
  - il dialog di «Non disturbare»;
  - la sezione «Avvisi» nelle Impostazioni;
  - il ricalcolo degli avvisi dopo ogni azione su una task, all'avvio, al ritorno in primo piano e dopo un import (vedi §7.4).
- **Documenti di design:** si aggiornano `DESIGN.md`, `.impeccable/design.json` e il mockup.

## 10. Test

- **Unit test:**
  - il calcolo degli avvisi: importante sì e no, con e senza scadenza, fatta, eliminata, in Più avanti, scadenza passata, avviso «subito», id stabili;
  - aggiornamento del database dalla 2 alla 3;
  - backup 1 e 2 importati con `important: false`;
  - `reminders.ts` con il plugin finto.
- **Test dell'interfaccia:**
  - interruttore «Importante» e riga con la campanella;
  - messaggio senza scadenza;
  - chip e riga «Riservata»;
  - ricalcolo chiamato dopo le azioni;
  - dialog di «Non disturbare», una volta sola;
  - sezione «Avvisi».
- **Sul telefono:**
  - avviso il giorno prima all'orario scelto (per provarlo, un orario vicino);
  - con «Non disturbare» attivo, con e senza autorizzazione;
  - dopo un riavvio;
  - task fatta o eliminata prima dell'avviso;
  - permesso rifiutato.

## 11. Lasciato al builder

- La pagina esatta di Android da aprire per «Non disturbare» e le versioni su cui cambia.
- Il selettore dell'ora.
- Come ricavare un id numerico stabile da un id di task (UUID).
- Se il plugin ufficiale richiede le sveglie esatte, e cosa fare se l'utente non le concede (un avviso in ritardo di qualche minuto va bene).

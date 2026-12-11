# SessionTracker — Note con titolo, categorie con forma e colore, icone

- Data: 2026-12-11
- Stato: **approvata** dall'utente il 2026-12-11
- Parte da: la v1 (`2026-12-09-sessiontracker-design.md`), unita in `main` a `47adb9e`. Questo documento la estende; dove le due non concordano, vale questo.
- Legenda: **[utente]** = deciso dall'utente · **[proposta]** = proposta del progettista, accettata dall'utente · **[builder]** = scelta lasciata a chi costruisce

## 1. Intento

L'utente usa le Note per piccole osservazioni e pensieri, e vuole tenerci anche password e credenziali. [utente] Oggi una nota è solo testo, e le categorie esistono solo per le task.

Dopo aver usato la v1 ha chiesto quattro cose:

1. un titolo per le note;
2. categorie per le note, scelte da lui e separate da quelle delle task;
3. per le categorie delle task:
   - poterle eliminare da dove le crea (oggi «Nuova» nel pannello della task crea una categoria, ma non la si trova più per toglierla);
   - scegliere lui il colore;
4. icone nello stile di Google Tasks al posto del calendario.

Poi ha chiesto anche una nuova icona dell'app, in viola.

Durante il brainstorming si sono aggiunte due richieste:

- la forma del segno della categoria (stella, cerchio, quadrato, triangolo, esagono), scelta da lui;
- le note «riservate», che si aprono solo con l'impronta o il PIN del telefono.

## 2. Obiettivi

1. Note con titolo facoltativo. [utente: titolo; proposta: facoltativo]
2. Categorie delle note, separate da quelle delle task, create dal pannello della nota. [utente]
3. Ogni categoria, di task o di nota, ha un colore e una forma scelti dall'utente. Il segno colorato prende il posto del pallino ovunque. [utente]
4. Una categoria si crea, si modifica e si elimina da dove si usa, cioè dai chip del pannello. La sezione Categorie esce dalle Impostazioni. [utente]
5. Nella schermata Note, chip per filtrare per categoria. [utente]
6. Note riservate: il testo è coperto e si legge solo dopo impronta o PIN. [utente]
7. Icone: cerchio con la spunta per Giornata, la stessa icona con una freccia per Più avanti. [utente]
8. Una nuova icona dell'app, in viola. [utente]

## 3. Non-obiettivi

- Cifratura delle note. La nota riservata è un lucchetto sull'interfaccia, non sui dati.
- Blocco dell'intera app o della schermata Note: la schermata si apre senza impronta. [utente]
- Ricerca nelle note, note fissate in alto, ordinamenti diversi dalla data.
- Riservatezza nel browser del PC (v2). Lì l'impronta non esiste, e la nota riservata si apre senza controllo (vedi §9).
- Altri cambi alle categorie delle task oltre a quelli del §2: ordine manuale, categorie condivise tra task e note.
- Tutto ciò che è elencato in «Cose aperte» e «Problemi minori rimandati» dei passaggi di consegne della v1.

## 4. Anti-obiettivi (fallimento anche se tutto funziona)

- **Il testo di una nota riservata compare senza impronta o PIN:**
  - nell'elenco, nel Cestino, nel PDF o nel CSV;
  - in uno screenshot o nell'anteprima delle app recenti.
- **L'aggiornamento perde dati:** note o categorie già salvate spariscono o si rompono.
- **Un backup fatto con la v1 non si importa più.**
- **La Giornata diventa più carica.** Il segno della categoria resta piccolo e solo nella riga di supporto.
- **Modificare o eliminare una categoria resta introvabile,** come oggi.

## 5. Vincoli

Valgono tutti quelli della v1, in particolare:

- tutto offline;
- nessun codice o servizio di terzi che veda i dati;
- interfaccia in italiano;
- codice che gira anche nel browser grazie allo strato «piattaforma»;
- commento iniziale in italiano in ogni file e un README per cartella;
- telefono di prova: Pixel 8a, Android 17, minimo Android 8.0 (Capacitor 9).

## 6. Approcci considerati

**Dove salvare le categorie delle note**

| Approccio | Pro | Contro | Esito |
|---|---|---|---|
| **Stessa tabella `categories`, con i campi `kind` (`'task' \| 'note'`) e `shape`** | pannello, chip, azioni del repository ed export già fatti: ricevono il tipo | le query filtrano per tipo | **scelto** [utente] |
| Tabella nuova `noteCategories` | separazione netta | duplica azioni, pannello, export, import e backup | scartato |

**Impronta o PIN, e niente screenshot**

| Approccio | Pro | Contro | Esito |
|---|---|---|---|
| **Plugin Java nostro (`DeviceLock`), come `DynamicColorPlugin`** | nessun codice di terzi dove passano le password; usa la richiesta di sistema `BiometricPrompt` di AndroidX; gestisce anche `FLAG_SECURE`; nessun dubbio di compatibilità con Capacitor 9 | codice nostro da mantenere; si prova solo sul telefono | **scelto** [utente] |
| Plugin npm già pronto | meno codice nostro | codice di terzi sulle password; compatibilità con Capacitor 9 incerta; per gli screenshot serve altro | scartato |

## 7. Comportamento

### 7.1 Categorie: tipo, colore, forma

- Due elenchi separati: le categorie delle task e quelle delle note. [utente] I chip del pannello di una task mostrano solo le prime, quelli di una nota solo le seconde.
- Ogni categoria ha:
  - un nome;
  - uno degli 8 colori di oggi (`--cat-1` … `--cat-8`);
  - una forma tra stella, cerchio, quadrato, triangolo ed esagono. [utente]
- Il segno colorato prende il posto del pallino da 8px ovunque [utente]:
  - nelle righe della Giornata, dell'Archivio e delle Note;
  - nelle intestazioni dei gruppi di Più avanti;
  - nei chip.
- Il segno è un'icona Material Symbols piena (`star`, `circle`, `square`, `change_history`, `hexagon`), di 16px. A 14px l'esagono si confonde con il cerchio. [proposta]
- **Forma iniziale: stella** [proposta]:
  - per le categorie nuove;
  - per Studio, Progetti e Distrazioni e le altre già salvate, quando l'app si aggiorna.
- Le categorie predefinite restano Studio, Progetti e Distrazioni, solo per le task. Le categorie delle note partono vuote. [proposta]
- I nomi doppi restano ammessi, come nella v1.

### 7.2 Creare, modificare, eliminare una categoria

- **Crea:** il chip «Nuova» apre il pannello della categoria. [proposta, sostituisce il campo di testo in linea della v1]
  - Il pannello ha nome, colore e forma. Il colore non è preselezionato: «Salva» si attiva solo con un nome e un colore. [utente: colore scelto dall'utente; proposta: nessun colore preselezionato]
  - La forma parte da stella.
  - Salvando, la categoria nuova risulta già scelta per la task o la nota che si sta scrivendo.
- **Modifica ed elimina:** tenendo premuto un chip si apre lo stesso pannello, con nome, colore, forma ed «Elimina». [utente]
  - La pressione lunga dura come nella Giornata (`LONG_PRESS_MS`, 450 ms).
  - Il tocco breve continua a scegliere o togliere la categoria.
- **Il pannello della categoria si apre sopra quello della task o della nota.** Quello sotto resta aperto con quello che c'era scritto. Indietro chiude prima il pannello della categoria. [proposta]
- **Sotto i chip, una riga di supporto:** «Tieni premuta una categoria per modificarla». Compare solo se c'è almeno una categoria. [proposta]
- **Eliminare** chiede conferma, come nella v1. La categoria se ne va e le sue task o note restano, senza categoria. Nessun Annulla e nessun Cestino, come nella v1.
- **Le Impostazioni non hanno più la sezione Categorie.** [utente]

### 7.3 Note: titolo e categoria

- **Il pannello della nota ha, in ordine:**
  - il titolo, una riga, facoltativo;
  - il testo;
  - i chip delle categorie delle note;
  - l'interruttore «Riservata»;
  - «Elimina», solo per una nota esistente.
- **«Salva» chiede il testo, come nella v1;** il titolo è facoltativo. [proposta] Una nota riservata chiede anche il titolo (§7.5).
- **Riga dell'elenco con titolo** [proposta]:
  - il titolo come riga principale;
  - sotto, l'inizio del testo su una riga, tagliato con «…»;
  - poi segno e nome della categoria · data.
- **Riga senza titolo:** il testo come oggi, su due righe al massimo, poi categoria · data.
- **Senza categoria** la riga mostra solo la data.
- **Ordine:** dalla più recente, per data di creazione, come nella v1.

### 7.4 Schermata Note: filtro

- **In alto, sotto la barra, una fila di chip:** «Tutte», poi un chip per ogni categoria delle note, con segno e nome. [utente]
  - Toccandone uno si vedono solo le note di quella categoria, sempre dalla più recente.
  - Se non ci stanno, i chip scorrono di lato.
  - Senza categorie delle note la fila non compare.
- **Il filtro riparte da «Tutte»** ogni volta che si apre la schermata. [proposta]
- **Le note senza categoria** si vedono solo in «Tutte».
- **Con un filtro attivo, il «+»** crea una nota già in quella categoria. [proposta]
- **Il filtro torna a «Tutte»** se la sua categoria viene eliminata. [builder: comportamento ovvio]
- **Elenco filtrato vuoto:** il messaggio è «Nessuna nota in questa categoria» [builder: testo].

### 7.5 Note riservate

- **Interruttore «Riservata»** nel pannello della nota. [utente]
- **Una nota riservata vuole il titolo.** Con l'interruttore acceso e il titolo vuoto, «Salva» è spento e sotto il titolo compare «Serve un titolo per le note riservate». [proposta]
- **Nell'elenco:**
  - il titolo resta visibile;
  - al posto del testo, un segnaposto fisso `••••••••`, che non rivela la lunghezza;
  - nessuna icona del lucchetto. [utente]
- **Aprire una nota riservata** chiede impronta o PIN con la richiesta di sistema di Android, ogni volta. [proposta]
  - Se l'utente annulla o il riconoscimento fallisce, il pannello non si apre e non compare nessun messaggio.
  - Il testo si legge dal database solo dopo la conferma.
- **Uscire dall'app con il pannello aperto** (Home, un'altra app, schermo spento) [utente: proposta C del brainstorming]:
  - se si torna entro 1 minuto, il pannello è ancora aperto. È il caso di chi copia una password e la incolla in un'altra app;
  - dopo più di 1 minuto, al ritorno il pannello è chiuso. Le modifiche non salvate si salvano da sole se la nota è valida, altrimenti si scartano [builder: «valida» = le regole di «Salva»];
  - il tempo si misura con gli eventi pausa/ripresa di `@capacitor/app`, passando dallo strato piattaforma.
- **Togliere «Riservata»** si fa dal pannello, che si apre solo dopo impronta o PIN: non serve una seconda richiesta. [proposta]
- **Mentre il pannello di una nota riservata è aperto,** Android blocca screenshot e registrazione dello schermo e copre l'app nell'anteprima delle app recenti (`FLAG_SECURE`). Il blocco si toglie quando il pannello si chiude. [proposta] Vale anche per una nota nuova o esistente mentre l'interruttore è acceso.
- **Senza blocco schermo sul telefono,** accendere l'interruttore mostra «Imposta un blocco schermo per usare le note riservate» e l'interruttore resta spento. [proposta]
  - Se il blocco viene tolto dopo, le note già riservate si aprono senza richiesta, perché non c'è niente da chiedere. [builder: va bene così; l'alternativa sarebbe chiudere fuori l'utente dai propri dati]
- **Cestino:**
  - l'etichetta di una nota riservata è il suo titolo, mai il testo;
  - si può ripristinare o eliminare per sempre come le altre;
  - il testo si legge solo dopo il ripristino. [proposta]
- **Export:**
  - le note riservate non vanno nel PDF, nemmeno il titolo [proposta]; il CSV non contiene note (§8);
  - vanno nel backup JSON, in chiaro, perché serve a ripristinare tutto;
  - **se il backup contiene note riservate**, anche nel Cestino, prima di crearlo l'app chiede impronta o PIN. Se l'utente annulla, il backup non si fa e «Ultimo backup» non cambia. [utente: proposta A del brainstorming] Senza, chiunque abbia il telefono sbloccato aggirerebbe il lucchetto con tre tocchi.
- **Browser del PC (sviluppo, futura v2):** l'impronta non c'è e la nota si apre senza richiesta. Lo strato piattaforma restituisce «ok».

### 7.6 Icone dentro l'app

- **Giornata:** cerchio con la spunta (`task_alt`). [utente] Vale:
  - per la voce «Giornata» del menù;
  - per l'azione «Porta in oggi» del pannello della task.
- **Più avanti:** lo stesso cerchio con la spunta, più una piccola freccia verso destra in basso a destra. [utente: proposta A del brainstorming] Vale:
  - per la voce «Più avanti» del menù;
  - per l'azione «Rimanda a Più avanti»;
  - per lo stato vuoto di Più avanti.
- L'icona di Più avanti è composta: `task_alt` più `arrow_forward`, in grassetto e più piccola, su un dischetto del colore dello sfondo che la stacca dal cerchio. Un piccolo componente la disegna a qualunque dimensione. [builder: componente o SVG, purché resti uguale a 24px e a 48px]
- Il pallino di avviso di Più avanti (scadenza entro 7 giorni) resta dov'è.
- **L'icona `task_alt` del Cestino** (tipo «Task») resta. Coincide con quella di Giornata, ed è coerente. [proposta]

### 7.7 Icona dell'app

- L'icona sul telefono cambia: oggi è quella predefinita di Capacitor. [utente] Il colore è viola. [utente]
- **Disegno: «Lista con le forme»** (proposta D del brainstorming). [utente] È una lista di tre task, ognuna con il segno della sua categoria:
  - una stella rosa;
  - un cerchio lilla;
  - un triangolo verde menta.

  Le righe sono lilla chiaro, su sfondo viola molto scuro. Il disegno della proposta, nella griglia 108×108 dell'icona adattiva:

  ```svg
  <!-- sfondo -->
  <rect width="108" height="108" fill="#381E72"/>
  <!-- disegno -->
  <path d="M38 34.5l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#FFD8E4"/>
  <circle cx="38" cy="54" r="5" fill="#D0BCFF"/>
  <path d="M38 62.5l5.2 9h-10.4z" fill="#A8E6CF"/>
  <path d="M50 40h22M50 54h22M50 67.5h15" stroke="#EADDFF" stroke-width="5" stroke-linecap="round"/>
  ```

  La versione monocromatica ha le stesse forme, tutte in un colore. [builder: si può ritoccare (spessori, proporzioni) purché resti riconoscibile]
- **Icona adattiva di Android,** con tre livelli:
  - sfondo;
  - disegno;
  - versione monocromatica, così con le «icone a tema» di Android 13+ prende i colori dello sfondo del telefono, come il resto dell'app.
- Il disegno resta nella zona sicura di 66dp, così nessuna maschera lo taglia.
- **Livelli vettoriali** (VectorDrawable), che non hanno bisogno di PNG per ogni densità. Capacitor 9 parte da Android 8.0, che supporta già le icone adattive.
- **La schermata di avvio** di Android 12+ usa l'icona dell'app, quindi cambia da sola. Le immagini `splash.png` predefinite di Capacitor si sostituiscono con lo stesso disegno. [builder: o si tolgono, se non servono più]

## 8. Dati

**Categoria:** si aggiungono
- `kind: 'task' | 'note'`;
- `shape: 'star' | 'circle' | 'square' | 'triangle' | 'hexagon'`.

**Nota:** si aggiungono
- `title: string`, dove `''` vuol dire senza titolo [builder: una stringa vuota invece di `null`, più semplice con i campi del modulo];
- `categoryId: string | null`;
- `reserved: boolean`.

**Database:** versione 2 dello schema Dexie.
- Indici: `categories: 'id, order, kind'` e `notes: 'id, createdAt, categoryId'`.
- L'aggiornamento:
  - porta le categorie esistenti a `kind: 'task'`, `shape: 'star'`;
  - porta le note esistenti a `title: ''`, `categoryId: null`, `reserved: false`;
  - non cambia nient'altro.

**Backup JSON:** `SCHEMA_VERSION` passa a 2.
- `parseBackup` accetta 1 e 2. Un backup 1 riceve gli stessi valori dell'aggiornamento del database prima dell'import.
- Un'app v1 rifiuta i backup 2 con il messaggio che già esiste («Questo backup viene da una versione più nuova dell'app»).

**PDF:** la sezione Note ha le colonne Data, Titolo, Categoria, Nota, senza le note riservate e quelle eliminate. Le giornate e Più avanti non cambiano.

**CSV:** non cambia. Contiene solo le task, una riga per task, come nella v1, quindi non contiene nessuna nota. [proposta: aggiungere le note avrebbe rotto il foglio unico per Excel]

**Cestino:** l'etichetta di una nota è
- il titolo se c'è;
- altrimenti i primi 40 caratteri del testo, come oggi;
- per una riservata, sempre il titolo.

**Ordine delle categorie:** `order` conta separatamente per ogni tipo. Una categoria nuova va in fondo al suo elenco.

## 9. Architettura

- **Logica (`src/core`):**
  - modello aggiornato;
  - righe dell'export con titolo e categoria e senza le riservate;
  - normalizzazione dei backup 1.
- **Database (`src/db`):**
  - schema versione 2 con l'aggiornamento;
  - azioni del repository divise per tipo:
    - `categories(kind)`;
    - `addCategory({ name, kind, colorIndex, shape })`;
    - modifica di nome, colore e forma;
    - `deleteCategory`, che toglie la categoria dalle task o dalle note;
  - azioni delle note con titolo, categoria e riservata;
  - un'azione che legge il testo di una sola nota, usata solo dopo la conferma.
- **Piattaforma (`src/platform`):** un modulo nuovo per le note riservate, per esempio `deviceLock.ts`.
  - `available()`: se c'è un blocco schermo;
  - `unlock(motivo)`: impronta o PIN, restituisce vero o falso;
  - `setSecure(acceso)`: attiva o toglie `FLAG_SECURE`.
  - Su Android chiama il plugin Java `DeviceLock`. Nel browser `available` e `unlock` restituiscono vero e `setSecure` non fa niente.
  - Pausa e ripresa dell'app (`@capacitor/app`) per la regola del minuto (§7.5), anche queste dentro `src/platform`.
- **Android:**
  - `DeviceLockPlugin.java` accanto a `DynamicColorPlugin.java`, registrato in `MainActivity`;
  - la dipendenza `androidx.biometric`, scaricata durante la build e inclusa nell'APK, quindi nessuna rete mentre l'app gira;
  - autenticatori `BIOMETRIC_WEAK | DEVICE_CREDENTIAL`, così il PIN vale sempre. [builder: verificare le combinazioni ammesse sotto Android 11; il telefono di prova è Android 17]
- **Interfaccia (`src/ui`):**
  - un componente per il segno della categoria;
  - un componente per l'icona di Più avanti;
  - il pannello della categoria in modalità «nuova» e «modifica», sopra un altro pannello, il che vuol dire un secondo posto in `sheets.ts` e un secondo livello in `layers.ts` [builder];
  - i chip con pressione lunga;
  - il pannello della nota con titolo, chip e interruttore;
  - il filtro della schermata Note;
  - le Impostazioni senza la sezione Categorie.
- **Documenti di design:** `mockup/index.html`, `DESIGN.md` e `.impeccable/design.json` vanno aggiornati.
  - La «Regola del Pallino» diventa la regola della forma: un segno colorato da 16px più il nome, solo nella riga di supporto, mai chip colorati nelle righe.
  - Le icone di Giornata e Più avanti cambiano.
- **Icona dell'app:** `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` e `ic_launcher_round.xml` con sfondo, disegno e `<monochrome>`, tutti vettoriali (§7.7).

## 10. Test

- **Unit test (Vitest):**
  - aggiornamento del database dalla versione 1 alla 2, con un database creato con lo schema vecchio;
  - categorie per tipo, colore, forma ed eliminazione per tipo;
  - note con titolo, categoria e riservata;
  - etichette del Cestino;
  - import di un backup 1;
  - righe del PDF con titolo e categoria, senza le riservate;
  - modulo piattaforma con il plugin finto.
- **Test dell'interfaccia (happy-dom):**
  - filtro delle Note;
  - riga riservata coperta;
  - apertura con `unlock` finto, vero e falso;
  - pressione lunga sui chip;
  - «Nuova» con il colore obbligatorio;
  - pannello della categoria sopra quello della task, con Indietro in ordine;
  - Impostazioni senza Categorie;
  - backup JSON che chiede `unlock` solo quando ci sono note riservate, e non si fa se `unlock` dice no;
  - pannello riservato chiuso dopo più di 1 minuto fuori dall'app, con le modifiche salvate, e ancora aperto entro 1 minuto.
- **Sul telefono:**
  - impronta e PIN;
  - annullamento;
  - telefono senza blocco schermo;
  - screenshot bloccato e anteprima delle app recenti coperta;
  - aggiornamento sopra la v1 già installata, con dati veri, senza perdite;
  - icona dell'app con le maschere del launcher e con le icone a tema.

## 11. Lasciato al builder

- Testi esatti dei messaggi, se non sono scritti qui.
- Come disegnare l'icona composta e il segno della categoria (componente con Material Symbols o SVG).
- Come aprire un secondo pannello sopra il primo (`sheets.ts`, `layers.ts`).
- Lunghezza massima del titolo (proposta: 80 caratteri).
- Come raggiungere da tastiera o con lo screen reader il pannello della categoria, dato che la pressione lunga non è accessibile. Proposta: il tasto menù contestuale o Maiusc+F10 sul chip, più una descrizione accessibile.

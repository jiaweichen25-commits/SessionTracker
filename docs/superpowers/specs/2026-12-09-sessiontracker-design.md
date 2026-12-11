# SessionTracker — Design v1

- Data: 2026-12-09 (aggiornato il 2026-12-10 con le risposte alla revisione)
- Stato: **approvata** dall'utente il 2026-12-10, comprese le scelte segnate [proposta]
- Aggiornamento del 2026-12-11: note con titolo, categoria e «riservate»; categorie con forma e colore scelti dall'utente; icone di Giornata e Più avanti; nuova icona dell'app. Il dettaglio è in `2026-12-11-note-categorie-icone-design.md`, che vale dove i due documenti non concordano.
- Legenda: **[utente]** = deciso dall'utente · **[proposta]** = scelta del progettista, da confermare · **[builder]** = lasciato a chi costruisce

## 1. Intento

L'utente tiene già traccia di tutto quello che fa durante la giornata, non solo al computer: studio (slide, compiti con scadenza "entro lunedì"), progetti (es. ProgettoArcieri2), programmazione, giochi, video da finire, altro.

Vuole un'app personale sul telefono Android per:

- segnare le task della giornata e lavorarci, tutte insieme (non una alla volta);
- barrarle quando sono fatte;
- ritrovarsi le non finite il giorno dopo senza riscriverle;
- tenere da parte le cose a lungo termine ("Più avanti") finché non è il momento;
- tenere sotto controllo le scadenze.

Preoccupazione esplicita: i dati personali non devono finire su server di terzi.

Si procede a fasi: v1 minimale sul telefono; versione per PC e altre funzioni dopo. La base deve quindi essere espandibile.

## 2. Obiettivi della v1

1. App Android installabile (APK) che funziona tutta offline. [utente]
2. Vista giornata con tab degli ultimi 3 giorni; task con categoria e scadenza. [utente]
3. Riporto automatico delle task non fatte al giorno dopo. [utente]
4. Lista "Più avanti" per le task a lungo termine, divisa per categoria. [utente]
5. Categorie modificabili, con possibilità di aggiungerne. [utente]
6. Menù laterale con Note, Esporta e Impostazioni [utente]; Archivio e Cestino [proposta].

## 3. Non-obiettivi della v1 (arrivano dopo, o mai)

- Versione per PC/web e sincronizzazione tra dispositivi (v2).
- Avvisi delle scadenze sul telefono: sono la prima aggiunta dopo la v1 (v1.1, vedi §7.8). [utente]
- Cronometro / tempo speso per task.
- Widget nella schermata home.
- Statistiche e grafici.
- Account, login, cloud.
- iPhone; pubblicazione sul Play Store (l'APK si installa dal PC).
- Pianificare task in giorni futuri: per il futuro c'è "Più avanti" con la scadenza.

## 4. Anti-obiettivi (fallimento anche se tutto funziona)

- Dati che escono dal telefono senza un'azione esplicita dell'utente (l'export).
- Perdita di dati: cancellazioni irrecuperabili, nessun modo di fare un backup.
- Interfaccia carica o lenta: deve restare "liscia" e minimale.
- Manutenzione a mano: l'utente non deve inserire date o fare pulizie perché l'app funzioni.

## 5. Vincoli

- Telefono Android dell'utente; versione minima = quella richiesta da Capacitor. [builder: verificare]
- Nessun server e nessun hosting nella v1. Nessuna chiamata di rete mentre l'app gira: niente analytics, niente font o librerie da CDN, tutto incluso nell'APK. [proposta, deriva da privacy + offline]
- Interfaccia in italiano.
- Il codice deve poter girare anche nel browser del PC nella v2: le funzioni native (salvataggio e condivisione file ora, avvisi dalla v1.1) passano da un piccolo strato "piattaforma"; il resto non dipende da Capacitor.
- Dati pronti per una futura sincronizzazione (vedi §8).

## 6. Approcci considerati

| Approccio | Pro | Contro | Esito |
|---|---|---|---|
| PWA (Vue) | un solo codice per telefono e PC | avvisi delle scadenze non affidabili senza server; niente widget; serve un hosting | scartato |
| **Vue + Capacitor** | app Android vera (APK); avvisi locali possibili; nessun server; stesso codice Vue per la versione PC | serve Android Studio per compilare | **scelto** [utente] |
| Android nativa (Kotlin) | massima integrazione con Android | la versione PC andrebbe riscritta da zero; linguaggio nuovo | scartato |
| Stack Gemini (FastAPI + Jinja2 + HTMX + Neon + Vercel) | — | ogni azione passa dal server, quindi niente offline; dati su server di terzi | scartato |
| Server sul PC via Tailscale | dati solo su hardware dell'utente | il telefono dipende dal PC acceso | rimandato alla v2 (sincronizzazione) |
| Flutter / React Native | multipiattaforma | un linguaggio o framework in più, senza vantaggi | scartato |

**Framework UI:** Vue 3, preferito a React e a JavaScript puro: sintassi vicina all'HTML, reattività semplice, struttura che regge la crescita. [utente]

**Dati:** IndexedDB tramite Dexie, preferito al plugin SQLite nativo per Capacitor: stesso codice nel browser del PC (v2) e sviluppo più semplice; su Android IndexedDB può essere reso persistente. SQLite potrà servire nella v2 sul server di sincronizzazione. [proposta]

## 7. Comportamento

### 7.1 Schermata principale: la giornata

- Una giornata occupa tutto lo schermo. [utente]
- In alto: pulsante del menù e 3 tab con gli ultimi 3 giorni, oggi compreso. [utente]
- Si cambia giorno toccando la tab o scorrendo col dito. [proposta]
- Pulsante "+" per aggiungere una task al giorno selezionato. [proposta]

Schizzo indicativo (l'aspetto vero si decide nella fase mockup):

```
+----------------------------------+
| =   Lun 7    Mar 8    Oggi       |
|                       ----       |
+----------------------------------+
| [ ] Slide storia                 |
|     Studio          entro lun 14 |
| [ ] ProgettoArcieri2             |
|     Progetti                     |
| [ ] Video X  (da ieri)           |
|     Distrazioni                  |
| [x] Esercizi mate                |
|     Studio                       |
|                                  |
|                       [+ Task]   |
+----------------------------------+
```

### 7.2 Task del giorno

- Ogni riga: casella, titolo, etichetta (categoria), scadenza se presente. [utente]
- Due stati: **da fare** e **fatta**. Nessuno stato "in corso": l'utente lavora a tutte insieme. [utente]
- Una task fatta non passa al giorno dopo. [utente]
- Fatta = barrata: resta visibile in quel giorno come traccia. [proposta; l'utente ha detto "si possa cancellare così non viene trasmesso al giorno dopo"]
- Si può togliere la spunta: la task torna da fare.
- Segnare fatta una task in un giorno passato la toglie dai giorni successivi in cui era stata riportata. [proposta]
- Priorità = ordine della lista: in alto le più importanti; si riordina tenendo premuto e trascinando. Nessun livello di priorità esplicito. [utente]
- Scadenza vicina evidenziata: un colore se scade entro 2 giorni, un altro se è già passata. [proposta; colori nel mockup]
- Si elimina dal pannello della task ("Elimina"): va nel Cestino, con "Annulla" per qualche secondo. Niente eliminazione scorrendo la riga, perché lo scorrimento orizzontale serve già per cambiare giorno. [proposta; modificata il 2026-12-10 durante il mockup]
- Azione "Rimanda a Più avanti": la task esce dalla giornata e va in Più avanti. [proposta]
- Si possono aggiungere task anche ai 2 giorni precedenti (selezionando la loro tab), per segnare cose fatte ma non registrate. [proposta, da "la data la posso mettere io"]
- La categoria è facoltativa: senza categoria la riga non mostra l'etichetta. [proposta]

### 7.3 Riporto al giorno dopo

- Le task non fatte di un giorno compaiono nel giorno successivo, nello stesso ordine, con l'indicazione "(da ieri)" o "(da N giorni)". [utente]
- Nel giorno di origine restano com'erano (non fatte), come traccia. [proposta, coerente con "si ricopia"]
- Se l'app non viene aperta per qualche giorno, le non fatte arrivano direttamente al giorno corrente, senza creare i giorni intermedi vuoti. [proposta]
- Il giorno cambia a mezzanotte, ora del telefono. Il riporto avviene quando l'app si apre, quando torna in primo piano e a mezzanotte se è aperta: nessun processo in background. [proposta]
- La data la prende il telefono: l'utente non inserisce mai la data del giorno. [proposta]

### 7.4 Più avanti

- Lista separata, raggiungibile solo dal menù: cose a lungo termine a cui l'utente ora non lavora, con scadenze anche a mesi di distanza. [utente]
- Le task si creano direttamente qui e sono divise per categoria. [utente]
- Dentro ogni categoria: scadenza più vicina in alto, task senza scadenza in fondo; le task senza categoria in un gruppo finale. [proposta]
- "Porta in oggi": la task esce da Più avanti ed entra nella giornata di oggi, in fondo alla lista. [proposta]
- Pallino sul pulsante del menù e sulla voce "Più avanti" se una sua task scade entro 7 giorni. [proposta]

```
+----------------------------------+
| <   Più avanti            [+]    |
+----------------------------------+
| Studio                           |
|   Tesina             entro 3 mar |
|   Ripasso esame     entro 20 mag |
| Progetti                         |
|   Sito ProgettoArcieri2          |
| Distrazioni                      |
|   Finire serie Y                 |
+----------------------------------+
```

### 7.5 Categorie

- Predefinite: Studio, Distrazioni [utente; "Triviale" rifiutato], Progetti [proposta].
- L'utente può aggiungerne altre. [utente] Si creano dal chip «Nuova» del pannello della task. [proposta]
- Due elenchi separati: categorie delle task e categorie delle note (§7.7). [utente, 2026-12-11]
- Ogni categoria ha un colore (8) e una forma (stella, cerchio, quadrato, triangolo, esagono), scelti dall'utente quando la crea; il segno colorato prende il posto del pallino. [utente, 2026-12-11]
- Si modificano e si eliminano tenendo premuto il loro chip nel pannello; eliminando una categoria le sue task restano, senza categoria. Le Impostazioni non hanno più la sezione Categorie. [utente, 2026-12-11]

### 7.6 Menù laterale

- Si apre e si chiude con il pulsante in alto a sinistra. [utente]
- Voci: Più avanti, Note, Archivio, Esporta; ingranaggio delle Impostazioni in basso a sinistra. [utente; Archivio proposta]
- Sotto "Esporta", la data dell'ultimo backup (vedi §7.11). [proposta]

```
+------------------------+
| Più avanti           * |
| Note                   |
| Archivio               |
| Esporta                |
|   Ultimo backup: 3 gg  |
|                        |
| [ingranaggio]          |
+------------------------+
```

### 7.7 Note

- Spazio per brevi osservazioni e pensieri, ma anche per password e credenziali. [utente]
- Forma: elenco di note brevi, la più recente in alto, ognuna con la sua data; si creano, modificano ed eliminano (→ Cestino). [proposta]
- Ogni nota ha un titolo facoltativo e una categoria facoltativa, tra le categorie delle note; in alto, chip per filtrare per categoria. [utente, 2026-12-11]
- Una nota può essere «riservata»: testo coperto nell'elenco, si apre con impronta o PIN del telefono, fuori da PDF e CSV. [utente, 2026-12-11]

### 7.8 Avvisi delle scadenze: rimandati alla v1.1 [utente]

Non fanno parte della v1: sono la prima aggiunta dopo. La v1 lascia loro spazio (strato "piattaforma", scadenze già nei dati). Bozza per la v1.1:

- notifica locale, senza server, alle 9:00 del giorno prima e del giorno della scadenza, per le task da fare (della giornata e di Più avanti);
- attivabili o disattivabili, con orario modificabile, nelle Impostazioni;
- permesso per le notifiche chiesto la prima volta che l'utente imposta una scadenza (obbligatorio da Android 13);
- avvisi aggiornati quando una task viene fatta o eliminata, quando cambia la scadenza e dopo un import.

Nella v1 le scadenze si vedono solo dentro l'app: colori nella giornata (§7.2) e pallino nel menù (§7.4).

### 7.9 Archivio [proposta]

- Contiene i giorni più vecchi dei 3 nelle tab, dal più recente. Si aprono in sola lettura.

### 7.10 Cestino [proposta]

- Raccoglie ciò che l'utente elimina (task, note). Si può ripristinare o eliminare per sempre. Di una nota riservata mostra solo il titolo. [2026-12-11]
- Si svuota da solo: ciò che vi resta più di 30 giorni viene eliminato per sempre.
- Si raggiunge dalle Impostazioni.
- Opzione "Pulizia automatica dell'Archivio", spenta di default: i giorni archiviati più vecchi di un periodo scelto (1 mese, 3 mesi, 1 anno) vanno nel Cestino. Recupera l'idea iniziale dell'utente (pulizia settimanale + eliminazione dopo un mese); resta spenta perché lo spazio non è un problema (un anno di dati pesa pochi MB) e cancellare toglie lo storico.

### 7.11 Esporta e backup

- Pulsante "Esporta" nel menù, con formati leggibili sia sul telefono sia sul portatile. [utente]
- Formati [proposta]:
  - **PDF**, da leggere: giorni con le loro task, Più avanti, note (senza le riservate, 2026-12-11);
  - **CSV**, per Excel e Fogli Google: deve aprirsi correttamente anche in Excel italiano (separatore ";", UTF-8 con BOM);
  - **JSON**, backup completo di tutti i dati.
- L'export contiene tutti i dati; nessun filtro per periodo nella v1. [proposta]
- Il file si salva sul telefono o si condivide con il menù "Condividi" di Android (es. per mandarlo al PC). [builder: dettagli]
- "Importa backup" (JSON) nelle Impostazioni: sostituisce tutti i dati, dopo una conferma. [proposta]
- Il backup è solo manuale: l'export JSON è l'unica copia dei dati fuori dal telefono. [utente]
- Promemoria: il menù mostra "Ultimo backup: N giorni fa" (conta solo l'export JSON); oltre 14 giorni, o se non è mai stato fatto, la scritta si evidenzia. Nessuna notifica. [proposta]

### 7.12 Impostazioni [proposta]

- Cestino.
- Importa backup.
- Pulizia automatica dell'Archivio.
- Informazioni e versione.

## 8. Dati

Entità concettuali (lo schema esatto è del builder):

- **Categoria:** tipo (task o nota), nome, colore, forma, ordine.
- **Task:** titolo, categoria (facoltativa), scadenza (facoltativa), dove sta (giornata o Più avanti), stato.
- **Voce del giorno:** la presenza di una task in un giorno, con posizione nella lista, fatta / non fatta, e da quando è riportata.
- **Nota:** titolo (facoltativo), testo, categoria (facoltativa), riservata sì/no, data.
- **Impostazioni**, compresa la data dell'ultimo export JSON.

Per la sincronizzazione futura e per il Cestino, ogni record ha:

- un ID univoco generato sul telefono (UUID);
- data di creazione e di ultima modifica;
- eliminazione "morbida" (data di eliminazione) invece della rimozione immediata.

Privacy e sicurezza dei dati:

- Backup automatico di Android su Google Drive **disattivato**: nulla esce dal telefono se non con l'export. [utente]
- È una scelta fissa nell'app (manifest), senza interruttore nelle Impostazioni. [proposta]
- Se possibile, lasciare attivo il trasferimento diretto su un nuovo telefono, che non passa dal cloud. [builder: le regole cambiano tra Android 11 o precedenti e Android 12 o successivi; il template di Capacitor ha il backup acceso di default, va spento esplicitamente]
- All'avvio l'app chiede l'archiviazione persistente (`navigator.storage.persist()`), così Android non libera lo spazio dei dati. [builder: verificare il comportamento nella WebView]
- Il backup resta responsabilità dell'utente tramite export JSON, aiutato dal promemoria del §7.11. [utente]

## 9. Architettura e stack

- Vue 3 + Vite, TypeScript [proposta]; Pinia per lo stato se serve. [builder]
- Capacitor per Android, con i plugin ufficiali Filesystem e Share (export); Local Notifications arriva nella v1.1. [builder: conferma]
- Dexie (IndexedDB) per i dati.
- Tre livelli:
  - **logica**: TypeScript puro, senza Vue né Capacitor (modello, riporto, scadenze, Cestino, export), coperta da unit test;
  - **piattaforma**: file ora e avvisi dalla v1.1, con implementazione Capacitor ora e browser nella v2;
  - **interfaccia**: componenti Vue.
- Installazione: build con Android Studio, APK installato sul telefono via USB. Niente Play Store.

## 10. Lasciato al builder

- Aspetto visivo (colori, font, icone, spaziature, tema chiaro/scuro): si decide nella fase mockup (`/impeccable shape`).
- Librerie di dettaglio (trascinamento, generazione PDF, date).
- Schema Dexie e struttura delle cartelle.
- Dettagli dell'export (nomi dei file, impaginazione del PDF).
- Organizzazione dei test.

## 11. Dopo la v1 (idee raccolte)

- **v1.1: avvisi delle scadenze** (§7.8), la prima aggiunta.
- Versione per PC (stesso codice Vue nel browser) con sincronizzazione. Privacy da decidere: server proprio via Tailscale, cloud con cifratura end-to-end, o cloud in UE in chiaro.
- Cronometro per le sessioni.
- Widget nella schermata home.
- Statistiche.

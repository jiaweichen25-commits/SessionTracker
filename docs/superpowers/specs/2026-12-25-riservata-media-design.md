# SessionTracker 1.1 — «Riservata» in Leggere, Immagini e Audio

- Data: 2026-12-25
- Stato: riletta da un revisore con il contesto pulito e **approvata dall'utente il 2026-12-25**
- Parte da: `main` a `f858494` (Leggere, Immagini e Audio già dentro). Estende `2026-12-11-note-categorie-icone-design.md` §7.5 e `2026-12-19-categorie-speciali-avvisi-design.md` §7.2: ciò che qui non è detto è **come nelle Note**.
- Legenda: **[utente]** = deciso dall'utente · **[proposta]** = da approvare con questa spec · **[builder]** = scelta tecnica · **[dalla revisione]** = aggiunto dopo la rilettura

## 1. Intento

L'utente vuole nei file importati lo stesso interruttore «Riservata» delle Note, «con la stessa funzionalità», e lo vuole poi anche in Video. [utente] Serve a tenere un PDF, un'immagine o un audio lontano dagli occhi di chi ha in mano il telefono già sbloccato.

## 2. Obiettivi

1. Interruttore «Riservata» nel pannello di un PDF, di un'immagine e di un audio, anche in quello dell'import. [utente]
2. Chip «Riservata» con lo scudo nei tre elenchi, e lo scudo nella riga. [utente]
3. Un file riservato si apre solo con impronta o PIN. [utente]
4. L'anteprima di un'immagine riservata non si vede nell'elenco. [utente]
5. Video eredita tutto questo aggiungendo solo ciò che è suo. [utente]

## 3. Non obiettivi

- Cifrare i file o il database.
- Nascondere il **nome** del file dentro l'app: come il titolo di una nota riservata, si vede nell'elenco, nel Cestino e nella barretta.
- «Importante» (task): non c'entra.
- Togliere l'originale dalla galleria o da Download.

## 4. Da non far succedere

- Il contenuto o l'anteprima di un file riservato si vedono senza impronta o PIN: scorrendo, dal Cestino, dal backup, tra le app recenti.
- Un ascolto a telefono bloccato si interrompe per colpa della regola del minuto.
- Un dato già sul telefono o un backup vecchio non si legge più.
- Le Note cambiano comportamento.

## 5. Vincoli

- Tutto offline, nessuna libreria nuova.
- **Limite, da scrivere nel README:** la protezione è nell'app. I file nella cartella privata e le schede nel database non sono cifrati, come le note oggi. E l'app importa una **copia**: l'originale resta dov'era, per esempio nella galleria.

## 6. Modi possibili

| Modo | Pro | Contro |
|---|---|---|
| **A. Un campo `reserved` nella scheda e pezzi comuni** (scelto) | come le Note; il file tiene la sua categoria; Video lo eredita | le Note vanno spostate sui pezzi comuni |
| B. «Riservata» come categoria normale | niente campo nuovo | il file perde la sua categoria; si potrebbe eliminare |
| C. File cifrati | protezione vera | PDF e audio si leggono a pezzi dal disco: da rifare i lettori; diverso dalle Note |

L'utente ha chiesto «identico a note»: A è l'unico che lo rispetta. [builder]

## 7. Comportamento

### 7.1 Elenco

- **Chip:** «Tutti» (o «Tutte»), poi «Riservata» con `shield_lock`, poi le categorie. C'è sempre. [utente]
- **Riga:** il nome resta. Lo scudo con «Riservata» sta prima della categoria: `[scudo] Riservata · ■ Diritto · 12 pagine · mer 9 dic`. Per l'audio caricato, «In ascolto» resta in testa. [utente: come le Note]
- **Anteprima di un'immagine riservata:** al suo posto, nello stesso quadrato, lo scudo. L'anteprima vera non esce dal database per l'elenco. [utente]
- **Un tocco** su una riga riservata chiede impronta o PIN, ogni volta. Se l'utente annulla non succede niente. Titolo della richiesta: `Apri «nome»`. [come le Note]
- **Tenere premuto** chiede impronta o PIN, poi apre il pannello: rinominare, cambiare categoria, spegnere «Riservata» ed eliminare passano tutti da lì, senza una seconda richiesta. Titolo: `Modifica «nome»`. [proposta: è la regola delle Note, dove il pannello si apre solo dopo lo sblocco]
- **«File mancante»:** il tocco dice solo che il file non c'è, senza chiedere l'impronta. Tenere premuto la chiede. [builder]
- **Filtro «Riservata» vuoto:** lo stesso messaggio delle altre categorie. [come le Note]

### 7.2 Pannello

- **L'interruttore** sta sotto le categorie, uguale a quello della nota. [utente]
- **Senza blocco schermo** non si accende e sotto compare «Imposta un blocco schermo per usare i file riservati». [come le Note]
- **Schermo protetto** (niente screenshot, anteprima coperta tra le app recenti) finché il pannello è aperto con l'interruttore acceso.
- **Regola del minuto:** tornando nell'app dopo più di un minuto, il pannello con l'interruttore acceso si salva se può, e si chiude. Vale anche per «Nuova immagine» e «Nuovo audio»: è come toccare «Salva», quindi il file entra. [come le Note]

### 7.3 Import

- **Dal filtro «Riservata»** il «+» importa file già riservati, senza categoria:
  - un'immagine o un audio solo: il pannello si apre con l'interruttore acceso, e si può spegnere;
  - più file insieme, o un PDF: entrano riservati senza chiedere niente.
- **Senza blocco schermo,** dal filtro «Riservata» il «+» non apre il selettore e dice «Imposta un blocco schermo per importare file riservati». [proposta: importare in chiaro ciò che si voleva riservato sarebbe peggio]
- **Dagli altri filtri** niente cambia; nel pannello di un file solo si può accendere «Riservata».

### 7.4 Scorrere tra i file

**Due gruppi separati.** [utente]

- Da un'immagine normale si scorrono solo le normali: le riservate si saltano, e il contatore non le conta.
- Da una riservata, con quella sola impronta, si scorrono solo le riservate visibili con quel filtro.
- Per gli audio vale lo stesso per precedente, prossimo e passaggio da solo, **dentro la stessa categoria** come oggi. Un audio senza categoria resta da solo.
- Se si accende o si spegne «Riservata» sull'audio caricato, l'ascolto non si interrompe e la playlist cambia gruppo.

### 7.5 File aperto

- **PDF, immagine e lettore di un audio riservati:** schermo protetto finché la schermata è aperta.
- **Regola del minuto per PDF e immagini:** tornando dopo più di un minuto il lettore è chiuso e si è nell'elenco. La pagina del PDF è salva. Se sopra al PDF c'è il lettore audio si chiude anche quella schermata, ma l'audio continua. [dalla revisione]

### 7.6 Audio riservato in sottofondo

- **Fuori dall'app** (notifica, schermata di blocco, cuffie, auto, orologio) il titolo è **«Audio riservato»**. I tasti restano tutti. [utente] Spariscono da lì anche autore, album e copertina scritti dentro il file, che oggi Android mostrerebbe da solo. [dalla revisione]
- **Dentro l'app,** barretta e lettore mostrano il nome vero. [utente]
- **Se suona,** la regola del minuto non fa niente. [utente]
- **Se è in pausa, o finito,** e si torna nell'app dopo più di un minuto, si chiude come con la ×: il punto resta salvo e per riprenderlo serve l'impronta. [utente]
  - Il minuto si conta da quando si è usciti dall'app, come nelle Note, non dalla pausa: chi ascolta mezz'ora a telefono bloccato, mette in pausa e rientra subito, lo trova chiuso. [proposta]
  - Vale anche se la pausa la fa una telefonata ancora in corso. [builder]
  - Se l'app era stata chiusa e si riapre, un audio riservato che non sta suonando si chiude subito. [dalla revisione]
  - Si decide sullo stato appena chiesto al lettore, mai su quello ricordato: non si deve chiudere un audio che suona. [dalla revisione]
- **Dalla schermata di blocco,** senza rientrare nell'app, un audio in pausa si riprende ancora. [utente]
- **La barretta** apre il lettore senza chiedere l'impronta: è già stata data quando l'audio è partito. Dall'elenco invece si chiede sempre. [proposta]

### 7.7 Cestino

Come per le note riservate: si legge il nome, non c'è anteprima, si ripristina o si elimina per sempre senza impronta. Il file ripristinato è ancora riservato.

### 7.8 Backup ed export

- **Backup JSON:** chiede impronta o PIN se contiene almeno una nota **o un file** riservati, anche nel Cestino. Titolo: «Crea il backup con i contenuti riservati». Se si annulla, il backup non si fa e «Ultimo backup» non cambia. L'anteprima delle immagini riservate ci va, in chiaro. [proposta: vale per tutti e tre i tipi, una regola sola]
- **Importare un backup non toglie la protezione:** un file che su questo telefono è riservato lo resta, anche se il backup è più vecchio e lo dà come normale. Il file infatti è già qui, e si aprirebbe senza impronta. [proposta, dalla revisione]
- **PDF e CSV** non contengono i file importati: non cambia niente.

## 8. Dati

- `reserved: boolean` nella parte comune delle schede (`DocumentBase`).
- **Database, versione 6:** le schede già presenti, anche nel Cestino, diventano `reserved: false`. Nessun indice nuovo.
- **Backup, schema 8:** legge anche da 1 a 7, con lo stesso valore di partenza.
- L'elenco delle schede restituisce `thumb: null` per un'immagine riservata; la scheda intera si legge solo dopo lo sblocco.

## 9. Come è fatto [builder]

Le Note passano sugli stessi pezzi, così la regola è scritta una volta sola:

| Pezzo | Cosa fa |
|---|---|
| un modulo in `src/ui/` | lo sblocco (una richiesta alla volta), lo schermo protetto e la regola del minuto |
| un componente in `src/ui/components/` | la riga con l'interruttore e il messaggio del blocco schermo assente |
| `MediaList.vue`, `DocumentSheet.vue`, `mediaImport.ts` | chip, riga, sblocco, gruppi, pannello, import |
| `playlistOf` (`core/audio.ts`) e `ui/player.ts` | gruppi degli audio, «Audio riservato», chiusura dopo la pausa |

- **Schermo protetto con più schermate aperte** (il lettore audio sopra un PDF riservato): si toglie quando si chiude l'ultima.
- **In Java** cambia solo `AudioService.java` (e il plugin che gli passa la playlist): ogni audio porta con sé se è riservato, e per quelli il servizio mostra fuori solo il titolo. [dalla revisione]
- **Video** dovrà solo aggiungere il suo tipo e, nella sua schermata, chiamare la protezione comune. Se suonerà in sottofondo, vale §7.6.

## 10. Verifiche

- **Test automatici:** migrazione dalla versione 5; backup 7 e più vecchi; anteprima assente dall'elenco; sblocco riuscito, annullato e doppio; gruppi di immagini e audio; import dal filtro con e senza blocco schermo; regola del minuto su ogni schermata, prima e dopo 60 secondi, con l'audio che suona e in pausa; schermo protetto con due schermate; backup con un solo file riservato; import di un backup vecchio su un file riservato; app riaperta con un audio riservato in pausa. I test delle Note restano verdi.
- **Sul telefono, con l'utente:** impronta e PIN, annullare, screenshot e app recenti per i tre tipi, titolo nella schermata di blocco con un MP3 che ha autore e copertina, ascolto oltre un minuto a telefono bloccato, pausa lunga e ritorno, backup, aggiornamento dell'app con i dati già presenti.
- **Nel browser** l'impronta non c'è e tutto si apre senza richiesta, come oggi.

## 11. Documenti da aggiornare

`README.md` (cosa protegge e il limite), `DESIGN.md` (categorie speciali, filtro, riga, pannello), i `README.md` delle cartelle toccate, `TODO-v1.1.md`, il passaggio di consegne. Modifiche piccole: `README.md`, `DESIGN.md` e `src/core/model.ts` hanno altre modifiche in corso in `main`.

# SessionTracker 1.1 — Audio

- Data: 2026-12-24
- Stato: riletta da un revisore con il contesto pulito; completa degli esiti della prova sul telefono (§5) e **approvata dall'utente il 2026-12-24** insieme al mockup
- Parte da: `main` a `98549df`, cioè la v1, gli avvisi, «Leggere» e «Immagini». Questo documento estende `2026-12-19-leggere-pdf-design.md` e `2026-12-23-immagini-design.md`: ciò che qui non è detto è **come in Immagini**, e in mancanza come in Leggere.
- Versione 1.1, quarta parte. Video e il backup dei file pesanti avranno spec proprie.
- Legenda: **[utente]** = deciso dall'utente · **[proposta]** = proposta del progettista, da approvare con questa spec e con il mockup · **[misurato]** = visto in una prova sul Pixel 8a · **[builder]** = scelta tecnica di chi progetta o costruisce · **[dalla revisione]** = aggiunto dopo la rilettura · **[da provare]** = dipende da una prova non ancora finita
- Mockup cliccabile: `mockup/audio.html`.
- Costruita il 2026-12-24. Le differenze, e le prove sul telefono ancora da fare, sono in `../handoff-2026-12-24-audio.md` e in `TODO-v1.1.md`.

## 1. Intento

L'utente vuole tenere dentro l'app i suoi audio, divisi per categoria, e ascoltarli **anche a schermo spento o mentre usa altro**. [utente]

Quando non capisce una parola torna indietro di due secondi e rallenta. [utente, con parole sue] Quindi non è musica: è parlato da capire. Nella prova ha usato un podcast di 19 minuti. L'ipotesi delle lezioni registrate, cioè file molto lunghi, non è confermata: l'app deve andare bene per tutti e due.

## 2. Obiettivi

1. Una voce **«Audio»** nel menù, sotto Immagini, nello stesso gruppo tra i due divisori. [utente]
2. Si importano file audio dal telefono con il **«+»** e si dividono in categorie. [utente] Dal 2026-12-24 **ogni sezione ha le sue** (Leggere, Immagini, Audio, e poi Video), non più un elenco condiviso. [utente]
3. L'audio **continua a schermo spento e nelle altre app**, con la pausa dalla schermata di blocco. [utente]
4. Nel resto di SessionTracker una **barretta in basso** con titolo e pausa; un tocco riapre il lettore, e il «+» sta più su. [utente]
5. Un pulsante **«Riascolta piano»**, piccolo, con la freccia e il 2: indietro di 2 secondi a 0,5×, poi la velocità torna da sola quella di prima. [utente: 0,5× dopo averlo provato, forma e posto dopo il mockup] Prende il posto di «indietro di 2»; non ci sono nemmeno «indietro di 10» e «avanti di 30». [utente]
6. **Le categorie sono le playlist:** due tasti ai lati di Play passano al precedente e al prossimo della stessa categoria. [utente]
7. Ogni audio **riprende da dove si era rimasti**. [proposta]

## 3. Non-obiettivi

- Registrare dall'app. [proposta]
- Playlist diverse dalle categorie, ordine scelto a mano, ripetizione e ordine casuale. [proposta]
- Ascoltare audio da internet, o riceverli da «Condividi».
- Trascrizione, segnalibri, tagli, equalizzatore, spegnimento a tempo.
- Comandi per Android Auto, orologi e widget oltre a quelli che Android mostra da sé.
- Copertine: un file può averne una dentro, l'app non la mostra.
- Il trasporto dei file con il backup (parte successiva della 1.1).

## 4. Anti-obiettivi (fallimento anche se tutto funziona)

- **L'audio si ferma o tace da solo** a schermo spento.
- **Si perde il punto** in cui si era, perché Android ha chiuso l'app.
- **L'audio resta lento** dopo «Riascolta piano».
- **L'audio non si riesce a fermare:** suona e non si trova il comando.
- **La barretta copre qualcosa:** l'ultima riga di un elenco, il «+», la snackbar, i pulsanti di un pannello.
- **Un audio importato sparisce,** o compare in Leggere o in Immagini.
- **Leggere e Immagini cambiano comportamento.**

## 5. Vincoli

- **Android 17 zittisce senza errori** l'audio di un'app in sottofondo che non ha un servizio in primo piano; per chi, come noi, ha `targetSdk` 37, il servizio deve anche essere partito con l'app visibile o per un gesto dell'utente ([Background audio hardening](https://developer.android.com/about/versions/17/changes/bg-audio)). Una parte in Java è quindi inevitabile, qualunque strada si scelga.
- **Il tipo di servizio è `mediaPlayback`,** con i permessi `FOREGROUND_SERVICE` e `FOREGROUND_SERVICE_MEDIA_PLAYBACK`. Android li concede all'installazione, senza chiedere niente. Non ha un limite di durata ([service types](https://developer.android.com/develop/background-work/services/fgs/service-types)).
- **Dopo 10 minuti di pausa** il servizio smette di essere in primo piano e Android può chiuderlo ([MediaSessionService](https://developer.android.com/media/media3/session/background-playback)).
- **A schermo spento la pagina web può essere ferma:** niente di ciò che serve all'ascolto può dipendere dal JavaScript. Vale anche per il punto raggiunto.
- Tutto offline; `src/db/` non chiama mai `src/platform/`.

### La prova sul Pixel 8a (APK da buttare, `com.sessiontracker.audiotest`)

| Cosa | Esito |
|---|---|
| Il servizio parte con il diritto di suonare in sottofondo | sì: Android lo registra come partito con l'app visibile [misurato] |
| «Riascolta piano» | sei usi, anche premuto due volte di fila: la velocità è sempre tornata quella di prima, anche quando era 0,75× [misurato] |
| Un'altra app che suona | l'audio si ferma [misurato] |
| App tolta dalle recenti **da ferma** | il servizio si chiude, senza avanzi [misurato] |
| A schermo spento, senza cavo, con l'app tolta dalle recenti **mentre suona** | 9 minuti di fila senza un salto: 545 secondi di audio in 545 secondi. Intanto Android è entrato due volte nel risparmio energetico pieno (`device_idle=full`) [misurato] |
| L'audio zittito da Android | mai: nessuna riga su quest'app nel suo registro, e l'utente l'ha sempre sentito [misurato] |
| Pausa e ripresa dalla schermata di blocco | sì, provate dall'utente [misurato]; gli altri tasti si guardano nell'app vera |
| Ripresa dopo 14 minuti di pausa, senza riaprire l'app | sì, dallo stesso punto; il telefono era appena stato sbloccato [misurato] |
| Un'ora intera, telefonata, cuffie scollegate, passaggio al prossimo a schermo spento | **non provati**: si provano nell'app vera (§10) [da provare] |

Durante la pausa lunga il lettore è tornato «fermo» (`STATE_IDLE`) pur restando caricato: «riprendi» deve quindi poter preparare di nuovo il file. [misurato]

## 6. Approcci considerati

### Chi fa suonare il file

| Approccio | Pro | Contro | Esito |
|---|---|---|---|
| **A. Media3**, la libreria di Google, in un servizio | La strada documentata; notifica, schermata di blocco, telefonate, cuffie e risparmio energetico li gestisce lei; meno Java nostro | Una libreria nuova e un APK più grande | **scelto** [utente] |
| B. L'audio della pagina web, tenuto vivo da un nostro servizio | Nessuna libreria, identico nel browser | Non documentato; se Android ferma la pagina, l'audio si ferma; notifica a mano | scartato |
| C. Il `MediaPlayer` di Android in un nostro servizio | Nessuna libreria | Notifica, telefonate, cuffie e risparmio energetico da scrivere e mantenere noi | scartato |

La regola «Java solo dove Android non lascia alternative» è rispettata: il servizio serve comunque, e la A è quella che ne chiede di meno.

### Dove si salva il punto raggiunto

| Approccio | Esito |
|---|---|
| **Il servizio lo scrive in un suo piccolo archivio, e l'app lo riporta nella scheda** | **scelto** [builder]: funziona anche se la pagina è ferma o chiusa |
| Solo l'app, nel database | scartato: a schermo spento può non girare, e un'ora di ascolto andrebbe persa |

### La barretta

| Approccio | Esito |
|---|---|
| **Una fascia sua sotto le schermate,** che si accorciano | **scelto** [builder]: «+», ultima riga e barra di Android vanno a posto da soli |
| Una fascia sopra le schermate | scartato: ogni schermata dovrebbe sapere di farle spazio |

## 7. Comportamento

### 7.1 La voce del menù

«Audio», sotto Immagini. [utente] Icona: Play con le onde, disegnata per l'app (`AppIcon.vue`), al posto delle cuffie. [utente, 2026-12-24]

### 7.2 L'elenco

È `MediaList.vue`, come Leggere. Cambia solo:

- **La riga di supporto** ha la durata al posto delle pagine. [proposta]

  ```
  Podcast — lezione 4
  ■ Inglese · 18:48 · gio 24 dic
  ```

- **L'audio caricato** (quello della barretta) ha in testa alla riga di supporto `graphic_eq` e «In ascolto», o «In pausa», in `primary`. [proposta]
- **La durata** si scrive «18:48», o «1:02:05» oltre l'ora. Se il file non la dice, manca.
- **Stato vuoto:** «Nessun audio», «Importa un podcast o una lezione: restano solo sul telefono.» Con un filtro: «Nessun audio in questa categoria». [proposta]
- **«File mancante»:** come in Leggere. Il tocco dice «Il file non c'è più. Reimporta l'audio.»
- **Un tocco apre il lettore e fa partire l'audio** dal punto in cui si era. [proposta] Se è già quello caricato, apre il lettore e basta: né riparte né si ferma.

### 7.3 Importare

- Il «+» apre il selettore del telefono limitato agli audio, con la scelta multipla. [proposta]
- **Si accetta tutto ciò che il telefono sa suonare,** senza un elenco di formati scritto a mano: dopo la copia si apre il file e se ne legge la durata; se non si apre, si rifiuta e si cancella la copia. [proposta] In pratica: MP3, M4A, AAC, OGG e Opus (i vocali), WAV, FLAC, AMR.
- **Uno solo:** come in Immagini, si apre subito il pannello «Nuovo audio» con nome vuoto («Se lo lasci vuoto resta «podcast_completo».») e categoria, che parte dal filtro. Solo «Salva» copia il file. [proposta]
  - L'alternativa è Leggere: nessun pannello, resta il nome del file. Più rapido, ma il nome si cambia dopo con la pressione lunga. Nel mockup si provano tutti e due.
  - Che il file si possa suonare si sa solo dopo la copia, quindi **dopo** «Salva»: diverso dalle immagini, che si controllano prima. Voluto: solo Media3 sa cosa sa suonare, e legge dalla cartella privata. [dalla revisione]
- **Più d'uno:** entrano con il nome del file, senza pannello, la prima scelta in cima; un messaggio solo alla fine, come in Immagini. [proposta]
- **Messaggi:** «Audio importato.», «8 audio importati.», «7 audio importati, 1 no: «x.wma».» Un file che non si può suonare: «Questo audio non si può riprodurre.» Copia fallita o spazio finito: «Importazione non riuscita.»

### 7.4 Il lettore

Una schermata intera, con i comandi in basso, dove arriva il pollice. [proposta]

```
┌──────────────────────────────┐
│ ←                            │
│                              │
│            (icona)           │
│                              │
│  Podcast — episodio 12       │
│  ● Inglese · 1 di 3          │
│  ━━━━━●───────────────────   │
│  5:20                 18:48  │
│                              │
│   1×                    ↺2   │
│        ⏮    ( ⏸ )    ⏭      │
└──────────────────────────────┘

velocità aperta:
│  (1,5× ━━━━━━━●────)    ↺2   │
```

- **Barra di avanzamento** che si trascina. Mentre il dito trascina, il tempo a sinistra segue il dito; l'audio salta solo al rilascio.
- **I tasti:** play/pausa grande al centro, «Audio precedente» e «Prossimo audio» ai lati (§7.10). «Riascolta piano» (§7.5) sta più in alto, in diagonale, a destra. [utente]
- **Velocità:** si vede solo il numero («1×»), in alto a sinistra, di fronte a «Riascolta piano». [utente: niente fila di pulsanti; proposta: il posto] **Un tocco** passa a quella dopo, in giro: 1× → 1,5× → 2× → 0,5× → 1×; da una velocità intermedia va alla prima più alta del giro. [utente: il giro] **Tenendolo premuto** si allunga in una barra da **trascinare**, da 0,5× a 2× a passi di 0,05: subito, senza staccare il dito, o dopo. [utente: la barra e la pressione lunga; proposta: gli estremi e i passi] Cambia mentre si trascina; si richiude toccando un altro punto. Il tono della voce non cambia. **Ogni audio ricorda la sua.** [proposta] Il volume resta ai tasti del telefono.
- **Alla fine parte il prossimo** della categoria. [utente] Dopo l'ultimo, o senza categoria, si ferma: il lettore resta in fondo, così «Riascolta piano» fa risentire l'ultima parola; Play ricomincia da capo, e riaprendolo un altro giorno parte dall'inizio. [dalla revisione]
- **Uscendo dal lettore l'audio continua,** e compare la barretta. Indietro torna dov'eri.
- **In orizzontale** tutti i comandi restano raggiungibili, scorrendo se serve.
- Con TalkBack la barra dice «5 minuti e 20 secondi di 18 minuti e 48».

### 7.5 «Riascolta piano»

- Torna indietro di **2 secondi**, suona a **0,5×** e, arrivato al punto in cui eri, rimette la velocità di prima. [utente: 0,5×]
- **Premuto ancora** mentre è lento, torna indietro di altri 2 secondi; il punto in cui la velocità torna normale resta il primo.
- **In pausa** fa ripartire l'audio.
- **Torna normale anche se** salti in un altro punto, avanti o indietro (dalla barra del lettore o della schermata di blocco), cambi la velocità, cambi audio, o l'audio finisce. [dalla revisione] Altrimenti, premuto al minuto 15 e poi tornati al minuto 1, 14 minuti andrebbero a 0,5×.
- **Resta lento** solo con un altro «Riascolta piano». In pausa resta lento e riprende lento.
- Mentre è lento il pulsante è acceso (`secondary-container`), e la velocità scelta non cambia né si salva: lo 0,5× di «Riascolta piano» non deve mai diventare la velocità dell'audio.
- Nei primi 2 secondi torna all'inizio.

### 7.6 La barretta

- **Un audio è «caricato»** da quando lo si apre finché: si tocca la ×, lo si elimina, il suo file non si legge più, si importa un backup, o Android chiude il servizio (app tolta dalle recenti in pausa, lunga pausa ad app chiusa). Arrivato alla fine resta caricato, in pausa. [dalla revisione] Riaprendo l'app dopo che il servizio è stato chiuso la barretta non c'è, e l'audio si riprende dall'elenco.
- **Quando c'è:** finché un audio è caricato, in tutte le schermate, tranne:
  - nel lettore dell'audio, dove sarebbe un doppione;
  - **a schermo intero** nei PDF e nelle immagini: l'audio continua, la barretta torna uscendo. [proposta]
- **Cosa contiene:** play/pausa, il titolo su una riga, la **×** che la chiude, e un filo in alto che mostra a che punto è. [utente: titolo e pausa; proposta: × e filo]
- **La ×** ferma l'audio, tiene il punto e fa sparire barretta e notifica. [proposta] Serve un comando visibile: un audio che suona si deve poter fermare del tutto.
- Se l'audio si chiude da solo per un errore mentre il lettore è aperto, si chiude anche il lettore. [dalla revisione]
- **Un tocco sul titolo** apre il lettore sopra la schermata in cui sei; Indietro ti riporta lì. [utente: il tocco]
- **Aspetto:** alta 64 px più la barra di Android, `surface-container-high`, senza ombra (Regola Tonale). Segue il tema chiaro e scuro. [proposta]
- **Il «+»** le sta sopra, sempre a 16 px. [utente: si sposta] **La snackbar** sta tra la barretta e il «+», che sale come adesso; nel lettore copre per un attimo i tasti in basso.
- **Pannelli, menù e dialog** la coprono con il loro velo, come coprono il resto; finché sono aperti non si tocca. **La tastiera** si apre solo dentro i pannelli, che stanno già sopra.
- **Nel lettore di PDF non a schermo intero** c'è: si può ascoltare una lezione leggendo le sue slide.

### 7.7 Notifica e schermata di blocco

- Le crea Android dal servizio: titolo, barra, play/pausa, precedente, prossimo e «Riascolta piano». [proposta] Quali pulsanti mostrare e in che ordine lo decide Android. [da provare]
- **Un tocco** apre l'app dov'era, con la barretta. Non apre il lettore: coprirebbe quello che stavi scrivendo. [builder]
- Android la mostra solo mentre un audio è caricato: niente notifica fissa quando non si ascolta.
- Nella schermata di blocco si legge il titolo dell'audio: non esistono audio riservati.

### 7.8 Interruzioni

| Succede | L'audio |
|---|---|
| Telefonata, assistente, navigatore, avviso di una task | si ferma e **riparte da solo** quando finisce |
| Un'altra app comincia a suonare | si ferma e resta in pausa |
| Cuffie scollegate | si ferma: non deve uscire dall'altoparlante |
| App tolta dalle recenti mentre suona | continua; si ferma dalla notifica. In pausa, invece, si chiude |
| Pausa di più di 10 minuti | si riprende dalla notifica finché Android tiene vivo il servizio: dopo 14 minuti c'era ancora [misurato]. Se lo chiude, la notifica sparisce, il punto è salvo e si riprende dall'app |
| Telefono riavviato | niente riparte da solo; il punto è salvo |
| «Precedente» e «successivo» da cuffie, auto o orologio | passano all'audio precedente e al prossimo della categoria, come nel lettore. Sul primo «precedente» non fa niente: quello normale di Android riporterebbe all'inizio e farebbe perdere il punto [dalla revisione] |

### 7.9 Rinominare, eliminare, backup

- **Pressione lunga** → «Modifica audio»: nome, categoria, «Elimina». Rinominando l'audio caricato cambiano anche barretta e notifica.
- **Eliminare l'audio caricato lo ferma subito** e toglie la barretta; il punto resta. «Annulla» rimette la scheda con il punto giusto, e non fa ripartire l'audio.
- Nel Cestino: la stessa icona del menù, etichetta «Audio».
- **Importare un backup:** dopo la conferma l'audio si ferma, qualunque sia, e solo allora si sostituiscono i dati. I punti ancora nel servizio non devono sovrascrivere quelli del backup: l'ordine è al §8. Se l'import fallisce i dati sono quelli di prima, e il punto non è perso.
- **Esportare un backup** scrive prima il punto dell'audio in ascolto, senza fermarlo.
- **Un file che non si legge più,** toccato nell'elenco o mentre suona: l'audio si chiude con «Questo audio non si può riprodurre.» Passando al prossimo o al precedente, invece, si salta (§7.10).

### 7.10 Le categorie come playlist

- **Leggere, Immagini e Audio hanno ognuna le sue categorie;** Video avrà le proprie. [utente, 2026-12-24] Il tipo della categoria (`CategoryKind`) è quello del documento, quindi Video lo riceve insieme al suo tipo.
- **Le categorie che c'erano si dividono una volta sola,** all'aggiornamento (database 5) o importando un backup fino al 6: ognuna va nelle sezioni dove ha dei file, Cestino compreso, con lo stesso nome, colore e forma. Una mai usata va in tutte e tre: l'utente la elimina dove non serve. [proposta]

- **La playlist di un audio** sono gli audio della sua stessa categoria, **nell'ordine dell'elenco**: il prossimo è la riga sotto, il precedente quella sopra. [utente: categorie come playlist; proposta: l'ordine] Vale anche se l'elenco è su «Tutti» o su un altro filtro.
- **Senza categoria** non c'è playlist: un vocale non deve far partire un audio che non c'entra. [proposta]
- **Dopo l'ultimo** non si ricomincia: «prossimo» è spento, come «precedente» sul primo.
- **Quello a cui si passa parte dal suo punto** e con la sua velocità, come toccandolo nell'elenco. Quello lasciato a metà tiene il suo punto; quello finito torna all'inizio.
- **Chi ha «File mancante» si salta.** Se quello a cui si passa non si apre, si va oltre nella stessa direzione; se non se ne apre nessuno, l'audio si ferma.
- **A schermo spento funziona lo stesso,** sia da solo sia dai comandi della schermata di blocco e delle cuffie. [da provare nell'app vera]
- **La playlist segue le modifiche** fatte mentre si ascolta: import, eliminazione, «Annulla», rinomina, cambio di categoria.
- Nel lettore, accanto alla categoria, «1 di 3»; con un audio solo non c'è.

## 8. Dati

- **`AudioDocument`**, terza forma dell'unione `Document`, con `kind: 'audio'`:

  | Campo | Cosa contiene |
  |---|---|
  | `durationMs` | la durata letta all'import, o `null` |
  | `lastPositionMs` | il punto raggiunto; 0 all'inizio e quando finisce |
  | `speed` | la velocità scelta; parte da 1 |

- **Database:** resta alla versione **4**. L'indice `kind` c'è già.
- **Backup:** `SCHEMA_VERSION` **6** (poi **7**, con le categorie divise), così un'app vecchia lo rifiuta invece di mostrare gli audio come PDF rotti. Da 1 a 5 si leggono ancora. I valori di riserva dei backup vecchi vanno dati secondo il `kind`: oggi `upgradeDocument` li dà a tutti come fossero PDF, e le immagini di un backup 5 si ritroverebbero le pagine. [dalla revisione]
- **I file:** `documents/<id>.<estensione>`. L'estensione è quella del file scelto, ridotta a lettere minuscole e cifre, o `audio` se manca: chi lo suona guarda il contenuto, non il nome. [builder]

### Quando si salva il punto

- **Il servizio** lo scrive ogni 5 secondi mentre suona, e subito a ogni pausa, salto, fine, cambio di audio e chiusura. Se Android chiude tutto si perdono al massimo 5 secondi. Alla fine scrive 0.
- **L'app** lo riporta nella scheda a ogni pausa, chiusura, cambio di audio e fine, quando va in secondo piano o torna in primo piano, e all'avvio.
- Il punto del servizio vince sempre su quello della scheda: si ascolta solo da lì.

Le regole che evitano di perderlo [dalla revisione]:

1. **Un audio parte dal punto del servizio,** se ce n'è uno, altrimenti da quello della scheda. Vale anche se si tocca la riga mentre l'app sta ancora riportando i punti.
2. **Niente si scrive finché il file non è pronto,** e il punto di partenza si dà insieme al file, non con un salto dopo: un file che non si apre non deve azzerare il punto.
3. **«Dimentica» vuol dire «cancella se è ancora quello che ho letto»:** intanto il servizio può averne scritto uno più nuovo.
4. **Le schede nel Cestino contano:** il loro punto si scrive. Si butta solo quello di una scheda che non esiste più.
5. **Eliminare:** si chiude l'audio, si aspetta il suo ultimo punto, lo si scrive nella scheda, e solo allora la scheda va nel Cestino. «Annulla» rimette la scheda com'era in quel momento, quindi deve avere già il punto giusto.
6. **Importare un backup:** si chiude l'audio, si riportano tutti i punti nelle schede, si svuota l'archivio del servizio, e solo allora si importa. Fino alla fine dell'import gli eventi del lettore non scrivono niente.
7. **Ogni stato dice di quale audio è,** con un numero che cresce e il momento in cui è stato preso: una pausa di A che arriva quando si ascolta già B non deve finire nella scheda di B.
8. **Il servizio passa al prossimo da solo,** anche con la pagina ferma: il punto di quello lasciato si scrive **prima** di caricare l'altro, e al ritorno l'app riporta nelle schede i punti di tutti quelli ascoltati, non solo dell'ultimo.
9. **Lo stato dice a parte la velocità scelta e se si va piano:** così lo 0,5× di «Riascolta piano» non si può salvare per sbaglio. Cambiando audio, il ritorno alla velocità normale si annulla prima di caricare l'altro, che parte con la sua.

- La barra del lettore non chiede il punto di continuo: l'app riceve gli eventi (parte, si ferma, salta, cambia velocità) e tra uno e l'altro lo calcola dal tempo passato.

## 9. Architettura

- **Android** (`android/app/src/main/java/com/sessiontracker/app/`):
  - `AudioService.java`: il `MediaSessionService` di Media3 con il lettore, i pulsanti, «Riascolta piano» e il salvataggio del punto;
  - `AudioPlayerPlugin.java`: il ponte con l'app. Comandi: carica e suona, playlist, pausa, riprendi, vai a, precedente, prossimo, riascolta piano, velocità, chiudi, stato, punti salvati, durata di un file. Un solo evento: lo stato;
  - **La playlist la tiene il servizio,** perché deve andare avanti anche con la pagina ferma: l'app gli manda per ogni audio id, file, titolo, velocità e punto, e la rimanda quando cambia qualcosa. Il servizio carica un audio alla volta, così ognuno parte dal suo punto (regola 2 del §8);
  - `androidx.media3:media3-exoplayer` e `media3-session` **1.11.2**, l'ultima stabile; nel manifest il servizio, i due permessi e `WAKE_LOCK`. Media3 aggiunge da sé `ACCESS_NETWORK_STATE`: l'app non ne ha bisogno, si toglie se la riproduzione funziona lo stesso.
  - Il lettore ha l'attributo «parlato»: per un suono breve di un'altra app fa pausa invece di abbassare il volume. **Gli ultimi 30 secondi ascoltati restano in memoria** (`setBackBuffer`): «Riascolta piano» torna indietro lì dentro, esatto con ogni formato. [builder, corretto scrivendo il piano: l'indice degli MP3, `FLAG_ENABLE_INDEX_SEEKING`, in Media3 1.11.2 non si usa quando il file ha già una sua tabella dei salti, cioè proprio in molti MP3 a velocità variabile; resta acceso per quelli senza tabella] In quegli MP3 un salto lontano, e il punto ripreso dopo aver chiuso l'app, può essere spostato di qualche secondo: si misura sul telefono. Per AAC e AMR, che non hanno indice, resta il salto a tempo costante.
- **`src/core/`:** il tipo in `model.ts`; `audio.ts`, nuovo, con funzioni pure: durata scritta, punto calcolato tra due eventi, regole di «Riascolta piano» per il browser, giro e limiti delle velocità, playlist di un audio, precedente e prossimo.
- **`src/db/repo.ts`:** `addDocument`, `updateDocument` (punto e velocità), righe del Cestino.
- **`src/platform/audioPlayer.ts`,** nuovo: i comandi e lo stato. Su Android il plugin; **nel browser un `<audio>`** con le stesse regole, così `npm run dev` e i test funzionano.
- **`src/ui/`:**
  - `player.ts`, nuovo: l'audio caricato, condiviso da tutta l'app; è l'unico che parla con `audioPlayer.ts` e che riporta il punto nelle schede;
  - `screens/AudioScreen.vue` e `screens/PlayerScreen.vue`, con i livelli `audio` (voce del menù) e `player`. `player` si apre sopra qualunque schermata, quindi in `App.vue` viene dopo tutte le altre;
  - `components/MiniPlayer.vue`: la barretta. Sta sotto `.screens`, che si accorcia; con lei presente la barra di Android la gestisce lei (`--nav-h` a 0 **solo** dentro `.screens`, perché menù e pannelli la usano ancora). Tre cose non vengono da sole [dalla revisione]: la snackbar sta fuori da `.screens` e va alzata; la barretta ha bisogno del suo `inert` con un pannello aperto; lo schermo intero del PDF è uno stato privato di `PdfReaderScreen.vue` e va reso visibile ad `App.vue`, con la barretta che sparisce **prima** che la pagina si misuri;
  - `mediaImport.ts`: l'import di uno e di più file diventa comune a immagini e audio, senza cambiare i testi delle immagini;
  - `DocumentSheet.vue`: «Nuovo audio» e «Modifica audio».
- **Documenti:** `README.md` delle cartelle, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, gli indici, `TODO-v1.1.md`.

## 10. Test

- **Unit test:**
  - durata scritta; punto calcolato, con velocità diverse e mai oltre la fine; «Riascolta piano» (premuto due volte, vicino all'inizio, salto avanti e indietro, cambio di velocità, fine e ultima parola); giro delle velocità, anche da una intermedia; playlist (ordine, senza categoria, ultimo, file mancante);
  - `documents('audio')` non dà PDF né immagini, e viceversa; backup da 1 a 5 letti, con le immagini del 5 senza campi da PDF, e 6 completo di punto e velocità; Cestino e file orfani con un audio.
- **Interfaccia** (con un lettore finto al posto del plugin):
  - voce nel menù, elenco, durata, «In ascolto», filtro, stati vuoti, «File mancante»;
  - import di uno (pannello, nome vuoto, annullamento che non copia) e di più, uno rifiutato in mezzo;
  - lettore: comandi, trascinamento, velocità toccata, trascinata e ricordata, precedente e prossimo, fine con e senza prossimo, playlist che cambia durante l'ascolto;
  - barretta: compare in tutte le schermate, non nel lettore né a schermo intero; × ferma e tiene il punto; il tocco apre il lettore e Indietro torna dov'eri; con un pannello aperto è inerte;
  - le nove regole del §8, una per una, compresi un evento in ritardo dell'audio di prima, «Annulla» dopo aver eliminato quello in ascolto e un backup importato mentre suona.
- **I test di Leggere e Immagini restano verdi senza cambiare quello che si aspettano;** nei test del backup può cambiare il numero dello schema.
- **Il Java non ha test automatici:** si prova sul telefono, con le voci del §5 rifatte nell'app vera, e in più: crescita dell'APK, il passaggio al prossimo a schermo spento, tempo di import di un file grande, un vocale, un MP3 a velocità variabile, la barretta con pannelli, tema chiaro e scuro, carattere grande.

## 11. Lasciato al builder

- Come `mediaImport.ts` riceve ciò che cambia tra immagini e audio.
- **Riprendere dalla schermata di blocco dopo che Android ha chiuso il servizio** non si fa: costerebbe un `MediaLibraryService` e una copia di file, titolo e velocità nel servizio, e nella prova dopo 14 minuti il servizio c'era ancora. [builder]
- Il disegno del «2» sull'icona: Material Symbols ha 5, 10 e 30, non 2.

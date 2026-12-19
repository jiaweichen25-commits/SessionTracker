# Passaggio di consegne — 1.1, categorie speciali e avvisi

Data: 2026-12-19. Segue `handoff-2026-12-11-note.md`. Per le regole dell'utente e l'ambiente Android vale ancora `handoff-2026-12-11.md`.

## Stato

- **Spec:** `docs/superpowers/specs/2026-12-19-categorie-speciali-avvisi-design.md`, approvata dall'utente. Dopo la revisione finale sono cambiati §7.4 e §8: c'è il campo `remindedAt`, segnato [builder, dalla revisione finale].
- **Piano:** `docs/superpowers/plans/2026-12-19-categorie-speciali-avvisi.md`, 9 task, tutti fatti, comprese le prove sul telefono (vedi sotto).
- **Esecuzione:** inline, con i test scritti prima del codice. Alla fine, la revisione di tutto il branch con un revisore dal contesto pulito.
- **Branch:** `claude/v1-1-avvisi-db18bd`, partito da `main` a `1c6823e`. Nessun push, nessun merge.
- **Verifiche:**
  - `npm test`: 237 test, 40 file;
  - `npx vue-tsc --noEmit` pulito;
  - `npm run build` ok;
  - APK di debug compilato (`android/app/build/outputs/apk/debug/app-debug.apk`).
- **Provato nel Browser:** il mockup, con la campanella nella riga, l'interruttore «Importante», il chip «Riservata» e la riga con lo scudo. Nessun errore in console.

## Cosa c'è di nuovo

- **Riservata, categoria speciale delle note:**
  - nella schermata Note la fila del filtro c'è sempre: «Tutte», «Riservata» con lo scudo (`shield_lock`), poi le categorie;
  - nella riga lo scudo e «Riservata» prendono il posto dei punti;
  - con il filtro «Riservata» il + apre una nota già riservata. Senza blocco schermo la nota parte non riservata, e compare il motivo.
- **Importante, categoria speciale delle task:**
  - interruttore nel pannello della task, sotto la scadenza;
  - campanella (`notification_important`) e «Importante» all'inizio della riga, nella Giornata e in Più avanti. Sulla task fatta sparisce, ma resta salvato;
  - senza scadenza compare «Aggiungi una scadenza per ricevere l'avviso».
- **Permessi:**
  - la prima accensione chiede il permesso delle notifiche; se l'utente lo nega compare «Notifiche spente…»;
  - poi, una volta sola, il dialog di «Non disturbare» con «Non ora» e «Apri Impostazioni».
- **Avvisi:**
  - il giorno prima della scadenza, all'orario scelto (di base le 9:00);
  - titolo «Scade domani» o «Scade oggi», testo = titolo della task;
  - si ricalcolano da soli quando cambiano le task o l'orario, e al ritorno in primo piano (`src/ui/reminderSync.ts`);
  - toccare un avviso riporta alla Giornata.
- **Impostazioni:** nuova sezione «Avvisi», con «Orario degli avvisi», «Avvisi con Non disturbare» e «Notifiche spente» (solo se le notifiche sono negate).
- **Dati:**
  - Dexie versione 3: le task hanno `important`, `remindedDue` e `remindedAt`;
  - backup versione 3, che legge anche l'1 e il 2;
  - `dndPromptShown` non si esporta e non si importa.
- **Android:**
  - `@capacitor/local-notifications` 9.0.1;
  - plugin Java `ImportantChannelPlugin`, con il canale «Importante», ad alta priorità, che può scavalcare «Non disturbare»;
  - icona `drawable/ic_stat_important.xml`;
  - nel manifest: `POST_NOTIFICATIONS`, `ACCESS_NOTIFICATION_POLICY`, `USE_EXACT_ALARM` e `SCHEDULE_EXACT_ALARM` fino all'API 32.

## Prove sul telefono (fatte con l'utente il 19/12)

Pixel 8a, Android 17, APK installato sopra la versione precedente.
- **Permessi:** `USE_EXACT_ALARM` concesso all'installazione; notifiche concesse alla prima accensione di «Importante»; il canale «Importante» è creato con importanza alta.
- **Avviso subito:** task con scadenza oggi, «Importante» acceso dopo l'orario → «Scade oggi» arriva subito. La scadenza risulta segnata come avvisata, quindi non si ripete.
- **Avviso all'orario:** con un orario a pochi minuti, l'avviso arriva all'orario.
- **Il resto:** l'utente riferisce che va tutto bene.
- **Non provato:** il riavvio del telefono prima dell'avviso, per scelta dell'utente.
- **Primo tentativo non riuscito, per l'uso:** le task con la scadenza non erano importanti, e quella importante non aveva scadenza. Il pannello salva bene (due test nuovi, `e8a0c97`). Spunto per dopo: «Orario degli avvisi» si può confondere con l'ora della scadenza, e tra i chip della scadenza manca «Oggi».

Per reinstallare, sopra la versione già installata:

```
"$LOCALAPPDATA/Android/Sdk/platform-tools/adb" install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Lista delle prove previste:
- **Aggiornamento:** task, note e categorie di prima ci sono ancora.
- **Avviso all'orario:** mettere un orario vicino nelle Impostazioni e una task importante che scade domani. L'avviso arriva all'orario, puntuale (allarmi esatti).
- **Importante acceso dopo l'orario:** l'avviso arriva subito, una volta sola. Riaprire l'app non lo ripete.
- **Orario spostato più tardi dopo l'avviso:** non arriva un secondo avviso.
- **«Non disturbare»:**
  - senza autorizzazione l'avviso è silenzioso;
  - poi autorizzare dal dialog, che apre la pagina «Accesso Non disturbare». Tornati nell'app, le Impostazioni dicono «Consentiti» e l'avviso suona.
  - Da verificare su Android 17: quella pagina basta davvero, e il canale prende il permesso di scavalcare «Non disturbare» quando si ricrea al ritorno nell'app (vedi M1 qui sotto).
- **Riavvio del telefono prima dell'avviso:** arriva lo stesso.
- **Task spuntata o eliminata prima dell'avviso:** niente avviso.
- **Permesso delle notifiche rifiutato:**
  - compare «Notifiche spente»;
  - riattivandolo dalle Impostazioni dell'app, l'avviso «subito» arriva al ritorno nell'app.
- **Tocco sull'avviso:** apre la Giornata.
- **Riservata:** chip, scudo nella riga, + con il filtro «Riservata». L'impronta funziona come prima.

## Decisioni prese durante l'esecuzione

Per ognuna: la decisione, il motivo e quanto costa se è sbagliata.

**Dati**
- **`dndPromptShown` si scarta da ogni backup importato**, anche della versione 3, come dice la spec. Costo: nessuno.
- **Un orario rotto in `reminderTime` vale 09:00, e un `reminderId` uguale a 0 diventa 1** (Android vuole un id positivo). Costo: nessuno.

**Avvisi sul telefono**
- **Allarmi esatti quando Android li concede.**
  - Prima erano inesatti e potevano arrivare fino a un'ora dopo l'orario.
  - L'app non è sul Play Store, quindi può dichiarare `USE_EXACT_ALARM`.
  - `isExactNotification` segue `checkExactNotificationSetting()`, così il plugin non apre mai la pagina «Sveglie e promemoria».
  - Costo: se un giorno l'app va sul Play Store, `USE_EXACT_ALARM` va giustificato o tolto.
- **Senza il permesso delle notifiche non si programma niente e non si chiede niente.** Dalla 8.3 `schedule()` chiede il permesso da solo, quindi lo chiederebbe a ogni ricalcolo. Costo: nessuno.
- **«Non disturbare»:**
  - `openDndSettings` apre la pagina dell'accesso a «Non disturbare» (`ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS`); se il telefono non ce l'ha, apre le impostazioni del canale;
  - il canale si ricrea a ogni ritorno in primo piano, così prende `setBypassDnd` appena l'accesso è concesso;
  - costo: se su Android 17 non basta, serve un'altra pagina. Da provare sul telefono.
- **Icona piccola dell'avviso:** la campanella, in `ic_stat_important.xml`. Senza, il plugin userebbe l'icona «info» di Android.

**Calcolo e ricalcolo**
- **Gli avvisi già gestiti e ancora validi non si cancellano (`keep`).**
  - Prima il ricalcolo, fatto pochi millisecondi dopo aver segnato la scadenza, cancellava l'avviso «subito» prima che partisse.
  - Una task fatta, o non più importante, esce da `keep`, e il suo avviso si cancella.
- **`remindedAt` (dalla revisione finale):** distingue un avviso programmato da uno partito.
  - Spostare l'orario più tardi dopo l'invio non ripete l'avviso.
  - Una spunta seguita da «Annulla» prima dell'invio lo rimette allo stesso momento.
- **Si segna solo un avviso davvero programmato.** `scheduleReminders` dice se ci è riuscito. Così con le notifiche spente l'avviso «subito» arriva quando l'utente le riattiva.
- **Il ricalcolo usa l'orologio del repository (`repo.now()`)**, che nell'app è l'ora vera e nei test è fissa.
- **Toccare un avviso chiude i livelli aperti** (menù, schermate, pannelli) e mostra la Giornata. Non sceglie la tab di oggi (M3 qui sotto).

**Interfaccia**
- **Il dialog di «Non disturbare» non compare se le notifiche sono negate:** senza notifiche non serve. Si segna come mostrato prima di aprirlo, così un secondo tocco non lo ripropone.
- **La campanella c'è anche nelle righe di Più avanti,** come dice la spec (§7.3). Il piano nominava solo la riga della Giornata.
- **In modifica, con «Importante» acceso,** il pannello controlla subito le notifiche e mostra «Notifiche spente» se servono.
- **Dal filtro «Riservata», senza blocco schermo,** la nota parte non riservata, con il motivo sotto l'interruttore.
- **Orario degli avvisi:**
  - il campo dell'ora è visibile a destra della riga;
  - un tocco sulla riga apre il selettore del telefono (`showPicker()`);
  - nel browser la riga «Avvisi con Non disturbare» dice «Non consentiti».
- **Mockup:**
  - la prima accensione di «Importante» non simula permesso e dialog;
  - in `design.json` lo scudo è disegnato a mano, perché gli esempi usano SVG e non il font.

## Revisione finale

Un revisore con il contesto pulito ha letto tutto il branch: nessun problema critico, tre importanti.

**Corretti,** ognuno con un test che prima falliva:
1. **I1:** con le notifiche negate (o un errore del plugin), la scadenza veniva segnata come avvisata, e l'avviso «subito» non arrivava più.
2. **I2:**
   - spostare l'orario più tardi dopo l'invio ripeteva l'avviso;
   - una spunta seguita da «Annulla» prima dell'invio lo perdeva.
   - Corretto con il campo `remindedAt`.
3. **I3:** gli avvisi inesatti potevano arrivare fino a un'ora dopo l'orario. Ora sono esatti quando Android lo concede.

**Rimandati** (minori, da valutare con l'utente):
- **M1:** `isDndAllowed` può dire «Consentiti» con l'accesso concesso anche se il canale, personalizzato dall'utente, non scavalca «Non disturbare». Da verificare sul telefono.
- **M2:** un import cancella il `dndPromptShown` del telefono, quindi il dialog può ricomparire una volta.
- **M3:** toccare un avviso non seleziona la tab di oggi, se l'app era su un'altra tab della Giornata.
- **M4:** sotto il dialog di «Non disturbare» il pannello della task non diventa inerte: con tastiera o TalkBack il fuoco può arrivarci.
- **M5:** il commento e il README di `appLifecycle.ts` non citano i nuovi usi (`reminderSync.ts`, `SettingsScreen.vue`).
- **M6:** se il primo giro del ricalcolo dà errore, un ricalcolo arrivato nel frattempo si perde, fino al prossimo cambio.

## Limiti noti

- Gli avvisi sono locali: nel browser non esistono.
- `reminderTasks()` legge tutte le task e tutte le voci a ogni cambio. Con i dati di un'app personale va bene.
- Le parti successive della 1.1 (Leggere per i PDF, Immagini, Audio, Video) avranno spec e piani propri.

# Passaggio di consegne — Note, categorie con forma e colore, icone

Data: 2026-12-11. Segue `handoff-2026-12-11-fine-v1.md` (v1 completata). Per le regole dell'utente e l'ambiente Android vale ancora `handoff-2026-12-11.md`.

## Stato

- **Spec:** `docs/superpowers/specs/2026-12-11-note-categorie-icone-design.md`, approvata dall'utente. Estende la spec della v1, aggiornata nei punti toccati.
- **Piano:** `docs/superpowers/plans/2026-12-11-note-categorie-icone.md`, 13 task, tutti fatti. Esecuzione inline con test prima del codice.
- **Branch:** `claude/modest-payne-96b5b1`, partito da `main` a `47adb9e` (v1 unita). Nessun push, nessun merge.
- **Verifiche:**
  - `npm test`: 177 test, 35 file;
  - `npx vue-tsc --noEmit` pulito;
  - `npm run build` ok;
  - APK di debug compilato (`android/app/build/outputs/apk/debug/app-debug.apk`).
- **Provato nel Browser** (dev server, dati d'esempio):
  - forme nelle righe;
  - icone del menù;
  - schermata Note con filtro e riga riservata;
  - pannello della nota;
  - pressione lunga → pannello della categoria sopra quello della nota.
- **Non ancora provato sul telefono:** vedi sotto.

## Cosa c'è di nuovo

- **Note:**
  - titolo facoltativo;
  - categoria tra quelle delle note;
  - interruttore «Riservata», che vuole il titolo.
- **Note riservate:**
  - testo coperto (`••••••••`) nell'elenco e nel Cestino;
  - si aprono con impronta o PIN (plugin Java `DeviceLock`);
  - schermo protetto mentre sono aperte;
  - si richiudono dopo più di un minuto fuori dall'app, salvando le modifiche;
  - escluse dal PDF;
  - il backup JSON che le contiene chiede impronta o PIN.
- **Categorie:**
  - due elenchi separati, delle task e delle note;
  - colore (8) e forma (stella, cerchio, quadrato, triangolo, esagono) scelti dall'utente;
  - «Nuova» apre il pannello della categoria, e la pressione lunga su un chip lo apre in modifica, sopra il pannello della task o della nota;
  - la sezione Categorie non è più nelle Impostazioni.
- **Icone:**
  - Giornata ha il cerchio con la spunta (`task_alt`);
  - Più avanti ha la stessa icona con una freccia (`LaterIcon.vue`);
  - il pallino rosso delle scadenze entro 7 giorni resta com'è, come ha confermato l'utente.
- **Icona dell'app:** «lista con le forme» su viola scuro, adattiva con la versione monocromatica. La schermata di avvio è vettoriale (`drawable/splash.xml`).
- **Dati:**
  - Dexie versione 2, con l'aggiornamento dei dati della v1 (`src/core/upgrade.ts`);
  - backup versione 2, che accetta ancora quelli della v1.

## Prove sul telefono da fare (con l'utente)

Installare sopra la v1 già installata:

```
"$LOCALAPPDATA/Android/Sdk/platform-tools/adb" install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Da controllare:
- **Aggiornamento:** note e categorie di prima ci sono ancora, con la stella.
- **Icona dell'app:** rotonda e con le icone a tema, e la schermata di avvio.
- **Categorie:** crearne una da «Nuova» con colore e forma; modificarla ed eliminarla con la pressione lunga. Verificare che la pressione lunga non apra il menù «copia» di Android.
- **Nota riservata:**
  - si apre con l'impronta e con il PIN;
  - annullando non si apre;
  - screenshot bloccato e anteprima delle app recenti coperta;
  - uscendo e tornando entro un minuto resta aperta, dopo più di un minuto è chiusa e le modifiche sono salvate.
- **Backup JSON** con note riservate: chiede l'impronta.
- **Modalità aereo:** funziona tutto.

## Decisioni prese durante l'esecuzione

Per ognuna: la decisione, il motivo e quanto costa se è sbagliata.

- **`isAvailable` usa `KeyguardManager.isDeviceSecure()`.** È più semplice e affidabile su tutte le versioni di Android, perché l'impronta richiede comunque un PIN. Costo: nessuno noto.
- **«Senza categoria» in Più avanti non ha segno.** Prima aveva un pallino grigio. Costo: un'intestazione meno allineata.
- **Il pannello della categoria trova la categoria da modificare** tra quelle delle task e delle note, senza un'azione nuova nel repository. Costo: due letture invece di una.
- **«Nuova categoria» scrive prima e si chiude dopo,** perché deve restituire l'id al chip. Costo: un attimo di ritardo alla chiusura.
- **Il fuoco del pannello della nota resta sul testo, come nella v1.** Un pensiero veloce non ha titolo. Costo: un tocco in più per scrivere il titolo.
- **`deviceLock` registra il plugin al primo uso,** perché i test che fingono `@capacitor/core` senza `registerPlugin` importano l'app. Costo: nessuno.
- **L'interruttore «Riservata» occupa la riga intera** (56px), così l'area da toccare è grande abbastanza. Costo: nessuno.
- **Il filtro della schermata Note usa chip con la spunta,** come gli altri chip di filtro. Il messaggio «Nessuna nota in questa categoria» non ha frase sotto.
- **Gradle:** dopo aver spostato le risorse dell'icona serve `gradlew clean assembleDebug` una volta, perché lo stato incrementale non trova il nuovo drawable.
- **Mockup:** le Impostazioni non c'erano neanche prima. Sono state aggiunte la schermata Note e i pannelli della nota e della categoria. Elimina non chiede conferma e l'impronta è simulata.
- **Velo tra i pannelli:** dalla prova nel Browser, il pannello della categoria si confondeva con quello sotto. Ora c'è un velo tra i due (`.cat-scrim`).
- **Aiuti dei test:** quelli nuovi stanno in `tests/ui/helpers.ts`. I file vecchi tengono le loro copie locali.

## Revisione finale

Un revisore con il contesto pulito ha letto tutto il branch: nessun problema critico.

**Corretti,** ognuno con un test che prima falliva:
1. **Regola del minuto:** con il pannello della categoria aperto sopra una nota riservata, la nota non si richiudeva. Ora si chiude tutto e la nota si salva.
2. **Messaggio senza blocco schermo:** «Imposta un blocco schermo…» era una snackbar che finiva sotto il pannello. Ora compare sotto l'interruttore.
3. **Velo che sfuma:** un tocco sul velo mentre sfumava chiudeva il pannello sotto, e si perdeva quello che c'era scritto. Ora il velo non prende tocchi mentre sfuma (`.scrim:not(.show)`) e chiude qualcosa solo se è mostrato.
4. **Doppio tocco su «Salva»** di una categoria nuova: creava due categorie.

**Rimandati** (minori, da valutare con l'utente):
- **Plugin `DeviceLock`:**
  - nessun try/catch nel codice che gira sul thread dell'interfaccia;
  - se la richiesta parte mentre l'app va in secondo piano, la risposta può non arrivare mai, e la nota resta chiusa finché non si riapre la schermata Note.
- **`FLAG_SECURE`:** ha piccoli buchi, all'apertura (prima che arrivi il testo) e alla chiusura (durante la discesa del pannello).
- **Protezioni e interruttore:** spegnere «Riservata» senza salvare toglie subito lo schermo protetto e la regola del minuto.
- **Menù contestuale:** dopo un `contextmenu` senza clic successivo, il primo attivo da tastiera o dallo screen reader su un chip viene ignorato.
- **Tastiera:** sui campi di una nota riservata si potrebbero spegnere correttore e suggerimenti (`spellcheck`, `autocorrect`), da provare sul telefono.

## Limiti noti

- La nota riservata è un lucchetto sull'interfaccia, non una cifratura: dentro il telefono i dati restano in chiaro. Nel browser del PC si apre senza richiesta.
- Il plugin `DeviceLock` non ha test automatici, perché mancano i test strumentati Android: si prova solo sul telefono.

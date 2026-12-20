# TODO — 1.1

Le cose da finire e le migliorie dopo la prima parte della 1.1 (categorie speciali e avvisi, su `main` a `95d22bd`).
I dettagli sono in `docs/superpowers/handoff-2026-12-19-avvisi.md`.

## Da provare sul telefono

### Avvisi (1.1 prima parte)

- [ ] Riavvio del telefono prima dell'avviso: l'avviso deve arrivare lo stesso.
- [ ] M1 (vedi sotto): canale «Importante» personalizzato dall'utente e poi «Non disturbare» autorizzato.

### Leggere (1.1 seconda parte)

Il branch è `claude/leggere-pdf-630305`, non ancora unito in `main`. L'APK di prova si compila così:

```bash
npm run build && npx cap sync android && cd android && ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

**Fatte il 2026-12-20** (Pixel 8a, Android 17, guidate da `adb` con le foto dello schermo e una console aperta sulla WebView):

- [x] Importare un PDF e aprirlo **subito**: nessun «File mancante».
- [x] **Una dispensa scannerizzata in bianco e nero** (CCITT G4): le pagine si vedono. Nel log il modulo WebAssembly servito dall'APK (`https://localhost/pdfjs/wasm/jbig2.wasm`): è la conferma del difetto critico corretto.
- [x] **Venti gesti di fila a schermo intero: 20 arrivati, 0 persi** — ma con scorrimenti iniettati da `adb`, che non possono dire se Android si riprende il gesto. Prima di questa prova il gesto ne perdeva circa due su tre: vedi il difetto corretto nel passaggio di consegne.
- [x] Il PDF si legge per indirizzo e non tutto in memoria (nel log: `_capacitor_file_/.../documents/<id>.pdf`).
- [x] Schermo intero: le barre spariscono, i comandi stanno sopra la pagina e si leggono sul bianco.
- [x] **In orizzontale la pagina riempie la larghezza** e dentro si scorre: una slide da 914×514 punti, leggibile, invece della paginetta con il nero ai lati.
- [x] La pagina ricordata: riaprendo un PDF si torna dov'eri.

**Da fare con le dita** (nessun `adb` può rispondere al posto tuo):

- [ ] **Girare pagina venti volte di fila con il dito**, partendo dentro la pagina: contare quante volte il gesto non arriva, o Android torna indietro ed esce dall'app. Deve essere **zero**.
- [ ] **Il pizzicare**: è una questione di sensazione. Due numeri soli da ritoccare in `src/core/pdfRender.ts`: `MIN_PINCH_PX` (ora 80) e `PINCH_DAMPING` (ora 0,6; più basso = più docile).
- [ ] **In orizzontale**, con la pagina più alta dello schermo: scorrere in su e in giù con un dito e girare pagina di lato, e vedere che non si confondono.
- [ ] **Le slide in orizzontale** escono dallo schermo in altezza di poco (514 punti contro 411): decidere se dà fastidio. Se sì, si restringe la regola alle sole pagine più alte che larghe, una riga in `pageBox`.
- [ ] Importare un PDF pesante davvero (in Download c'è `LLM_Lez_1.pdf`, 76 MB): **quanti secondi** ci mette, e se l'avanzamento sale fino in fondo.
- [ ] Un PDF protetto da password: deve dire «Questo PDF è protetto da password.» e non lasciare niente nell'elenco.
- [ ] Tenere premuta una riga dell'elenco: il pannello deve aprirsi **ogni volta**.
- [ ] Esportare un backup e reimportarlo sullo stesso telefono: **nessun PDF deve sparire**.

### Crescita dell'APK (misurata, debug)

| | Byte | Circa |
|---|---|---|
| `main` a `2cbff29`, prima di Leggere | 10.978.168 | 10,5 MiB |
| con Leggere | 12.092.084 | 11,5 MiB |
| **differenza** | **+1.113.916** | **+1,06 MiB** |

PDF.js nell'APK pesa 2,6 MB da scompattato, ma l'APK lo comprime: il worker 1,27 MB → 446 KB, la libreria 430 KB → 157 KB, i decodificatori WebAssembly delle scansioni 892 KB → 283 KB, il profilo colore 8 KB. Il sovrapprezzo vero è quindi di circa 1 MB, meno degli +1,7 MB previsti dalla spec.

**Non** inclusi, di proposito: i caratteri di scorta (820 KB, scelta lasciata al builder dalla spec §11: si valuta solo se un PDF di prova si vede male), le tabelle dei caratteri cinesi, giapponesi e coreani (1,5 MB) e `quickjs-eval.wasm`, che eseguirebbe il JavaScript dentro un PDF.

## Difetti minori (dalla revisione finale)

- [ ] **M1:** «Avvisi con Non disturbare» può dire «Consentiti» anche se il canale non scavalca «Non disturbare».
  - Quando succede: l'utente ha cambiato le opzioni del canale (per esempio il suono) prima di dare l'accesso.
  - Correzione: usare solo `canBypassDnd()` del canale, in `ImportantChannelPlugin.java`.
- [ ] **M2:** un import di backup cancella `dndPromptShown` del telefono, quindi il dialog di «Non disturbare» può ricomparire una volta.
  - Correzione: in `importData` (`src/db/repo.ts`), tenere le impostazioni locali.
- [ ] **M3:** toccare un avviso chiude i livelli, ma non porta alla tab di oggi se la Giornata era su ieri.
  - Dove: `src/ui/reminderSync.ts`.
- [ ] **M4:** con il dialog di «Non disturbare» aperto, il pannello della task resta raggiungibile con tastiera o TalkBack.
  - Correzione: in `TaskSheet.vue`, `covered` tiene conto di `layers.isOpen('dialog')`.
- [ ] **M5:** il commento iniziale di `src/platform/appLifecycle.ts` e la sua riga in `src/platform/README.md` non citano `reminderSync.ts` e `SettingsScreen.vue`.
- [ ] **M6:** se il primo giro del ricalcolo dà errore, un ricalcolo arrivato nel frattempo si perde fino al cambio successivo.
  - Correzione: spostare il `try/catch` dentro il ciclo in `src/ui/reminderSync.ts`.

## Migliorie consigliate

- [ ] **Chip «Oggi» tra le scadenze** del pannello della task: oggi per una scadenza oggi serve «Scegli data».
- [ ] **Testo più chiaro per «Orario degli avvisi»**, che si confonde con l'ora della scadenza.
  - Per esempio: «Avviso il giorno prima, alle 09:00».
  - In alternativa, sotto la riga: «Il giorno prima della scadenza».
- [ ] **Avviso nel pannello per una task importante senza scadenza:** oggi c'è il suggerimento «Aggiungi una scadenza…», ma è facile non vederlo. Valutare di renderlo più evidente.

## Le altre parti della 1.1 (ognuna con spec e piano propri)

- [x] Leggere (i PDF) — spec, piano e sviluppo fatti il 2026-12-19, sul branch `claude/leggere-pdf-630305` (non ancora unito in `main`). Spec: `docs/superpowers/specs/2026-12-19-leggere-pdf-design.md`; piano: `docs/superpowers/plans/2026-12-19-leggere-pdf.md`; passaggio di consegne: `docs/superpowers/handoff-2026-12-19-leggere-pdf.md`. Restano le prove sul telefono, qui sopra.
- [ ] Immagini
- [ ] Audio
- [ ] Video
- [ ] Backup dei file pesanti

## Pulizia (non riguarda l'app)

- [ ] Cancellare i branch e i worktree locali già uniti in `main`: `claude/v1-1-avvisi-db18bd` e `claude/modest-payne-96b5b1`.
- [ ] Il vecchio branch `feat/sessiontracker-v1`, se non serve più.

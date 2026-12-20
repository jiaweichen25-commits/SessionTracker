# TODO — 1.1

Le cose da finire e le migliorie dopo la prima parte della 1.1 (categorie speciali e avvisi, su `main` a `95d22bd`).
I dettagli sono in `docs/superpowers/handoff-2026-12-19-avvisi.md`.

## Da provare sul telefono

### Avvisi (1.1 prima parte)

- [ ] Riavvio del telefono prima dell'avviso: l'avviso deve arrivare lo stesso.
- [ ] M1 (vedi sotto): canale «Importante» personalizzato dall'utente e poi «Non disturbare» autorizzato.

### Leggere (1.1 seconda parte) — da riportare con un numero, non con «funziona»

Il branch è `claude/leggere-pdf-630305`, non ancora unito in `main`. L'APK di prova si compila così:

```bash
npm run build && npx cap sync android && cd android && ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

- [ ] Importare un PDF vero, anche grande (una dispensa scannerizzata): **quanti secondi** ci mette, e se l'avanzamento sale fino in fondo. Poi aprirlo **subito**: la riga non deve dire «File mancante».
- [ ] **Una dispensa scannerizzata in bianco e nero** (CCITT o JBIG2, cioè la fotocopia tipica): le pagine si devono vedere, non bianche né nere. È il caso che i moduli WebAssembly di PDF.js servono a decodificare.
- [ ] **Un PDF con una pagina orizzontale in mezzo** (una tavola, una slide): quella pagina non deve uscire schiacciata, né nell'elenco né a schermo intero.
- [ ] Girare pagina a schermo intero **venti volte di fila**, partendo dentro la pagina: **quante volte il gesto non arriva** (deve essere **zero**) e quante volte Android torna indietro o esce dall'app (deve essere zero).
- [ ] Uscire dallo schermo intero con il pulsantino in basso a destra, anche dopo averlo lasciato sparire (il primo tocco deve solo riaccendere i comandi).
- [ ] Ruotare il telefono mentre si legge: stessa pagina, vista intera, e si gira ancora.
- [ ] Ingrandire con due dita (o con un doppio tocco), spostare la pagina con un dito e verificare che **non** giri pagina; poi uscire con «Riduci».
- [ ] Tenere premuta una riga dell'elenco: il pannello deve aprirsi **ogni volta** (è il punto che falliva nel mockup).
- [ ] Un PDF protetto da password: deve dire «Questo PDF è protetto da password.» e non lasciare niente nell'elenco.
- [ ] Esportare un backup e reimportarlo sullo stesso telefono: **nessun PDF deve sparire** né diventare «File mancante».

### Crescita dell'APK (misurata, debug)

| | Byte | Circa |
|---|---|---|
| `main` a `2cbff29`, prima di Leggere | 10.978.168 | 10,5 MiB |
| con Leggere | 12.092.081 | 11,5 MiB |
| **differenza** | **+1.113.913** | **+1,06 MiB** |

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

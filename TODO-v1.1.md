# TODO — 1.1

Le cose da finire e le migliorie dopo la prima parte della 1.1 (categorie speciali e avvisi, su `main` a `95d22bd`).
I dettagli sono in `docs/superpowers/handoff-2026-12-19-avvisi.md`.

## Da provare sul telefono

- [ ] Riavvio del telefono prima dell'avviso: l'avviso deve arrivare lo stesso.
- [ ] M1 (vedi sotto): canale «Importante» personalizzato dall'utente e poi «Non disturbare» autorizzato.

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

- [ ] Leggere (i PDF) — **spec approvata** il 2026-12-19 (`docs/superpowers/specs/2026-12-19-leggere-pdf-design.md`), con il mockup `mockup/leggere.html`. Manca il piano, poi lo sviluppo.
- [ ] Immagini
- [ ] Audio
- [ ] Video
- [ ] Backup dei file pesanti

## Pulizia (non riguarda l'app)

- [ ] Cancellare i branch e i worktree locali già uniti in `main`: `claude/v1-1-avvisi-db18bd` e `claude/modest-payne-96b5b1`.
- [ ] Il vecchio branch `feat/sessiontracker-v1`, se non serve più.

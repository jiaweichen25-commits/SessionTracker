# Riservata in Leggere, Immagini e Audio — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Portare l'interruttore «Riservata» delle Note nei PDF, nelle immagini e negli audio, con lo stesso scudo, filtro, sblocco e protezioni, così che Video lo erediti.

**Architecture:** Un campo `reserved` nella parte comune delle schede. Le regole (una richiesta di sblocco alla volta, schermo protetto, minuto) vivono in `src/ui/reserved.ts` e l'interruttore in `ReservedSwitch.vue`; le Note ci passano per prime, poi `MediaList`, `DocumentSheet` e i visori. Per gli audio decide `ui/player.ts`, e `AudioService.java` nasconde fuori dall'app i dati scritti nel file.

**Tech Stack:** Vue 3 + TypeScript strict · Dexie · Capacitor 9 · Media3 1.11.2 · Vitest + @vue/test-utils + happy-dom + fake-indexeddb. Niente di nuovo.

**Spec:** `docs/superpowers/specs/2026-12-25-riservata-media-design.md` — chi esegue legge tutti e due.

## Global Constraints

- **Tutto offline, nessuna libreria nuova.** `src/db/` non chiama `src/platform/`.
- **Database alla versione 6**, backup `SCHEMA_VERSION` **8**; i backup da 1 a 7 si leggono ancora.
- **I test delle Note restano verdi senza cambiare quello che si aspettano.** Altrove cambiano solo: i numeri di versione, la posizione dei chip (ce n'è uno in più), il campo `reserved` negli oggetti attesi, il titolo della richiesta del backup.
- **Minuto:** 60.000 ms, si chiude solo se si è stati fuori **più** di così.
- **Testi esatti:** `Apri «nome»` · `Modifica «nome»` · `Crea il backup con i contenuti riservati` · `Imposta un blocco schermo per usare i file riservati` (nel pannello) · `Imposta un blocco schermo per importare file riservati` (snackbar) · `Audio riservato`.
- **Ogni file si apre con un commento in italiano**; il `README.md` della cartella si aggiorna **nello stesso commit**. LF ovunque, `DESIGN.md` CRLF.
- **Modifiche piccole** in `src/core/model.ts`, `ImagesScreen.vue`, `README.md`, `DESIGN.md`, `src/ui/README.md`: in `main` hanno altre modifiche in corso. Si lavora solo nel worktree.
- `npx vue-tsc --noEmit` e `npx vitest run` passano alla fine di ogni task; per ogni task si guarda prima il test fallire.
- **Commit:** uno per task, mai `Co-Authored-By` né altre firme di Claude. Mai push né merge. **Prima di installare qualcosa sul telefono si chiede.**

## Review Focus

1. **Si accende «Riservata» sull'audio che sta suonando:** non si interrompe, la notifica diventa «Audio riservato», la playlist cambia gruppo. → Task 6
2. **Si elimina una categoria con il filtro «Riservata» attivo:** il filtro resta «Riservata», non torna a «Tutti». → Task 3
3. **L'impronta arriva quando intanto si è aperto altro** (il pannello di un import): non si apre niente sopra. → Task 3
4. **PDF riservato sotto il lettore audio, ritorno dopo più di un minuto:** si chiudono le due schermate e l'audio continua. → Task 5
5. **Import di un backup vecchio con il file riservato nel Cestino:** resta riservato anche lì. → Task 1

## File

| File | Compito |
|---|---|
| `src/core/model.ts`, `upgrade.ts`, `export/backup.ts`, `src/db/schema.ts`, `repo.ts` | Il campo, la versione 6, il backup 8, l'anteprima che non esce |
| `src/ui/reserved.ts` (nuovo) | Sblocco, schermo protetto, minuto, valore del filtro |
| `src/ui/components/ReservedSwitch.vue` (nuovo) | La riga con l'interruttore e il motivo se manca il blocco schermo |
| `src/ui/layers.ts` | `closeFrom`: un livello con tutto quello che ha sopra |
| `MediaList.vue`, `MediaThumb.vue` | Chip, scudo, sblocco, gruppi |
| `DocumentSheet.vue`, `sheets.ts`, `mediaImport.ts` e le tre schermate | Interruttore e import riservato |
| `viewer.ts`, `ImageViewerScreen.vue`, `PdfReaderScreen.vue` | Protezione del file aperto |
| `src/core/audio.ts`, `platform/audioPlayer.ts`, `ui/player.ts`, `PlayerScreen.vue`, `AudioService.java`, `AudioPlayerPlugin.java` | Gruppi, titolo, chiusura in pausa |

---

### Task 1: I dati — `reserved` nelle schede, database 6, backup 8

**Files:**
- Modify: `src/core/model.ts`, `src/core/upgrade.ts`, `src/core/export/backup.ts`, `src/db/schema.ts`, `src/db/repo.ts`, `src/ui/screens/ExportScreen.vue`, `src/ui/mediaImport.ts` (solo `reserved: false` nelle schede nuove, finché il Task 4 non lo decide)
- Test: `tests/db/helpers.ts` (`reserved: false` in `docRow`, `imageRow`, `audioRow`), `tests/db/migration.test.ts`, `backup.test.ts`, `documents.test.ts`, `tests/core/export.test.ts`, `tests/core/upgrade.test.ts`, `tests/ui/settings-export.test.ts`

**Interfaces — Produces:**
```ts
interface DocumentBase { …; /** Riservato: si apre solo dopo impronta o PIN. */ reserved: boolean }
interface NewDocumentBase { …; reserved: boolean }                                    // obbligatorio: chi importa lo deve decidere
updateDocument(id, patch: Partial<Pick<PdfDocument, 'name' | 'categoryId' | 'reserved' | 'lastPage'> & Pick<AudioDocument, 'lastPositionMs' | 'speed'>>)
hasReserved(data: BackupData): boolean                                                // al posto di hasReservedNotes: note e documenti
```

- [ ] **Step 1: Scrivere i test**

```ts
// migration.test.ts — un database alla versione 5 con docRow, imageRow e un audio nel Cestino, scritti senza il campo reserved
test('aggiornare dalla 5: i file già presenti non sono riservati, il resto non cambia')
//   db.verno → 6; ogni scheda → toEqual({ ...quella scritta, reserved: false }), deletedAt compreso
// documents.test.ts
test('l\'anteprima di un\'immagine riservata non esce con l\'elenco')
//   documents('image') → [{ thumb: null, reserved: true }]; getDocument(id).thumb → l'anteprima vera; una normale la tiene
test('«Riservata» si accende e si spegne')            // updateDocument(id, { reserved: true }) poi false
test('un file riservato nel Cestino torna riservato')  // deleteDocument, restore → reserved true
// backup.test.ts
test('un backup 7 si legge: i file non sono riservati') // scheda senza reserved → reserved: false, schemaVersion 8
test('il backup 8 porta «Riservata»')                   // exportData → toJson → parseBackup → importData su un altro database
test('importare un backup vecchio non toglie la protezione')
//   sul telefono d1 riservato, d2 riservato nel Cestino, d3 normale; il backup li ha tutti e tre reserved: false (d2 vivo)
//   dopo importData: d1 true, d2 true, d3 false
// export.test.ts
test('contenuti riservati nel backup: note o file, anche nel Cestino') // hasReserved: solo file normali false; un'immagine riservata true; un PDF riservato nel Cestino true
// settings-export.test.ts
test('backup JSON con un solo file riservato: chiede impronta o PIN')   // unlock chiamato con 'Crea il backup con i contenuti riservati'; con false nessun file e lastBackupAt fermo
```
Attese che cambiano: `toBe(7)` → 8, «troppo nuovo» 8 → 9, `db.verno` 5 → 6, `hasReservedNotes` → `hasReserved`, il titolo della richiesta.

- [ ] **Step 2:** `npx vitest run tests/db tests/core tests/ui/settings-export.test.ts` → FAIL i nuovi.
- [ ] **Step 3: Implementare.** `upgradeDocument` mette `reserved: false` se manca, e la versione 6 di Dexie lo usa su tutte le schede. `documents()` sostituisce `thumb` con `null` nelle immagini riservate. `importData` legge prima di svuotare i `fileName` riservati, e una scheda che nomina uno di quelli nasce riservata.
- [ ] **Step 4:** `npx vitest run` e `npx vue-tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** — `feat: «Riservata» nelle schede dei file, database 6 e backup 8`

---

### Task 2: I pezzi comuni, e le Note che li usano

**Files:**
- Create: `src/ui/reserved.ts`, `src/ui/components/ReservedSwitch.vue`
- Modify: `src/ui/layers.ts`, `src/App.vue` (`closeSheet`), `src/ui/player.ts` (`unload`), `src/ui/components/NoteSheet.vue`, `src/ui/screens/NotesScreen.vue`, `src/ui/README.md`, `src/ui/components/README.md`
- Test: `tests/ui/reserved.test.ts` (nuovo), `tests/ui/reserved-switch.test.ts` (nuovo)

**Interfaces — Produces:**
```ts
// ui/reserved.ts
export const RESERVED = 'reserved'                 // il valore del filtro
export const RELOCK_MS = 60_000
export function askUnlock(reason: string): Promise<boolean>              // con una richiesta già aperta risponde subito false
export function useSecureScreen(active: () => boolean): void             // acceso finché almeno un componente lo vuole
export function useRelock(active: () => boolean, onExpire: () => void): void  // al ritorno dopo più di RELOCK_MS, se active()
// ui/layers.ts, in useLayers()
closeFrom(n: LayerName): void                      // chiude n e tutto quello che ha sopra; se non è aperto non fa niente
// ReservedSwitch.vue
v-model: boolean · props { noLockText: string; verify?: boolean }  // verify: una cosa nuova che parte accesa; senza blocco schermo si spegne e dice perché
```

- [ ] **Step 1: Scrivere i test** (`deviceLock` e `appLifecycle` finti come in `note-sheet.test.ts`; componenti minimi montati con `defineComponent`)

```ts
test('una richiesta alla volta: la seconda risponde no senza chiedere')  // unlock chiamato 1 volta; dopo la risposta se ne può fare un'altra
test('se unlock lancia un errore, la prossima richiesta funziona')
test('schermo protetto con due schermate: si toglie quando si chiude l\'ultima')
//   A acceso, B acceso, B smontato → nessuna chiamata con false; A smontato → ultima chiamata false; in tutto un solo true
test('schermo protetto acceso già al montaggio, spento quando active diventa falso')
test('il minuto: 60.000 ms esatti no, 60.001 sì')
test('il minuto non scatta se active è falso al ritorno, né dopo lo smontaggio')
test('closeFrom chiude il livello e quelli sopra, non quelli sotto')     // ['read','reader','player'] → closeFrom('reader') → ['read']; con un livello non aperto resta tutto
// reserved-switch.test.ts
test('si accende solo con il blocco schermo; senza, dice perché')
test('verify: parte acceso e senza blocco schermo si spegne con il motivo')
test('spegnere non chiede niente')
```
- [ ] **Step 2:** `npx vitest run tests/ui/reserved.test.ts tests/ui/reserved-switch.test.ts` → FAIL, i moduli non esistono.
- [ ] **Step 3: Implementare,** poi sostituire in `NoteSheet` e `NotesScreen` il codice equivalente (interruttore, `noLock`, schermo protetto, minuto, `unlocking`, costante del filtro). `noLockText` delle note: «Imposta un blocco schermo per usare le note riservate».
- [ ] **Step 4:** `npx vitest run` e `npx vue-tsc --noEmit` → PASS; `note-sheet.test.ts` e `notes-screen.test.ts` senza modifiche.
- [ ] **Step 5: Commit** — `refactor: le regole di «Riservata» in pezzi comuni`

---

### Task 3: L'elenco — chip, scudo, sblocco e gruppi

**Files:**
- Modify: `src/ui/components/MediaList.vue`, `src/ui/components/MediaThumb.vue`, `src/ui/screens/ImagesScreen.vue` (solo `:reserved` dell'anteprima), `src/ui/components/README.md`
- Test: `tests/ui/reserved-media.test.ts` (nuovo); indici dei chip in `images-screen`, `images-import`, `audio-import`, `image-viewer`

**Interfaces:**
- Consumes: `RESERVED`, `askUnlock` (Task 2).
- Produces: l'evento `open` di `MediaList` porta in `present` solo le righe con lo stesso `reserved` di `doc`. `MediaThumb` prende `reserved?: boolean` e mostra `shield_lock` al posto dell'anteprima.

- [ ] **Step 1: Scrivere i test.** `test.each` su Leggere, Immagini e Audio per i primi quattro.

```ts
test.each(SEZIONI)('%s: il chip «Riservata» sta dopo «Tutti» e mostra solo i riservati')
test.each(SEZIONI)('%s: la riga mette lo scudo e «Riservata» prima della categoria')   // testo di .supporting: 'Riservata' prima del nome della categoria
test.each(SEZIONI)('%s: un tocco chiede Apri «nome»; annullando non si apre niente')    // unlock(false) → stack invariato; unlock(true) → reader / viewer / player
test.each(SEZIONI)('%s: tenere premuto chiede Modifica «nome», poi apre il pannello')
test('un file normale si apre senza chiedere niente')
test('doppio tocco: una sola richiesta')
test('l\'anteprima di un\'immagine riservata è lo scudo')          // nessun <img> in .thumb, .ms con 'shield_lock'
test('riservata con «File mancante»: il tocco lo dice senza chiedere')
test('se intanto si è aperto altro, dopo l\'impronta non si apre niente')   // stack ['images'] → apre 'sheet' a richiesta pendente → risposta true → niente 'viewer'
test('eliminando una categoria il filtro «Riservata» resta')
test('il filtro «Riservata» vuoto dice «Nessun PDF in questa categoria»')
test('da una normale si scorrono solo le normali; da una riservata solo le riservate')  // 3 normali e 2 riservate alternate: contatore «1 / 3» e «1 / 2» nel formato di .pgCount, un solo unlock
```
- [ ] **Step 2:** `npx vitest run tests/ui/reserved-media.test.ts` → FAIL.
- [ ] **Step 3: Implementare.** Dopo `askUnlock` si va avanti solo se il livello in cima è ancora `SCREEN[kind]`; `present` si calcola dopo lo sblocco. Il `watch` delle categorie ignora `RESERVED`. Aggiornare gli indici dei chip nei quattro test elencati (+1).
- [ ] **Step 4:** `npx vitest run` e `npx vue-tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** — `feat: «Riservata» negli elenchi di Leggere, Immagini e Audio`

---

### Task 4: Il pannello e l'import

**Files:**
- Modify: `src/ui/components/DocumentSheet.vue`, `src/ui/sheets.ts`, `src/ui/mediaImport.ts`, `src/ui/components/MediaList.vue` (il «+»), `ReadScreen.vue`, `ImagesScreen.vue`, `AudioScreen.vue`, `src/App.vue` (`onMediaDone`), `src/ui/components/README.md`
- Test: `tests/ui/reserved-sheet.test.ts` (nuovo), `tests/ui/reserved-import.test.ts` (nuovo); `reserved: false` nelle attese di `image-sheet.test.ts`

**Interfaces:**
- Consumes: `ReservedSwitch`, `useSecureScreen`, `useRelock` (Task 2); `reserved` in `NewDocument` e `updateDocument` (Task 1).
- Produces:
```ts
export interface ImportTarget { categoryId: string | null; reserved: boolean }          // mediaImport.ts
importPdf(repo, file: File, target: ImportTarget) · importImages / importAudio(repo, files: File[], target: ImportTarget)
MediaList emits add: [target: ImportTarget]
MediaDraft { …; reserved: boolean } · MediaChoice { …; reserved: boolean }
DocumentSheet emits close: [force?: boolean] · done: [choice: MediaChoice, force?: boolean]
```

- [ ] **Step 1: Scrivere i test**

```ts
// reserved-sheet.test.ts
test('accendere «Riservata» e salvare: la scheda è riservata, e lo schermo era protetto')
test('spegnerla dal pannello, dopo lo sblocco, non chiede altro')       // unlock 1 volta
test('senza blocco schermo resta spenta e dice «Imposta un blocco schermo per usare i file riservati»')
test('il pannello di un\'immagine riservata mostra l\'anteprima vera')
test('riservato: dopo più di un minuto fuori si salva e si chiude, anche con sopra il pannello della categoria')
test('riservato con il nome vuoto: dopo più di un minuto si chiude senza salvare')
test('non riservato: resta aperto')
test('«Nuova immagine» riservata: dopo più di un minuto il file entra')
// reserved-import.test.ts
test('dal filtro «Riservata» un PDF entra riservato e senza categoria')
test('dal filtro «Riservata» un\'immagine sola: l\'interruttore parte acceso, e si può spegnere')
test('dal filtro «Riservata» più immagini, e più audio, entrano tutti riservati')
test('dal filtro «Riservata» senza blocco schermo: il selettore non si apre e lo dice')
test('dagli altri filtri niente cambia: reserved false e la categoria del filtro')
test('se il pannello non si può aprire, l\'immagine entra riservata lo stesso')   // si esce dalla schermata mentre si prepara
```
- [ ] **Step 2:** `npx vitest run tests/ui/reserved-sheet.test.ts tests/ui/reserved-import.test.ts` → FAIL.
- [ ] **Step 3: Implementare.** Il «+» controlla `lockAvailable()` solo con il filtro «Riservata»; negli altri casi emette subito. Allo scadere del minuto: `save(true)` se `canSave`, altrimenti `close` con `force`; `verify` del `ReservedSwitch` solo per un file nuovo. Togliere il `reserved: false` provvisorio del Task 1.
- [ ] **Step 4:** `npx vitest run` e `npx vue-tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** — `feat: «Riservata» nel pannello e nell'import dei file`

---

### Task 5: Il PDF e l'immagine aperti

**Files:**
- Modify: `src/ui/viewer.ts`, `src/ui/screens/ImagesScreen.vue` (`open`), `src/ui/screens/ImageViewerScreen.vue`, `src/ui/screens/PdfReaderScreen.vue`
- Test: `tests/ui/reserved-open.test.ts` (nuovo)

**Interfaces:**
- Consumes: `useSecureScreen`, `useRelock`, `closeFrom` (Task 2).
- Produces: `useViewer().open(list: ViewerItem[], first: number, reserved: boolean)` e `reserved: Readonly<Ref<boolean>>`.

- [ ] **Step 1: Scrivere i test**

```ts
test.each(['PDF', 'immagine'])('%s riservato: schermo protetto finché è aperto')    // true prima che arrivi il contenuto (openPdf / imageSource), false dopo Indietro
test.each(['PDF', 'immagine'])('%s riservato: entro il minuto resta, oltre si torna all\'elenco')
test.each(['PDF', 'immagine'])('%s normale: niente schermo protetto e niente minuto')
test('PDF riservato a schermo intero: oltre il minuto si chiude e le barre tornano')
test('PDF riservato sotto il lettore audio: si chiudono tutti e due e l\'audio continua') // stack ['read']; nessun 'close' al lettore finto; barretta presente
```
- [ ] **Step 2:** `npx vitest run tests/ui/reserved-open.test.ts` → FAIL.
- [ ] **Step 3: Implementare.** Nel lettore PDF `reserved` si imposta appena arriva la scheda, prima di `openPdf`.
- [ ] **Step 4:** `npx vitest run` e `npx vue-tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** — `feat: PDF e immagini riservati protetti mentre sono aperti`

---

### Task 6: L'audio riservato

**Files:**
- Modify: `src/core/audio.ts` (`playlistOf`), `src/platform/audioPlayer.ts` (`Track`), `src/ui/player.ts`, `src/ui/screens/PlayerScreen.vue`
- Test: `tests/core/audio.test.ts`, `tests/ui/reserved-audio.test.ts` (nuovo); `reserved: false` nella playlist attesa di `player.test.ts` e dove `Track` è costruito a mano

**Interfaces:**
- Consumes: `RELOCK_MS`, `useSecureScreen` (Task 2).
- Produces: `Track { …; /** Fuori dall'app non si mostra niente del file. */ reserved: boolean }`; per un riservato `title` è `'Audio riservato'`.

- [ ] **Step 1: Scrivere i test**

```ts
// audio.test.ts
test('la playlist non mescola normali e riservati')   // a, R, b, R2 nella stessa categoria: da a → [a, b]; da R → [R, R2]; riservato senza categoria → solo lui
// reserved-audio.test.ts (lettore finto, appLifecycle finto come in player.test.ts)
test('fuori dall\'app il titolo è «Audio riservato», dentro il nome vero')   // play: title e reserved; .mini-title e h1 del lettore col nome
test('accendere «Riservata» mentre suona: playlist e titolo cambiano, l\'audio no') // setQueue con il nuovo gruppo; nessun pause, close o play
test('se suona, dopo più di un minuto resta')
test('in pausa, o finito: dopo più di un minuto si chiude, con il punto nella scheda')
test('in pausa: entro il minuto resta')
test('un audio normale in pausa resta sempre')
test('conta lo stato del lettore, non quello ricordato')
//   l'app crede in pausa ma state() risponde playing: true → resta; crede che suoni ma risponde in pausa → si chiude
test('app riaperta: un riservato in pausa si chiude, uno che suona resta')   // fakePlayer.emit prima di montare
test('il lettore di un audio riservato protegge lo schermo, la barretta no')
```
- [ ] **Step 2:** `npx vitest run tests/core/audio.test.ts tests/ui/reserved-audio.test.ts` → FAIL.
- [ ] **Step 3: Implementare in `usePlayerSync`:** l'ora di uscita si segna in `onAppHidden`; al ritorno, e all'avvio come se il minuto fosse passato, si aspetta `audioPlayer.state()`, poi se `!playing` e la scheda (`repo.getDocument`, l'elenco può non esserci ancora) è riservata ed è ancora quella caricata, `close()`. `fingerprint` comprende `reserved`.
- [ ] **Step 4:** `npx vitest run` e `npx vue-tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** — `feat: audio riservati, con il titolo nascosto fuori dall'app`

---

### Task 7: Il servizio Android non mostra i dati del file

**Files:**
- Modify: `android/app/src/main/java/com/sessiontracker/app/AudioPlayerPlugin.java` (`queue`), `AudioService.java` (`Track`, `SessionPlayer.getState`)

**Interfaces — Consumes:** `reserved` in ogni `Track` (Task 6).

Media3 unisce al titolo l'autore, l'album e la copertina scritti nel file (`ExoPlayerImpl.buildUpdatedMediaMetadata`) e li passa a notifica, schermata di blocco e auto.

- [ ] **Step 1: Implementare.** `t.reserved = o.optBoolean("reserved")`. In `getState()`, se `track != null && track.reserved`:
```java
builder.setPlaylist(state.timeline, Tracks.EMPTY, new MediaMetadata.Builder().setTitle(track.title).build())
```
`Tracks.EMPTY` perché anche le tracce portano i dati del file.
- [ ] **Step 2:** `npm run build`, `npx cap sync android`, `./gradlew assembleDebug` in `android/` → BUILD SUCCESSFUL. Non c'è un test automatico: la prova con un MP3 che ha autore e copertina va tra quelle sul telefono.
- [ ] **Step 3: Commit** — `feat: un audio riservato non mostra autore e copertina nella notifica`

---

### Task 8: Documenti, revisione, consegne

**Files:**
- Modify: `README.md`, `DESIGN.md`, `TODO-v1.1.md`, `src/platform/README.md` e l'apertura di `deviceLock.ts` e `appLifecycle.ts` (chi li usa), `docs/superpowers/README.md`, `specs/README.md`, `plans/README.md`, `tests/ui/README.md`
- Create: `docs/superpowers/handoff-2026-12-25-riservata.md`

- [ ] **Step 1:** `README.md`: Riservata vale per note e file; **i limiti** (file e database non cifrati; l'app importa una copia e l'originale resta nella galleria o in Download). `DESIGN.md`: categorie speciali, filtro, riga, pannello, anteprima.
- [ ] **Step 2:** Prova nel browser con `preview_start`: tre elenchi, filtro, pannello, import riservato, tema chiaro e scuro.
- [ ] **Step 3:** Revisione di tutto il branch da un revisore a contesto pulito; i difetti confermati si correggono con un test prima.
- [ ] **Step 4:** `npx vitest run`, `npx vue-tsc --noEmit`, APK.
- [ ] **Step 5:** Consegne e `TODO-v1.1.md` con le prove sul telefono della spec §10, e la nota nella cartella condivisa delle sessioni.
- [ ] **Step 6: Commit** — `docs: Riservata nei file, consegne e prove sul telefono`

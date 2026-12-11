# Note con titolo, categorie con forma e colore, icone — Piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Regole del progetto: le skill si avviano solo con l'ok dell'utente; mai righe `Co-Authored-By` o altre firme di Claude nei commit; nessun push o merge senza chiedere.

**Obiettivo:** note con titolo, categoria e «riservate» (impronta o PIN); categorie di task e note con forma e colore scelti dall'utente e gestite dai chip; icone nuove dentro l'app e per l'app.

**Architettura:** stessi quattro livelli della v1.
- `src/core`: tipi, valori di aggiornamento dei dati vecchi, righe dell'export.
- `src/db`: schema Dexie 2 con l'aggiornamento e azioni del repository divise per tipo.
- `src/platform`: il nuovo modulo `deviceLock.ts`, che parla con il plugin Java `DeviceLock`, e `appLifecycle.ts` per pausa e ripresa.
- `src/ui`: il segno della categoria, il pannello della categoria sopra un altro pannello, i chip con pressione lunga, il pannello e la schermata Note.

**Stack:** quello della v1 (Vue 3, Vite, TypeScript strict, Dexie 4, Vitest + happy-dom + fake-indexeddb, Capacitor 9), più `androidx.biometric:biometric:1.1.0` nell'app Android.

**Spec:** `docs/superpowers/specs/2026-12-11-note-categorie-icone-design.md`, che estende `docs/superpowers/specs/2026-12-09-sessiontracker-design.md`. Chi esegue legge anche `docs/superpowers/handoff-2026-12-11.md` (ambiente Android) e `handoff-2026-12-11-fine-v1.md`.

## Vincoli globali

- Interfaccia in italiano, con i testi esatti di questo piano e della spec.
- Nessuna chiamata di rete mentre l'app gira.
- Ogni file nuovo ha un commento iniziale in italiano. Ogni cartella toccata ha il README aggiornato, con una riga per ogni file nuovo.
- Fine riga LF; gli script Python che scrivono file usano `newline='\n'`.
- Commit uno per task, messaggio in italiano come nella v1 (`feat: …`, `fix: …`, `docs: …`), senza `Co-Authored-By`.
- Forme: `'star' | 'circle' | 'square' | 'triangle' | 'hexagon'`, con i glifi Material Symbols `star`, `circle`, `square`, `change_history`, `hexagon`, pieni, 16px. I nomi letti a voce sono Stella, Cerchio, Quadrato, Triangolo, Esagono.
- Colori di categoria: gli 8 di oggi, `--cat-1` … `--cat-8`. Nomi letti a voce: Verde, Blu, Arancione, Verde acqua, Rosa, Ocra, Indaco, Marrone (come `CategorySheet.vue`).
- Valori di aggiornamento dei dati vecchi: categorie `kind: 'task'`, `shape: 'star'`; note `title: ''`, `categoryId: null`, `reserved: false`.
- Pressione lunga: `LONG_PRESS_MS` (450 ms) di `src/ui/useDaySwipe.ts`.
- Titolo della nota: al massimo 80 caratteri. Segnaposto del testo riservato: `••••••••` (8 punti, sempre uguale).
- Nota riservata aperta: si richiude dopo più di `60_000` ms fuori dall'app.
- `SCHEMA_VERSION` del backup: 2.
- Android: minSdk 26, compileSdk e targetSdk 37. Gradle con `JAVA_HOME="/c/Program Files/Android/Android Studio/jbr"` e `ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"`.
- Verifiche di ogni task: `npm test` e `npx vue-tsc --noEmit` verdi prima del commit.

## Review Focus

1. **Una categoria eliminata mentre è scelta in un pannello aperto:** il chip sparisce, la scelta torna a nessuna e «Salva» non scrive un `categoryId` di una categoria eliminata. Test nel Task 7.
2. **Pressione lunga con il dito che si muove** (scorrere la fila dei chip): non apre niente e non cambia la scelta. Dopo una pressione lunga riuscita, il rilascio non sceglie e non toglie il chip. Test nel Task 7.
3. **Doppio tocco su una nota riservata** mentre la richiesta di impronta è aperta: una sola richiesta e un solo pannello. Test nel Task 9.
4. **Backup della v1 con note e categorie nel Cestino:** dopo l'import tutte hanno i valori di aggiornamento e il ripristino dal Cestino funziona. Test nel Task 4.
5. **Nota riservata senza titolo** (arriva da un backup modificato a mano, o da dati incoerenti): nell'elenco e nel Cestino compare «Nota riservata», mai il testo. Test nel Task 3 (repository) e nel Task 9 (elenco).

---

### Task 1: Modello, schema 2 e aggiornamento dei dati

**Files:**
- Modify: `src/core/model.ts`
- Create: `src/core/upgrade.ts`
- Modify: `src/db/schema.ts`
- Modify: `src/db/repo.ts` (solo i punti che creano categorie e note: `DEFAULT_CATEGORIES`/`ensureDefaults`, `addCategory`, `addNote`)
- Modify: `tests/core/export.test.ts`, `tests/core/later.test.ts`, `tests/ui/notes-archive.test.ts` (oggetti `Category`/`Note` scritti a mano: aggiungere i campi nuovi)
- Test: `tests/db/migration.test.ts` (nuovo)
- Modify: `tests/db/helpers.ts` (nuovo aiuto `putNoteRow`)
- Modify: `src/core/README.md`, `tests/db/README.md`

**Interfaces:**
- Produces, in `src/core/model.ts`:
  - `export type CategoryKind = 'task' | 'note'`
  - `export type Shape = 'star' | 'circle' | 'square' | 'triangle' | 'hexagon'`
  - `Category` con in più `kind: CategoryKind` e `shape: Shape`
  - `Note` con in più `title: string` (`''` = senza titolo), `categoryId: string | null`, `reserved: boolean`
  - `export type NoteSummary = Omit<Note, 'text'> & { preview: string }`: la nota per l'elenco; `preview` è `''` per una riservata
- Produces, in `src/core/upgrade.ts`:
  - `export function upgradeCategory(c: Record<string, unknown>): Category`: aggiunge `kind: 'task'` e `shape: 'star'` se mancano, il resto resta com'è
  - `export function upgradeNote(n: Record<string, unknown>): Note`: aggiunge `title: ''`, `categoryId: null`, `reserved: false` se mancano
- Produces, in `tests/db/helpers.ts`:
  - `putNoteRow(db: SessionDb, over: Partial<Note> = {}): Promise<Note>`: scrive una nota direttamente; di base `title: ''`, `text: 'Nota'`, `categoryId: null`, `reserved: false`, `createdAt`/`updatedAt` 0, `deletedAt: null`. La usano i test dei Task 2, 9 e 10.

- [ ] **Step 1: Scrivi il test che fallisce**

`tests/db/migration.test.ts`: crea un database con lo schema della v1 usando Dexie direttamente, poi lo apre con `SessionDb`.

```ts
test('aggiornare dalla v1: categorie e note prendono i valori nuovi, il resto non cambia', async () => {
  const name = 't-' + crypto.randomUUID()
  const old = new Dexie(name)
  old.version(1).stores({ categories: 'id, order', tasks: 'id, location, categoryId', entries: 'id, date, taskId', notes: 'id, createdAt', settings: 'key' })
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  await old.table('categories').add({ id: 'c1', name: 'Studio', colorIndex: 1, order: 0, ...stamp })
  await old.table('notes').bulkAdd([
    { id: 'n1', text: 'Idea per la tesina', ...stamp },
    { id: 'n2', text: 'Nel Cestino', createdAt: 2, updatedAt: 3, deletedAt: 3 },
  ])
  await old.table('tasks').add({ id: 't1', title: 'Slide', categoryId: 'c1', due: null, location: 'day', ...stamp })
  old.close()

  const db = new SessionDb(name)
  expect(await db.categories.get('c1')).toEqual({ id: 'c1', name: 'Studio', colorIndex: 1, order: 0, kind: 'task', shape: 'star', ...stamp })
  expect(await db.notes.get('n1')).toEqual({ id: 'n1', text: 'Idea per la tesina', title: '', categoryId: null, reserved: false, ...stamp })
  expect((await db.notes.get('n2'))?.deletedAt).toBe(3)
  expect(await db.tasks.get('t1')).toMatchObject({ categoryId: 'c1' })
  expect(await db.categories.where('kind').equals('task').count()).toBe(1)
})

test('un database nuovo crea le predefinite come categorie delle task, con la stella', async () => {
  const { db } = await freshRepo()
  expect((await db.categories.orderBy('order').toArray()).map(c => [c.name, c.kind, c.shape])).toEqual([
    ['Studio', 'task', 'star'], ['Progetti', 'task', 'star'], ['Distrazioni', 'task', 'star'],
  ])
})
```

- [ ] **Step 2: Esegui il test e verifica che fallisca**

Run: `npx vitest run tests/db/migration.test.ts`
Expected: FAIL; la categoria letta non ha `kind` né `shape`.

- [ ] **Step 3: Implementa il modello, `upgrade.ts`, la versione 2 dello schema e i campi nuovi nel repository**

- `schema.ts`: `this.version(2).stores({ categories: 'id, order, kind', notes: 'id, createdAt, categoryId' }).upgrade(tx => …)`, con `toCollection().modify()` che usa `upgradeCategory` e `upgradeNote`. La versione 1 resta dichiarata.
- `repo.ts`: le categorie predefinite e quelle di `addCategory` hanno `kind: 'task'` e `shape: 'star'`; `addNote(text)` scrive `title: ''`, `categoryId: null`, `reserved: false`. Le firme non cambiano in questo task.

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde, compresi i test della v1.

- [ ] **Step 5: Commit**

```bash
git add src/core src/db tests
git commit -m "feat: schema 2 con forma e tipo delle categorie e titolo delle note"
```

---

### Task 2: Repository, categorie per tipo

**Files:**
- Modify: `src/db/repo.ts`
- Modify: `src/ui/components/CategoryChips.vue`, `src/ui/components/CategorySheet.vue`, `src/ui/screens/LaterScreen.vue`, `src/ui/screens/SettingsScreen.vue` (solo le chiamate al repository)
- Test: `tests/db/actions.test.ts`, `tests/db/repo-basics.test.ts`, `tests/ui/sheet.test.ts`

**Interfaces:**
- Consumes: `CategoryKind`, `Shape` (Task 1)
- Produces, in `repo`:
  - `export interface NewCategory { name: string; kind: CategoryKind; colorIndex: ColorIndex; shape: Shape }`
  - `categories(kind: CategoryKind): Promise<Category[]>`: non eliminate, di quel tipo, in ordine
  - `addCategory(input: NewCategory): Promise<Category>`: `order` = il più alto tra quelle dello stesso tipo + 1. Il colore lo decide chi chiama, quindi sparisce la scelta automatica del primo colore libero e `COLOR_INDEXES`.
  - `updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'colorIndex' | 'shape'>>): Promise<void>`: sostituisce `renameCategory` e `setCategoryColor`, che spariscono
  - `deleteCategory(id: string): Promise<void>`: per una categoria `'task'` toglie la categoria alle task (come oggi), per una `'note'` alle note (indice `notes.categoryId`)

- [ ] **Step 1: Scrivi i test che falliscono**

In `tests/db/actions.test.ts` sostituisci i test «nuova categoria: primo colore libero, poi a ciclo» e «rinomina e cambia colore» con:

```ts
test('categorie delle task e delle note: elenchi separati, ognuna in fondo al suo', async () => {
  const { repo } = await freshRepo()
  const pensieri = await repo.addCategory({ name: 'Pensieri', kind: 'note', colorIndex: 5, shape: 'star' })
  const sport = await repo.addCategory({ name: 'Sport', kind: 'task', colorIndex: 7, shape: 'triangle' })
  expect((await repo.categories('task')).map(c => c.name)).toEqual(['Studio', 'Progetti', 'Distrazioni', 'Sport'])
  expect((await repo.categories('note')).map(c => c.name)).toEqual(['Pensieri'])
  expect(pensieri.order).toBe(0)
  expect(sport).toMatchObject({ order: 3, colorIndex: 7, shape: 'triangle', kind: 'task' })
})

test('modifica di nome, colore e forma', async () => {
  const { repo } = await freshRepo()
  const [studio] = await repo.categories('task')
  await repo.updateCategory(studio.id, { name: 'Scuola', colorIndex: 5, shape: 'hexagon' })
  expect((await repo.categories('task'))[0]).toMatchObject({ name: 'Scuola', colorIndex: 5, shape: 'hexagon' })
})

test('eliminare una categoria delle note lascia le note, senza categoria', async () => {
  const { db, repo } = await freshRepo()
  const pwd = await repo.addCategory({ name: 'Password', kind: 'note', colorIndex: 7, shape: 'square' })
  const note = await putNoteRow(db, { text: 'Wi-Fi', categoryId: pwd.id })
  await repo.deleteCategory(pwd.id)
  expect((await db.notes.get(note.id))?.categoryId).toBeNull()
  expect(await repo.categories('note')).toEqual([])
})
```

In «eliminare una categoria in uso (Review Focus 5)» e in `repo-basics.test.ts` usa `repo.categories('task')`.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/db/actions.test.ts`
Expected: FAIL; `addCategory` riceve una stringa e `updateCategory` non esiste.

- [ ] **Step 3: Implementa le azioni e aggiorna chi le chiama**

- `CategoryChips`, `LaterScreen`, `SettingsScreen` e `CategorySheet` leggono `repo.categories('task')`.
- `CategorySheet.save` chiama `updateCategory` con solo i campi cambiati.
- **Provvisorio fino al Task 7:** il campo «Nuova» di `CategoryChips` chiama `repo.addCategory({ name: n, kind: 'task', colorIndex: 1, shape: 'star' })`, con un commento che lo dice. Nel test «Nuova → Sport → Aggiungi…» di `tests/ui/sheet.test.ts` togli l'attesa del colore 4 e controlla invece `kind: 'task'`.

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: categorie delle task e delle note nel repository"
```

---

### Task 3: Repository, note con titolo, categoria e riservata; etichette del Cestino

**Files:**
- Modify: `src/db/repo.ts`
- Modify: `src/ui/screens/NotesScreen.vue` (usa `preview` al posto di `text`), `src/ui/components/NoteSheet.vue` (usa `getNote` e i nuovi argomenti)
- Test: `tests/db/trash.test.ts`, `tests/db/notes.test.ts` (nuovo)

**Interfaces:**
- Consumes: `Note`, `NoteSummary` (Task 1)
- Produces, in `repo`:
  - `export interface NewNote { title: string; text: string; categoryId: string | null; reserved: boolean }`
  - `notes(): Promise<NoteSummary[]>`: non eliminate, dalla più recente; `preview` è il testo intero, oppure `''` se la nota è riservata. Il testo di una riservata non esce mai da qui.
  - `getNote(id: string): Promise<Note | undefined>`: la nota intera, se non è eliminata. L'interfaccia la usa solo dopo impronta o PIN, quando la nota è riservata.
  - `addNote(input: NewNote): Promise<Note>` e `updateNote(id: string, input: NewNote): Promise<void>`: titolo e testo arrivano già senza spazi in testa e in coda
  - L'etichetta del Cestino per una nota (`trash()`, `kind: 'note'`):
    - se è riservata: il titolo, oppure `'Nota riservata'` se il titolo è vuoto;
    - altrimenti: il titolo se c'è, se no i primi 40 caratteri del testo (`noteLabel`, come oggi).

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/db/notes.test.ts`:

```ts
const note = (over: Partial<NewNote> = {}): NewNote => ({ title: '', text: 'Testo', categoryId: null, reserved: false, ...over })

test("l'elenco non contiene mai il testo di una nota riservata", async () => {
  const { repo } = await freshRepo()
  const wifi = await repo.addNote(note({ title: 'Wi-Fi casa', text: 'password123', reserved: true }))
  await repo.addNote(note({ text: 'Comprare il latte' }))
  const list = await repo.notes()
  expect(list.map(n => [n.title, n.preview])).toEqual([['', 'Comprare il latte'], ['Wi-Fi casa', '']])
  expect(JSON.stringify(list)).not.toContain('password123')
  expect((await repo.getNote(wifi.id))?.text).toBe('password123')
})

test('titolo, categoria e riservata si salvano e si modificano', async () => {
  const { repo } = await freshRepo()
  const pensieri = await repo.addCategory({ name: 'Pensieri', kind: 'note', colorIndex: 5, shape: 'star' })
  const n = await repo.addNote(note({ title: 'Idea', categoryId: pensieri.id }))
  await repo.updateNote(n.id, note({ title: 'Idea per la tesina', text: 'Partire dalle fonti', categoryId: null, reserved: true }))
  expect(await repo.getNote(n.id)).toMatchObject({ title: 'Idea per la tesina', text: 'Partire dalle fonti', categoryId: null, reserved: true })
})

test('una nota eliminata non si legge con getNote', async () => {
  const { repo } = await freshRepo()
  const n = await repo.addNote(note())
  await repo.deleteNote(n.id)
  expect(await repo.getNote(n.id)).toBeUndefined()
})
```

In `tests/db/trash.test.ts` aggiungi:

```ts
test('Cestino: etichetta delle note con titolo, senza titolo e riservate (Review Focus 5)', async () => {
  const { repo } = await freshRepo()
  const ids = [
    await repo.addNote({ title: 'Idea', text: 'Un testo qualsiasi', categoryId: null, reserved: false }),
    await repo.addNote({ title: '', text: 'x'.repeat(50), categoryId: null, reserved: false }),
    await repo.addNote({ title: 'Wi-Fi casa', text: 'password123', categoryId: null, reserved: true }),
    await repo.addNote({ title: '', text: 'pin 4321', categoryId: null, reserved: true }),
  ]
  for (const n of ids) await repo.deleteNote(n.id)
  const labels = (await repo.trash()).map(i => i.label).sort()
  expect(labels).toEqual(['Idea', 'Nota riservata', 'Wi-Fi casa', `${'x'.repeat(40)}…`].sort())
})
```

Adegua «note: dalla più recente, modifica, elimina con annulla» alle firme nuove.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/db/notes.test.ts tests/db/trash.test.ts`
Expected: FAIL; `getNote` non esiste e `addNote` riceve una stringa.

- [ ] **Step 3: Implementa le azioni e adegua NotesScreen e NoteSheet**

- **NotesScreen:** usa `note.preview` dove oggi usa `note.text`. Le righe nuove arrivano nel Task 9.
- **NoteSheet:** carica la nota con `getNote`. Salva con `{ title: '', text, categoryId: null, reserved: false }` per una nota nuova; per una nota esistente rimanda indietro i campi caricati, così niente si perde. Il pannello nuovo arriva nel Task 8.

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: note con titolo, categoria e riservate nel repository"
```

---

### Task 4: Backup 2 ed export PDF

**Files:**
- Modify: `src/core/export/backup.ts`, `src/core/export/rows.ts`, `src/core/export/pdf.ts`
- Modify: `src/ui/screens/ExportScreen.vue` (sottotitolo del PDF invariato; nessun'altra modifica qui)
- Test: `tests/core/export.test.ts`, `tests/db/backup.test.ts`

**Interfaces:**
- Consumes: `upgradeCategory`, `upgradeNote` (Task 1)
- Produces, in `backup.ts`:
  - `SCHEMA_VERSION = 2`
  - `parseBackup(text)`: accetta `schemaVersion` 1 e 2. Per un backup 1 passa categorie e note da `upgradeCategory`/`upgradeNote` e restituisce `schemaVersion: 2`. I controlli e i messaggi della v1 restano.
  - `export function hasReservedNotes(data: BackupData): boolean`: vero se almeno una nota, anche eliminata, ha `reserved: true`
- Produces, in `rows.ts`:
  - `noteRows(data)`: righe `[Data, Titolo, Categoria, Nota]`, dalla più recente, senza le note eliminate e senza le riservate. Categoria = il nome di una categoria non eliminata, oppure `''`.
- `pdf.ts`: la sezione Note ha le colonne `['Data', 'Titolo', 'Categoria', 'Nota']`. Il CSV non cambia.

- [ ] **Step 1: Scrivi i test che falliscono**

In `tests/core/export.test.ts`:

```ts
test('righe delle note: titolo e categoria, senza riservate né eliminate', () => {
  const pensieri = { ...studio, id: 'c9', name: 'Pensieri', kind: 'note' as const }
  const data = backupWith({
    categories: [studio, pensieri],
    notes: [
      { ...stamp, id: 'n1', createdAt: +new Date(2026, 11, 9, 9), title: 'Idea', text: 'Le fonti', categoryId: 'c9', reserved: false },
      { ...stamp, id: 'n2', createdAt: +new Date(2026, 11, 8, 9), title: 'Wi-Fi', text: 'password123', categoryId: null, reserved: true },
      { ...stamp, id: 'n3', createdAt: +new Date(2026, 11, 7, 9), title: '', text: 'Senza titolo', categoryId: null, reserved: false },
      { ...stamp, id: 'n4', createdAt: +new Date(2026, 11, 6, 9), deletedAt: 5, title: '', text: 'Eliminata', categoryId: null, reserved: false },
    ],
  })
  expect(noteRows(data)).toEqual([['09/12/2026', 'Idea', 'Pensieri', 'Le fonti'], ['07/12/2026', '', '', 'Senza titolo']])
  expect(hasReservedNotes(data)).toBe(true)
})
```

`backupWith(over)` è un aiuto del file di test: un `BackupData` vuoto con `schemaVersion: 2`, a cui `over` sostituisce le tabelle.

In `tests/db/backup.test.ts`:

```ts
test('un backup della v1 si importa: note e categorie, anche nel Cestino, prendono i valori nuovi (Review Focus 4)', async () => {
  const { repo } = await freshRepo()
  const v1 = {
    app: 'SessionTracker', schemaVersion: 1, exportedAt: 1,
    categories: [{ id: 'c1', name: 'Studio', colorIndex: 1, order: 0, createdAt: 1, updatedAt: 1, deletedAt: null },
                 { id: 'c2', name: 'Vecchia', colorIndex: 4, order: 1, createdAt: 1, updatedAt: 2, deletedAt: 2 }],
    tasks: [], entries: [], settings: [],
    notes: [{ id: 'n1', text: 'Nel Cestino', createdAt: 1, updatedAt: 2, deletedAt: Date.now() }],
  }
  const data = parseBackup(JSON.stringify(v1))
  expect(data.schemaVersion).toBe(2)
  await repo.importData(data)
  expect((await repo.categories('task')).map(c => [c.name, c.kind, c.shape])).toEqual([['Studio', 'task', 'star']])
  const [item] = await repo.trash()
  expect(item).toMatchObject({ kind: 'note', label: 'Nel Cestino' })
  await repo.restore(item)
  expect((await repo.notes())[0]).toMatchObject({ title: '', categoryId: null, reserved: false, preview: 'Nel Cestino' })
})
```

Nel test «file sbagliati rifiutati…» aggiungi un backup con `schemaVersion: 3`, che va rifiutato con «Questo backup viene da una versione più nuova dell'app.».

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/core/export.test.ts tests/db/backup.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `parseBackup`, `hasReservedNotes`, `noteRows` e le colonne del PDF**

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src/core tests
git commit -m "feat: backup 2 che accetta quelli della v1, note con titolo nel PDF"
```

---

### Task 5: Piattaforma, impronta o PIN, schermo protetto, pausa e ripresa

**Files:**
- Create: `src/platform/deviceLock.ts`, `src/platform/appLifecycle.ts`
- Create: `android/app/src/main/java/com/sessiontracker/app/DeviceLockPlugin.java`
- Modify: `android/app/src/main/java/com/sessiontracker/app/MainActivity.java` (registra `DeviceLockPlugin` prima di `super.onCreate`)
- Modify: `android/variables.gradle` (`androidxBiometricVersion = '1.1.0'`), `android/app/build.gradle` (`implementation "androidx.biometric:biometric:$androidxBiometricVersion"`)
- Test: `tests/platform/deviceLock.test.ts`, `tests/platform/appLifecycle.test.ts`
- Modify: `src/platform/README.md`, `tests/platform/README.md`, il README della cartella Java se c'è (altrimenti `android/README.md`)

**Interfaces:**
- Produces, in `src/platform/deviceLock.ts`:
  - `lockAvailable(): Promise<boolean>`: il telefono ha un blocco schermo. Nel browser `true`; se il plugin dà errore `false`, con `console.error`.
  - `unlock(reason: string): Promise<boolean>`: chiede impronta o PIN. Nel browser `true`. Su Android chiede prima `isAvailable`: se il telefono non ha più un blocco schermo restituisce `true` senza richiesta (spec §7.5, «se il blocco viene tolto dopo»). Restituisce `false` se l'utente annulla, se il riconoscimento fallisce o se il plugin dà errore: in caso di dubbio la nota resta chiusa.
  - `setSecureScreen(on: boolean): Promise<void>`: su Android attiva o toglie `FLAG_SECURE`; nel browser non fa niente; gli errori si scrivono in `console.error` e non si propagano.
- Plugin Java `DeviceLock` (`@CapacitorPlugin(name = "DeviceLock")`):
  - `isAvailable()` risponde `{ available: boolean }`, cioè `BiometricManager.canAuthenticate(BIOMETRIC_WEAK | DEVICE_CREDENTIAL) == BIOMETRIC_SUCCESS`;
  - `authenticate({ reason })` risponde `{ ok: boolean }`, con `BiometricPrompt` sul thread dell'interfaccia: titolo `reason`, autenticatori `BIOMETRIC_WEAK | DEVICE_CREDENTIAL`, nessun pulsante negativo (il PIN è sempre ammesso);
  - `setSecure({ on })`: `addFlags` o `clearFlags(FLAG_SECURE)` sulla finestra, sul thread dell'interfaccia.
- Produces, in `src/platform/appLifecycle.ts`:
  - `onAppHidden(cb: () => void): () => void` e `onAppVisible(cb: () => void): () => void`: restituiscono la funzione che toglie l'ascolto. Su Android usano gli eventi `pause` e `resume` di `@capacitor/app`; nel browser `visibilitychange`.

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/platform/deviceLock.test.ts`, con Capacitor finto come in `tests/platform/dynamicColor.test.ts` (`vi.hoisted` + `vi.mock('@capacitor/core', …)`):

```ts
test('nel browser: blocco disponibile, sblocco sempre riuscito, nessuna chiamata al plugin', async () => {
  await expect(lockAvailable()).resolves.toBe(true)
  await expect(unlock('Apri la nota')).resolves.toBe(true)
  await setSecureScreen(true)
  expect(env.plugin.authenticate).not.toHaveBeenCalled()
  expect(env.plugin.setSecure).not.toHaveBeenCalled()
})

test('su Android passa dal plugin', async () => {
  env.native = true
  env.plugin.isAvailable.mockResolvedValue({ available: true })
  env.plugin.authenticate.mockResolvedValue({ ok: false })
  await expect(lockAvailable()).resolves.toBe(true)
  await expect(unlock('Apri la nota «Wi-Fi casa»')).resolves.toBe(false)
  env.plugin.authenticate.mockResolvedValue({ ok: true })
  await expect(unlock('Apri la nota «Wi-Fi casa»')).resolves.toBe(true)
  expect(env.plugin.authenticate).toHaveBeenCalledWith({ reason: 'Apri la nota «Wi-Fi casa»' })
  await setSecureScreen(true)
  expect(env.plugin.setSecure).toHaveBeenCalledWith({ on: true })
})

test('senza blocco schermo: niente note riservate nuove, ma quelle esistenti si aprono senza richiesta', async () => {
  env.native = true
  env.plugin.isAvailable.mockResolvedValue({ available: false })
  await expect(lockAvailable()).resolves.toBe(false)
  await expect(unlock('Apri la nota')).resolves.toBe(true)
  expect(env.plugin.authenticate).not.toHaveBeenCalled()
})

test('se il plugin dà errore la nota resta chiusa', async () => {
  env.native = true
  env.plugin.authenticate.mockRejectedValue(new Error('rotto'))
  env.plugin.isAvailable.mockRejectedValue(new Error('rotto'))
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(unlock('Apri la nota')).resolves.toBe(false)
  await expect(lockAvailable()).resolves.toBe(false)
  error.mockRestore()
})
```

`tests/platform/appLifecycle.test.ts`:

```ts
test('nel browser: nascosta e di nuovo visibile con visibilitychange; la funzione restituita toglie l\'ascolto', () => {
  const hidden = vi.fn()
  const visible = vi.fn()
  const offHidden = onAppHidden(hidden)
  onAppVisible(visible)
  setVisibility('hidden')
  setVisibility('visible')
  expect(hidden).toHaveBeenCalledTimes(1)
  expect(visible).toHaveBeenCalledTimes(1)
  offHidden()
  setVisibility('hidden')
  expect(hidden).toHaveBeenCalledTimes(1)
})
```

`setVisibility(state)` è un aiuto del file: ridefinisce `document.visibilityState` con `Object.defineProperty` e lancia `visibilitychange`.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/platform/deviceLock.test.ts tests/platform/appLifecycle.test.ts`
Expected: FAIL; i moduli non esistono.

- [ ] **Step 3: Implementa i due moduli TypeScript**

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Implementa il plugin Java, la dipendenza e la registrazione**

Controlla nella documentazione di `androidx.biometric` quali combinazioni di autenticatori sono ammesse sotto Android 11. Se `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` non va bene ovunque, scegli per livello API e scrivi la scelta in un commento.

- [ ] **Step 6: Compila l'APK di debug**

Run (in background, la prima volta richiede minuti):
```bash
export JAVA_HOME="/c/Program Files/Android/Android Studio/jbr"
export ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"
npm run build && npx cap sync android && (cd android && ./gradlew assembleDebug)
```
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 7: Commit**

```bash
git add src/platform tests/platform android
git commit -m "feat: impronta o PIN e schermo protetto (plugin DeviceLock), pausa e ripresa"
```

---

### Task 6: Segno della categoria e icone dentro l'app

**Files:**
- Create: `src/ui/shapes.ts`, `src/ui/components/CategoryMark.vue`, `src/ui/components/LaterIcon.vue`
- Modify: `src/ui/components/TaskRow.vue`, `src/ui/screens/LaterScreen.vue`, `src/ui/components/CategoryChips.vue`, `src/ui/components/NavDrawer.vue`, `src/ui/components/TaskSheet.vue`, `src/ui/components/EmptyState.vue`
- Test: `tests/ui/marks.test.ts` (nuovo), `tests/ui/day.test.ts` o `tests/ui/later.test.ts` dove controllano il pallino, `tests/ui/settings-export.test.ts` (il controllo `.dot` sul chip diventa `.mark`)
- Modify: `src/ui/README.md`, `src/ui/components/README.md`, `tests/ui/README.md`

**Interfaces:**
- Consumes: `Shape`, `ColorIndex` (Task 1)
- Produces:
  - `src/ui/shapes.ts`:
    - `export const SHAPES: ReadonlyArray<{ shape: Shape; glyph: string; label: string }>`, in questo ordine: star/`star`/Stella, circle/`circle`/Cerchio, square/`square`/Quadrato, triangle/`change_history`/Triangolo, hexagon/`hexagon`/Esagono;
    - `export const glyphOf = (s: Shape): string`.
  - `CategoryMark.vue`, props `{ shape: Shape; colorIndex: ColorIndex; size?: number }` (default 16). Disegna `<span class="ms fill mark" :data-shape="shape" aria-hidden="true">` con il glifo, colore `var(--cat-N)` e `font-size` = `size` px.
  - `LaterIcon.vue`, props `{ size?: number }` (default 24), elemento radice con la classe `later-icon`: `task_alt` più `arrow_forward` in grassetto, grande circa 0,6 volte, in basso a destra, su un dischetto del colore dello sfondo (`var(--sheet-bg, var(--surface))` o simile). Ha `aria-hidden="true"`.
  - `EmptyState.vue`: uno slot `icon` che, se c'è, prende il posto dell'icona del prop `icon`.
- Dove vanno:
  - `CategoryMark`: nelle righe della Giornata e dell'Archivio (`TaskRow`), nelle intestazioni dei gruppi di Più avanti e nei chip, al posto di `<i class="dot">`;
  - `task_alt`: voce «Giornata» del menù (`NavDrawer` `MAIN`) e azione «Porta in oggi» di `TaskSheet`;
  - `LaterIcon`: voce «Più avanti» del menù, azione «Rimanda a Più avanti» e stato vuoto di Più avanti.
- La classe `.dot` di `base.css` resta fino al Task 7, perché la usano ancora le Impostazioni.

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/ui/marks.test.ts`:

```ts
test('il segno della categoria: glifo della forma, colore della categoria, 16px', () => {
  const w = mount(CategoryMark, { props: { shape: 'triangle', colorIndex: 3 } })
  expect(w.text()).toBe('change_history')
  expect(w.attributes('data-shape')).toBe('triangle')
  expect(w.attributes('style')).toContain('var(--cat-3)')
  expect(w.attributes('style')).toContain('16px')
  expect(w.attributes('aria-hidden')).toBe('true')
})

test('righe, gruppi di Più avanti e chip mostrano la forma della categoria', async () => {
  const { wrapper, repo } = await mountApp()
  const [studio] = await repo.categories('task')
  await repo.updateCategory(studio.id, { shape: 'hexagon' })
  // Giornata: la riga di una task di Studio
  await vi.waitFor(() => expect(wrapper.find('section[aria-label="Giornata"] .row .mark[data-shape="hexagon"]').exists()).toBe(true))
  expect(wrapper.find('section[aria-label="Giornata"] .dot').exists()).toBe(false)
})

test('menù: Giornata con il cerchio e la spunta, Più avanti con la spunta e la freccia', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const item = (label: string) => wrapper.findAll('.nav-item').find(i => i.text().includes(label))!
  expect(item('Giornata').get('.ms').text()).toBe('task_alt')
  expect(item('Più avanti').find('.later-icon').exists()).toBe(true)
})
```

Aggiungi in `tests/ui/later.test.ts` un controllo che l'intestazione del gruppo Studio contenga `.mark[data-shape="star"]` e che lo stato vuoto contenga `.later-icon`. Aggiungi in `tests/ui/sheet.test.ts` un controllo che «Porta in oggi» mostri `task_alt` e «Rimanda a Più avanti» contenga `.later-icon`.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/marks.test.ts tests/ui/later.test.ts tests/ui/sheet.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `shapes.ts`, `CategoryMark`, `LaterIcon` e sostituisci pallini e icone**

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src/ui src/styles tests/ui
git commit -m "feat: forma della categoria al posto del pallino, icone di Giornata e Più avanti"
```

---

### Task 7: Pannello della categoria sopra il pannello, «Nuova» e pressione lunga

**Files:**
- Modify: `src/ui/sheets.ts`, `src/ui/layers.ts`, `src/App.vue`
- Modify: `src/ui/components/CategorySheet.vue`, `src/ui/components/CategoryChips.vue`, `src/ui/components/TaskSheet.vue` (prop `kind="task"` ai chip; pannello `covered` quando c'è sopra quello della categoria)
- Modify: `src/ui/screens/SettingsScreen.vue` (via la sezione Categorie), `src/styles/base.css` (via `.dot`)
- Test: `tests/ui/sheet.test.ts`, `tests/ui/settings-export.test.ts`, `tests/ui/category-sheet.test.ts` (nuovo)
- Modify: i README di `src/ui`, `src/ui/components`, `tests/ui`

**Interfaces:**
- Consumes: `NewCategory`, `categories(kind)`, `updateCategory`, `deleteCategory` (Task 2); `SHAPES`, `CategoryMark` (Task 6); `LONG_PRESS_MS` (`useDaySwipe.ts`)
- Produces:
  - `layers.ts`: `LayerName` comprende `'categorySheet'`.
  - `sheets.ts`:
    - `export type CategoryRequest = { mode: 'new'; kind: CategoryKind } | { mode: 'edit'; categoryId: string }`;
    - `useCategorySheet()` restituisce `{ request: Readonly<Ref<(CategoryRequest & { id: number }) | null>>, open(r: CategoryRequest): Promise<string | null>, done(createdId: string | null): void }`.
    - `open` apre il livello `'categorySheet'` e si risolve quando il pannello si chiude: con l'id della categoria creata (solo in `'new'` dopo «Salva»), altrimenti `null`.
    - Il tipo `'category'` esce dalla richiesta del pannello principale.
  - `CategorySheet.vue`: props `{ request: CategoryRequest; open: boolean }`; emette `done: [createdId: string | null]`.
    - Titolo: «Nuova categoria» oppure «Modifica categoria».
    - Campi:
      - «Nome», al massimo 24 caratteri;
      - «Colore», 8 cerchi, nessuno scelto in `'new'`;
      - «Forma», 5 pulsanti `role="radio"` con `CategoryMark` e `aria-label` dal nome della forma, «Stella» scelta all'inizio.
    - «Salva» attivo solo con un nome e un colore.
    - «Elimina» solo in `'edit'`. Conferma: `Eliminare la categoria «Nome»? Le sue task restano, senza categoria.` per una categoria delle task, `… Le sue note restano, senza categoria.` per una delle note.
  - `CategoryChips.vue`: props `{ kind: CategoryKind; labelledby: string }`, con `v-model` come oggi.
    - Tocco breve: sceglie o toglie.
    - Pressione lunga (`LONG_PRESS_MS`, annullata se il dito si sposta di più di 10 px), evento `contextmenu`, oppure Maiusc+F10 o il tasto menù contestuale: `open({ mode: 'edit', categoryId })`. Il clic che segue una pressione lunga riuscita non cambia la scelta.
    - «Nuova»: `open({ mode: 'new', kind })`, poi `model = id` se l'id non è `null`.
    - Sotto i chip, solo se c'è almeno una categoria: `<p class="chips-hint">Tieni premuta una categoria per modificarla.</p>`.
    - Se la categoria scelta non c'è più nell'elenco (eliminata), `model` torna `null`.
    - Il campo in linea «Nome della categoria» e «Aggiungi» spariscono.
  - `App.vue`:
    - monta `CategorySheet` dalla richiesta di `useCategorySheet()`, con `open = layers.isOpen('categorySheet')`;
    - lo scrim compare anche con `'categorySheet'`;
    - il pannello della task, e nel Task 8 quello della nota, è `covered` mentre è aperto `'categorySheet'`.
  - `SettingsScreen`: le sezioni diventano `['Cestino', 'Importa backup', "Pulizia automatica dell'Archivio", 'Informazioni']`.

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/ui/category-sheet.test.ts`, con gli aiuti `openNew`, `sheet`, `chip` e `button` presi da `tests/ui/sheet.test.ts` (spostali in `tests/ui/helpers.ts` se servono a più file):

```ts
test('Nuova: nome, colore obbligatorio e forma; la categoria creata è già scelta', async () => {
  const { wrapper, repo } = await mountApp()
  await openNew(wrapper)
  await sheet(wrapper).get('.field input').setValue('Allenamento')
  await chip(wrapper, 'Nuova').trigger('click')
  expect(stack()).toEqual(['sheet', 'categorySheet'])
  const cat = categorySheet(wrapper)
  expect(cat.get('h2').text()).toBe('Nuova categoria')
  await cat.get('.field input').setValue('Sport')
  expect(button(cat, 'Salva').attributes('disabled')).toBeDefined()
  expect(cat.findAll('.swatch[aria-checked="true"]')).toHaveLength(0)
  expect(cat.get('[role="radio"][aria-checked="true"][aria-label="Stella"]').exists()).toBe(true)
  await cat.get('.swatch[data-color="6"]').trigger('click')
  await cat.get('[role="radio"][aria-label="Triangolo"]').trigger('click')
  await button(cat, 'Salva').trigger('click')
  expect(stack()).toEqual(['sheet'])
  await vi.waitFor(() => expect(chip(wrapper, 'Sport').attributes('aria-pressed')).toBe('true'))
  // il titolo scritto prima è ancora lì
  expect((sheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Allenamento')
  expect((await repo.categories('task')).at(-1)).toMatchObject({ name: 'Sport', colorIndex: 6, shape: 'triangle', kind: 'task' })
})

test('pressione lunga: modifica sopra il pannello; Indietro chiude prima quello della categoria', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await longPress(chip(wrapper, 'Studio'))
  expect(stack()).toEqual(['sheet', 'categorySheet'])
  expect(categorySheet(wrapper).get('h2').text()).toBe('Modifica categoria')
  // la pressione lunga non ha scelto Studio
  expect(chip(wrapper, 'Studio').attributes('aria-pressed')).toBe('false')
  pressBack()
  await nextTick()
  expect(stack()).toEqual(['sheet'])
})

test('pressione con il dito che si sposta: niente pannello, nessuna scelta (Review Focus 2)', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  const studio = chip(wrapper, 'Studio')
  vi.useFakeTimers()
  await studio.trigger('pointerdown', { clientX: 10, clientY: 10 })
  await studio.trigger('pointermove', { clientX: 40, clientY: 10 })
  vi.advanceTimersByTime(600)
  vi.useRealTimers()
  await studio.trigger('pointerup')
  expect(stack()).toEqual(['sheet'])
})

test('eliminare la categoria scelta: il chip sparisce e la task si salva senza categoria (Review Focus 1)', async () => {
  const { wrapper, repo } = await mountApp()
  await openNew(wrapper)
  await sheet(wrapper).get('.field input').setValue('Corsa')
  await chip(wrapper, 'Progetti').trigger('click')
  await longPress(chip(wrapper, 'Progetti'))
  await categorySheet(wrapper).get('.act.danger').trigger('click')
  expect(dialog(wrapper).get('p').text()).toBe('Eliminare la categoria «Progetti»? Le sue task restano, senza categoria.')
  await button(dialog(wrapper), 'Elimina').trigger('click')
  await vi.waitFor(() => expect(chip(wrapper, 'Progetti')).toBeUndefined())
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => {
    const [view] = (await repo.dayEntries('2026-12-09')).filter(v => v.task.title === 'Corsa')
    expect(view.task.categoryId).toBeNull()
  })
})

test('la riga di aiuto sotto i chip', async () => {
  const { wrapper } = await mountApp()
  await openNew(wrapper)
  await vi.waitFor(() => expect(sheet(wrapper).get('.chips-hint').text()).toBe('Tieni premuta una categoria per modificarla.'))
})
```

Aiuti del file:
- `categorySheet(w)`: il secondo `.sheet` montato, quello della categoria;
- `longPress(el)`: `pointerdown`, poi avanza i timer finti di `LONG_PRESS_MS + 50`, poi `pointerup` e `click`, come fa un dito vero.

In `tests/ui/sheet.test.ts` togli «Nuova → Sport → Aggiungi…», sostituito dal primo test qui sopra.

In `tests/ui/settings-export.test.ts`:
- «sezioni e categorie in ordine» diventa «sezioni in ordine», con le quattro sezioni e nessuna `.cat-row`;
- togli i due test sulle categorie dalle Impostazioni; il loro comportamento ora sta nei test qui sopra.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/category-sheet.test.ts tests/ui/settings-export.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa sheets, layers, App, CategorySheet, CategoryChips e le Impostazioni senza Categorie**

Il pannello della categoria è un secondo `BottomSheet`, montato dopo quello principale, quindi sopra. Per lui `covered` vale mentre è aperto il dialog di conferma.

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: categorie create, modificate ed eliminate dai chip; via la sezione dalle Impostazioni"
```

---

### Task 8: Pannello della nota, titolo, categoria e «Riservata»

**Files:**
- Modify: `src/ui/components/NoteSheet.vue`, `src/ui/sheets.ts` (`useNoteSheet`), `src/App.vue` (props della nota; `covered` con il pannello della categoria)
- Test: `tests/ui/note-sheet.test.ts` (nuovo)

**Interfaces:**
- Consumes: `NewNote`, `getNote`, `addNote`, `updateNote` (Task 3); `lockAvailable`, `setSecureScreen` (Task 5); `CategoryChips` con `kind` (Task 7)
- Produces:
  - `useNoteSheet().open(noteId: string | null, opts?: { categoryId?: string | null }): void`: `categoryId` è la categoria di partenza di una nota nuova.
  - `NoteSheet.vue`: props `{ noteId: string | null; categoryId: string | null; open: boolean }`.
    - Campi in quest'ordine:
      - «Titolo»: `input`, al massimo 80 caratteri;
      - «Nota»: `textarea`, come oggi;
      - etichetta «Categoria» con `<CategoryChips kind="note">`;
      - interruttore «Riservata»: `button role="switch"` con `aria-checked`;
      - «Elimina», solo per una nota esistente.
    - `canSave` = testo non vuoto e, se è riservata, titolo non vuoto.
    - Con «Riservata» accesa e il titolo vuoto, sotto il titolo compare `Serve un titolo per le note riservate`.
    - Accendere «Riservata» chiama `lockAvailable()`. Se è `false`, l'interruttore resta spento e la snackbar dice `Imposta un blocco schermo per usare le note riservate`.
    - Mentre «Riservata» è accesa: `setSecureScreen(true)`. Quando si spegne, e quando il pannello si smonta: `setSecureScreen(false)`.

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/ui/note-sheet.test.ts`, con `vi.mock('../../src/platform/deviceLock', () => lock)`, dove `lock` contiene `lockAvailable`, `unlock` e `setSecureScreen` come `vi.fn()` presi da `vi.hoisted` (in `beforeEach`: `lockAvailable` e `unlock` risolvono `true`). Aggiungi a `tests/ui/helpers.ts`:
- `openNotes(w)`: apre «Note» dal menù;
- `notesScreen(w)`: `section[aria-label="Note"]`;
- `rows(w)`: le righe `.row` della schermata Note.

Usa anche `sheet`, `chip` e `button` spostati lì nel Task 7.

```ts
test('nota nuova con titolo e categoria', async () => {
  const { wrapper, repo } = await mountApp()
  const pensieri = await repo.addCategory({ name: 'Pensieri', kind: 'note', colorIndex: 5, shape: 'star' })
  await openNotes(wrapper)
  await notesScreen(wrapper).get('.fab').trigger('click')
  const s = sheet(wrapper)
  expect(s.findAll('.field span').map(x => x.text())).toEqual(['Titolo', 'Nota'])
  await s.get('.field input').setValue('Idea per la tesina')
  await s.get('.field textarea').setValue('Partire dalle fonti')
  await vi.waitFor(() => expect(chip(wrapper, 'Pensieri')).toBeTruthy())
  // solo le categorie delle note: niente Studio
  expect(chip(wrapper, 'Studio')).toBeUndefined()
  await chip(wrapper, 'Pensieri').trigger('click')
  await button(s, 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.notes())[0]).toMatchObject({ title: 'Idea per la tesina', categoryId: pensieri.id, reserved: false }))
})

test('Riservata: serve il titolo, protegge lo schermo, si salva', async () => {
  lock.lockAvailable.mockResolvedValue(true)
  const { wrapper, repo } = await mountApp()
  await openNotes(wrapper)
  await notesScreen(wrapper).get('.fab').trigger('click')
  const s = sheet(wrapper)
  await s.get('.field textarea').setValue('password123')
  await s.get('[role="switch"]').trigger('click')
  await vi.waitFor(() => expect(s.get('[role="switch"]').attributes('aria-checked')).toBe('true'))
  expect(lock.setSecureScreen).toHaveBeenLastCalledWith(true)
  expect(s.text()).toContain('Serve un titolo per le note riservate')
  expect(button(s, 'Salva').attributes('disabled')).toBeDefined()
  await s.get('.field input').setValue('Wi-Fi casa')
  await button(s, 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.notes())[0]).toMatchObject({ title: 'Wi-Fi casa', reserved: true, preview: '' }))
  expect(lock.setSecureScreen).toHaveBeenLastCalledWith(false)
})

test('senza blocco schermo l\'interruttore resta spento', async () => {
  lock.lockAvailable.mockResolvedValue(false)
  const { wrapper } = await mountApp()
  await openNotes(wrapper)
  await notesScreen(wrapper).get('.fab').trigger('click')
  await sheet(wrapper).get('[role="switch"]').trigger('click')
  await vi.waitFor(() => expect(useSnackbar().state.text).toBe('Imposta un blocco schermo per usare le note riservate'))
  expect(sheet(wrapper).get('[role="switch"]').attributes('aria-checked')).toBe('false')
})
```

Adegua in `tests/ui/notes-archive.test.ts` il controllo `expect(wrapper.get('.sheet .field span').text()).toBe('Nota')`: ora i campi sono due, quindi va cercato «Nota» tra loro.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/note-sheet.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa il pannello della nota**

Lo stile dell'interruttore segue lo switch di Material 3 con i token di `DESIGN.md`; se `base.css` non ha una classe per lo switch, aggiungila lì.

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: pannello della nota con titolo, categoria e Riservata"
```

---

### Task 9: Schermata Note, righe, filtro e apertura delle riservate

**Files:**
- Modify: `src/ui/screens/NotesScreen.vue`
- Test: `tests/ui/notes-screen.test.ts` (nuovo), `tests/ui/notes-archive.test.ts` (i controlli su `.headline` e `.supporting` già esistenti devono restare veri per le note senza titolo)

**Interfaces:**
- Consumes: `notes()` / `NoteSummary` (Task 3), `categories('note')` (Task 2), `unlock` (Task 5), `CategoryMark` (Task 6), `useNoteSheet().open(id, { categoryId })` (Task 8)
- Produces (solo comportamento):
  - **Fila del filtro:** `<div class="chips filter" role="group" aria-label="Filtra per categoria">`, con un chip «Tutte» e poi un chip per ogni categoria delle note (con `CategoryMark`), `aria-pressed` sul chip scelto. Non compare se non ci sono categorie delle note. Parte sempre da «Tutte» e ci torna se la categoria scelta viene eliminata.
  - **Riga con titolo:**
    - `.headline` = titolo;
    - `.preview` = l'inizio del testo su una riga con `…`, oppure `••••••••` se la nota è riservata;
    - `.supporting` = segno e nome della categoria, se c'è, poi la data.
  - **Riga senza titolo:** `.headline` = testo, come oggi. Una riservata senza titolo mostra `Nota riservata` come `.headline` e `••••••••` come `.preview` (Review Focus 5).
  - **Tocco su una riservata:** `unlock('Apri la nota «Titolo»')`. Con `true` si apre il pannello, con `false` non succede niente. Mentre una richiesta è in corso, altri tocchi non fanno niente (Review Focus 3).
  - **Elenco filtrato vuoto:** `EmptyState` con il titolo `Nessuna nota in questa categoria`, senza testo sotto.
  - **FAB:** `noteSheet.open(null, { categoryId: filtro })`, dove il filtro è `null` con «Tutte».

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/ui/notes-screen.test.ts`, con `deviceLock` finto come nel Task 8 e le note scritte con `putNoteRow` (Task 1):

```ts
test('righe con titolo, senza titolo e riservate', async () => {
  const { wrapper } = await mountApp(async db => {
    await putNoteRow(db, { title: 'Idea per la tesina', text: 'Partire dalle fonti e poi...', createdAt: +new Date(2026, 11, 9, 9) })
    await putNoteRow(db, { title: 'Wi-Fi casa', text: 'password123', reserved: true, createdAt: +new Date(2026, 11, 8, 9) })
    await putNoteRow(db, { title: '', text: 'Chiedere a Marco delle slide', createdAt: +new Date(2026, 11, 7, 9) })
    await putNoteRow(db, { title: '', text: 'pin 4321', reserved: true, createdAt: +new Date(2026, 11, 6, 9) })
  })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(4))
  expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Idea per la tesina', 'Wi-Fi casa', 'Chiedere a Marco delle slide', 'Nota riservata'])
  expect(rows(wrapper).map(r => r.find('.preview').exists() ? r.get('.preview').text() : null)).toEqual(['Partire dalle fonti e poi...', '••••••••', null, '••••••••'])
  expect(notesScreen(wrapper).text()).not.toContain('password123')
  expect(notesScreen(wrapper).text()).not.toContain('pin 4321')
})

test('filtro per categoria; il + crea la nota già nella categoria scelta', async () => {
  const { wrapper, repo } = await mountApp()
  const pwd = await repo.addCategory({ name: 'Password', kind: 'note', colorIndex: 7, shape: 'square' })
  await repo.addNote({ title: 'Wi-Fi casa', text: 'x', categoryId: pwd.id, reserved: false })
  await repo.addNote({ title: 'Pensiero', text: 'y', categoryId: null, reserved: false })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(filterChips(wrapper)).toEqual(['Tutte', 'Password']))
  await filterChip(wrapper, 'Password').trigger('click')
  await vi.waitFor(() => expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Wi-Fi casa']))
  await notesScreen(wrapper).get('.fab').trigger('click')
  await vi.waitFor(() => expect(chip(wrapper, 'Password').attributes('aria-pressed')).toBe('true'))
})

test('aprire una riservata chiede impronta o PIN; annullando non si apre niente', async () => {
  const { wrapper } = await mountApp(async db => putNoteRow(db, { title: 'Wi-Fi casa', text: 'password123', reserved: true, createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  lock.unlock.mockResolvedValueOnce(false)
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await settle()
  expect(lock.unlock).toHaveBeenCalledWith('Apri la nota «Wi-Fi casa»')
  expect(stack()).toEqual(['notes'])
  lock.unlock.mockResolvedValueOnce(true)
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect((sheet(wrapper).get('.field textarea').element as HTMLTextAreaElement).value).toBe('password123'))
})

test('doppio tocco su una riservata: una sola richiesta, un solo pannello (Review Focus 3)', async () => {
  const { wrapper } = await mountApp(async db => putNoteRow(db, { title: 'Wi-Fi casa', text: 'p', reserved: true, createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  let answer!: (ok: boolean) => void
  lock.unlock.mockReturnValueOnce(new Promise<boolean>(r => { answer = r }))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await rows(wrapper)[0].get('.row-main').trigger('click')
  answer(true)
  await vi.waitFor(() => expect(stack()).toEqual(['notes', 'sheet']))
  expect(lock.unlock).toHaveBeenCalledTimes(1)
})

test('elenco filtrato vuoto', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addCategory({ name: 'Idee', kind: 'note', colorIndex: 4, shape: 'circle' })
  await repo.addNote({ title: '', text: 'z', categoryId: null, reserved: false })
  await openNotes(wrapper)
  await vi.waitFor(() => expect(filterChips(wrapper)).toEqual(['Tutte', 'Idee']))
  await filterChip(wrapper, 'Idee').trigger('click')
  await vi.waitFor(() => expect(notesScreen(wrapper).text()).toContain('Nessuna nota in questa categoria'))
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/notes-screen.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa la schermata Note**

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src/ui tests/ui
git commit -m "feat: schermata Note con titoli, filtro per categoria e note riservate"
```

---

### Task 10: Note riservate, uscita dall'app e backup

**Files:**
- Modify: `src/ui/components/NoteSheet.vue`, `src/ui/screens/ExportScreen.vue`
- Test: `tests/ui/note-sheet.test.ts`, `tests/ui/settings-export.test.ts`

**Interfaces:**
- Consumes: `onAppHidden`, `onAppVisible`, `unlock` (Task 5); `hasReservedNotes` (Task 4)
- Produces (solo comportamento):
  - **NoteSheet, con «Riservata» accesa:**
    - all'uscita dall'app ricorda `Date.now()`;
    - al ritorno, se sono passati più di `RELOCK_MS = 60_000` ms: se `canSave`, salva come «Salva» (e il pannello si chiude); altrimenti si chiude senza salvare;
    - entro 60 secondi non succede niente;
    - gli ascolti si tolgono quando il pannello si smonta.
  - **ExportScreen, backup JSON:** dopo `exportData()`, se `hasReservedNotes(data)`, chiama `unlock('Crea il backup con le note riservate')`.
    - Con `false`: niente file, niente `markBackup`, niente snackbar.
    - PDF e CSV non chiedono niente.

- [ ] **Step 1: Scrivi i test che falliscono**

In `tests/ui/note-sheet.test.ts`, con `appLifecycle` finto che salva le funzioni passate (`life.hidden`, `life.visible`) e `vi.spyOn(Date, 'now')`:

```ts
test('riservata aperta: oltre un minuto fuori dall\'app si salva e si chiude; entro un minuto resta aperta', async () => {
  const { wrapper, repo } = await mountApp(async db => putNoteRow(db, { title: 'Wi-Fi casa', text: 'vecchia', reserved: true, createdAt: 1 }))
  await openNotes(wrapper)
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await rows(wrapper)[0].get('.row-main').trigger('click')
  await vi.waitFor(() => expect((sheet(wrapper).get('.field textarea').element as HTMLTextAreaElement).value).toBe('vecchia'))
  await sheet(wrapper).get('.field textarea').setValue('nuova')
  now.mockReturnValue(1_000); life.hidden()
  now.mockReturnValue(50_000); life.visible()
  await settle()
  expect(stack()).toEqual(['notes', 'sheet'])
  now.mockReturnValue(100_000); life.hidden()
  now.mockReturnValue(170_000); life.visible()
  await vi.waitFor(() => expect(stack()).toEqual(['notes']))
  const [n] = await repo.notes()
  expect((await repo.getNote(n.id))?.text).toBe('nuova')
})
```

In `tests/ui/settings-export.test.ts`:

```ts
test('backup JSON con note riservate: chiede impronta o PIN; annullando non si fa', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addNote({ title: 'Wi-Fi casa', text: 'p', categoryId: null, reserved: true })
  await openFromMenu(wrapper, 'Esporta')
  lock.unlock.mockResolvedValueOnce(false)
  await byText(screen(wrapper, 'Esporta'), '.set-row', 'Backup completo (JSON)').trigger('click')
  await settle()
  expect(lock.unlock).toHaveBeenCalledWith('Crea il backup con le note riservate')
  expect(files.saveAndShare).not.toHaveBeenCalled()
  expect(await repo.getSetting('lastBackupAt', null)).toBe(SAMPLE_LAST_BACKUP)
})

test('backup JSON senza note riservate: nessuna richiesta', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Esporta')
  await byText(screen(wrapper, 'Esporta'), '.set-row', 'Backup completo (JSON)').trigger('click')
  await vi.waitFor(() => expect(files.saveAndShare).toHaveBeenCalled())
  expect(lock.unlock).not.toHaveBeenCalled()
})
```

`files.saveAndShare` è il finto già usato da questo file per l'export. Se il file non lo finge ancora, aggiungi `vi.mock('../../src/platform/files', …)`. Anche `deviceLock` è finto, come nel Task 8, con `unlock` che di base risolve `true`.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/note-sheet.test.ts tests/ui/settings-export.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa la regola del minuto e la richiesta prima del backup**

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src/ui tests/ui
git commit -m "feat: la nota riservata si richiude dopo un minuto fuori dall'app; il backup chiede impronta o PIN"
```

---

### Task 11: Icona dell'app e schermata di avvio

**Files:**
- Create:
  - `android/app/src/main/res/drawable/ic_launcher_foreground.xml`: il disegno, VectorDrawable 108×108dp;
  - `android/app/src/main/res/drawable/ic_launcher_monochrome.xml`: le stesse forme in un solo colore;
  - `android/app/src/main/res/drawable/splash.xml`: `layer-list` con lo sfondo `#381E72` e il disegno al centro (108dp).
- Modify:
  - `android/app/src/main/res/values/ic_launcher_background.xml`: `#381E72`;
  - `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` e `ic_launcher_round.xml`: `background` = `@color/ic_launcher_background`, `foreground` = `@drawable/ic_launcher_foreground`, `monochrome` = `@drawable/ic_launcher_monochrome`.
- Delete:
  - `android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml`;
  - `android/app/src/main/res/drawable/ic_launcher_background.xml`;
  - i PNG `ic_launcher*.png` di `mipmap-*dpi`, inutili con minSdk 26;
  - tutti i `splash.png` di `drawable/`, `drawable-port-*` e `drawable-land-*`, così vince `splash.xml`.
  - Prima di cancellare, controlla con `grep -rn "ic_launcher\|splash" android/app/src/main` che nient'altro li usi.
- Modify: `android/README.md` (o il README della cartella `res`, se c'è)

**Interfaces:** nessuna con il codice web.

Il disegno, dalla spec §7.7, nella griglia 108×108:
- stella `M38 34.5l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z`, colore `#FFD8E4`;
- cerchio al centro `38,54` di raggio 5, colore `#D0BCFF`;
- triangolo `M38 62.5l5.2 9h-10.4z`, colore `#A8E6CF`;
- righe `M50 40h22`, `M50 54h22`, `M50 67.5h15`, tratto 5 con estremi arrotondati, colore `#EADDFF`.

Nel VectorDrawable il cerchio diventa un `pathData` con due archi. La versione monocromatica usa `#FFFFFF` per tutto.

- [ ] **Step 1: Scrivi i drawable e aggiorna le icone adattive**

- [ ] **Step 2: Compila l'APK di debug**

Run: come nel Task 5, Step 6.
Expected: `BUILD SUCCESSFUL`, senza errori di risorse doppie (`Duplicate resources`).

- [ ] **Step 3: Controlla l'icona nell'APK**

Run:
```bash
"$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | tail -1)/aapt2" dump xmltree android/app/build/outputs/apk/debug/app-debug.apk --file res/mipmap-anydpi-v26/ic_launcher.xml
```
Expected: l'albero contiene `background`, `foreground` e `monochrome`.

- [ ] **Step 4: Commit**

```bash
git add -A android/app/src/main/res android/README.md
git commit -m "feat: icona dell'app (lista con le forme) e schermata di avvio"
```

---

### Task 12: Documenti di design

**Files:**
- Modify: `DESIGN.md`, `.impeccable/design.json`, `mockup/index.html`

Cosa cambia:
- **`DESIGN.md`:**
  - la «Regola del Pallino» diventa «La Regola della Forma»: un segno colorato da 16px (stella, cerchio, quadrato, triangolo, esagono) più il nome, solo nella riga di supporto e nei chip; mai chip colorati nelle righe, mai testo o sfondo nel colore di categoria;
  - la sezione dei componenti aggiunge:
    - il pannello della categoria, sopra un altro pannello;
    - i chip con la riga di aiuto;
    - il filtro della schermata Note;
    - la riga della nota con titolo, anteprima e testo coperto;
    - l'interruttore «Riservata»;
  - le icone di Giornata (`task_alt`) e Più avanti (spunta con freccia);
  - l'icona dell'app;
  - via le Categorie dalle Impostazioni.
- **`.impeccable/design.json`:** le stesse cose come dati (componenti, regole, icone), con la stessa struttura di oggi.
- **`mockup/index.html`:**
  - forme al posto dei pallini;
  - menù con le icone nuove;
  - pannello della categoria con nome, colore e forma, aperto da «Nuova» e dalla pressione lunga;
  - riga di aiuto sotto i chip;
  - pannello della nota con titolo, chip e «Riservata»;
  - schermata Note con il filtro e una riga riservata;
  - Impostazioni senza Categorie.
  - Riferimento: le schermate del brainstorming descritte nella spec (§7.2–§7.5).

- [ ] **Step 1: Aggiorna `DESIGN.md` e `.impeccable/design.json`**

- [ ] **Step 2: Aggiorna il mockup**

- [ ] **Step 3: Controlla il mockup nel browser**

Apri `mockup/index.html` nel Browser dell'app (anteprima del file). Expected:
- nessun errore in console;
- le schermate Note, pannello della nota, pannello della categoria e Impostazioni si aprono e mostrano quanto descritto.

- [ ] **Step 4: Commit**

```bash
git add DESIGN.md .impeccable/design.json mockup/index.html
git commit -m "docs: design e mockup con forme, note riservate e icone nuove"
```

---

### Task 13: Verifica finale e prove sul telefono

**Files:**
- Create: `docs/superpowers/handoff-2026-12-11-note.md`, il passaggio di consegne: stato, decisioni prese durante l'esecuzione, prove fatte e da fare
- Modify: `docs/superpowers/README.md` (riga del passaggio di consegne)

- [ ] **Step 1: Verifiche automatiche**

Run: `npm test`, `npx vue-tsc --noEmit`, `npm run build`
Expected: tutto verde. Scrivi nel passaggio di consegne il numero di test e di file.

- [ ] **Step 2: APK di debug**

Run: come nel Task 5, Step 6.
Expected: `BUILD SUCCESSFUL`; il file è `android/app/build/outputs/apk/debug/app-debug.apk`.

- [ ] **Step 3: Prove sul telefono, con l'utente**

L'utente installa l'APK sopra la v1 già installata:

```bash
"$LOCALAPPDATA/Android/Sdk/platform-tools/adb" install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Da controllare:
- le note e le categorie di prima ci sono ancora, con la stella;
- l'icona nuova, rotonda e con le icone a tema;
- la schermata di avvio;
- creare una categoria con colore e forma da «Nuova»; modificarla ed eliminarla con la pressione lunga;
- una nota riservata:
  - si apre con l'impronta e con il PIN;
  - annullando non si apre;
  - screenshot bloccato e anteprima delle app recenti coperta mentre è aperta;
- uscire e tornare entro un minuto (aperta) e dopo più di un minuto (chiusa, modifiche salvate);
- il backup JSON con note riservate chiede l'impronta;
- in modalità aereo funziona tutto.

- [ ] **Step 4: Commit**

```bash
git add docs/superpowers
git commit -m "docs: passaggio di consegne di note, categorie e icone"
```

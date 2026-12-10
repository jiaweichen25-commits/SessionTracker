# SessionTracker v1 — Piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Regole del progetto: le skill si avviano solo con l'ok dell'utente; i commit si fanno solo dopo il suo via libera all'esecuzione; il software di sistema (Android Studio) lo installa l'utente.

**Obiettivo:** costruire la v1 di SessionTracker, un'app Android offline (Vue 3 + Capacitor) con giornata a 3 tab, riporto automatico, Più avanti, categorie, note, archivio, cestino, export e import.

**Architettura:** quattro livelli.
- `src/core` è TypeScript puro (date, riporto, raggruppamenti, export) e non importa né Vue né Capacitor.
- `src/db` salva tutto in IndexedDB con Dexie e offre un repository le cui azioni restituiscono una funzione "annulla".
- `src/ui` contiene componenti Vue che leggono i dati con `liveQuery` e riproducono il mockup.
- `src/platform` isola file, condivisione, tasto Indietro, archiviazione persistente e colore dinamico, con una versione web e una Capacitor.

**Stack:**
- Vue 3 (`<script setup>`), Vite, TypeScript strict;
- Dexie 4;
- Vitest, @vue/test-utils, happy-dom, fake-indexeddb;
- vue-draggable-plus per il riordino;
- jsPDF + jspdf-autotable per il PDF;
- @fontsource/roboto e material-symbols per font e icone inclusi nel bundle;
- Capacitor Android con @capacitor/filesystem, @capacitor/share, @capacitor/app, @capacitor/text-zoom;
- @material/material-color-utilities per il colore dinamico.

Sempre l'ultima versione stabile di ogni pacchetto.

**Spec:** `docs/superpowers/specs/2026-12-09-sessiontracker-design.md`. Insieme alla spec, chi esegue legge:
- il brief `docs/design/2026-12-10-sessiontracker-brief.md`;
- `DESIGN.md` e `.impeccable/design.json`, per i token;
- `mockup/index.html`, riferimento per aspetto, testi e comportamento.

**Nessuna libreria di componenti UI:** si portano in Vue i componenti del mockup, che già seguono Material 3 e DESIGN.md al pixel. Una libreria come Vuetify andrebbe ritemata da capo per somigliargli, e appesantirebbe l'app senza dare nulla in più.

## Vincoli globali

- Interfaccia tutta in italiano; i testi sono quelli esatti del mockup, del brief e di questo piano.
- Nessuna chiamata di rete mentre l'app gira: niente CDN, analytics o font remoti.
- Le date sono sempre `DateKey` locali `'YYYY-MM-DD'`; mai `toISOString()` per ricavare un giorno.
- Giornata: 3 tab, gli ultimi 3 giorni compreso oggi; il giorno cambia a mezzanotte locale.
- Tono delle scadenze:
  - `warn` se scade oggi o entro 2 giorni;
  - `late` se è passata;
  - normale negli altri casi.
  - La soglia di 7 giorni vale solo per il pallino del menù.
- Categorie predefinite: Studio (colore 1), Progetti (colore 2), Distrazioni (colore 3). I colori di categoria sono 8, `--cat-1`…`--cat-8`.
- Si elimina solo dal pannello della task, con snackbar "Task eliminata" + "Annulla" visibile per 4500 ms. Nessuna eliminazione scorrendo la riga.
- Cestino: gli elementi eliminati da più di 30 giorni si cancellano per sempre all'avvio.
- Backup: la voce Esporta mostra "Ultimo backup: …", evidenziata oltre 14 giorni o se un backup non c'è mai stato.
- CSV: separatore `;`, UTF-8 con BOM, righe CRLF.
- Ogni record ha `id` = `crypto.randomUUID()`, `createdAt` e `updatedAt` in ms, `deletedAt: number | null`.
- Android: `android:allowBackup="false"`. Il tasto Indietro chiude sempre il livello più in alto.
- Aree da toccare di almeno 48 px; contrasto del testo almeno 4.5:1; con "riduci animazioni" i cambi sono istantanei.
- Colori, tipografia e movimento vengono solo da `DESIGN.md` / `.impeccable/design.json`.

## Review Focus

1. **Ora legale e fuso orario:** tra il 28 e il 30 marzo 2026 (cambio d'ora) passano 2 giorni, e la data è quella locale. Test in Task 2.
2. **App non aperta per settimane:** le task non fatte arrivano direttamente a oggi, senza creare giorni intermedi, con l'etichetta "Da 40 giorni". Test in Task 4.
3. **Importare un file sbagliato** (JSON rotto, di un'altra app o di una versione più nuova): viene rifiutato con un messaggio chiaro e i dati esistenti restano intatti. Test in Task 7.
4. **Titoli con `;`, virgolette, a capo ed emoji:** il CSV resta corretto e il PDF non si rompe. Test in Task 7.
5. **Eliminare una categoria usata da alcune task:** le task restano, senza categoria; in Più avanti finiscono nel gruppo "Senza categoria". Test in Task 5.

---

### Task 1: Progetto, token e guscio

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.gitignore`, `src/main.ts`, `src/App.vue`, `src/styles/tokens.css`, `src/styles/base.css`, `tests/setup.ts`
- Test: `tests/ui/app.test.ts`

**Interfaces:**
- Produces: le variabili CSS del mockup in `tokens.css`, in chiaro su `:root` e in scuro su `[data-theme=dark]`:
  - colori: `--primary`, `--on-primary`, `--primary-container`, `--on-primary-container`, `--secondary-container`, `--on-secondary-container`, `--surface`, `--on-surface`, `--on-surface-variant`, `--surface-c-low|c|c-high|c-highest`, `--outline`, `--outline-variant`, `--inverse-*`, `--error`, `--warn`, `--scrim`, `--cat-1…8`;
  - movimento: `--ease-emph`, `--ease-std`.
- Produces anche la classe `.ms` (Material Symbols Rounded) e il comando `npm test` = `vitest run`.

- [ ] **Step 1: Prepara il progetto.**
  - Esegui `git init`, poi `npm create vite@latest . -- --template vue-ts`.
  - Installa le dipendenze di sviluppo `vitest @vue/test-utils happy-dom fake-indexeddb` e le dipendenze `@fontsource/roboto material-symbols dexie`.
  - In `vite.config.ts` aggiungi `test: { environment: 'happy-dom', setupFiles: ['tests/setup.ts'] }`.
  - `tests/setup.ts` contiene `process.env.TZ = 'Europe/Rome'` e `import 'fake-indexeddb/auto'`.
- [ ] **Step 2: Test che fallisce.**

```ts
// tests/ui/app.test.ts
import { mount } from '@vue/test-utils'
import App from '../../src/App.vue'
test('mostra il titolo Oggi', () => {
  expect(mount(App).get('h1').text()).toBe('Oggi')
})
```

- [ ] **Step 3:** `npx vitest run tests/ui/app.test.ts` → FAIL.
- [ ] **Step 4: Implementa.**
  - Copia `:root` / `[data-theme=dark]` e le regole sotto `.app` dal blocco `<style>` di `mockup/index.html` in `tokens.css` e `base.css`. Non copiare `.stage`, `.device`, `.screen-clip`, `.controls`, `.statusbar`, `.navbar`.
  - Il tema scuro si accende da `prefers-color-scheme` impostando `data-theme` su `<html>` in `main.ts`.
  - Importa `@fontsource/roboto/400.css`, `@fontsource/roboto/500.css` e `material-symbols/rounded.css`.
  - `App.vue` mostra la barra in alto con `<h1>Oggi</h1>`.
- [ ] **Step 5: Verifica.**
  - `npm test` → PASS.
  - `npm run build` → nessun errore.
  - `grep -rl "googleapis" dist` → nessun file trovato.
- [ ] **Step 6:** Commit `chore: progetto Vue con i token di DESIGN.md`.

### Task 2: Date ed etichette

**Files:**
- Create: `src/core/dates.ts`
- Test: `tests/core/dates.test.ts`

**Interfaces:**
- Produces:
  - `type DateKey = string`;
  - `toKey(d: Date): DateKey`, `fromKey(k: DateKey): Date`;
  - `addDays(k: DateKey, n: number): DateKey`;
  - `daysBetween(a: DateKey, b: DateKey): number` (vale b − a, in giorni interi);
  - `todayKey(now: Date): DateKey`;
  - `lastThreeDays(today: DateKey): [DateKey, DateKey, DateKey]`;
  - `tabLabel(k, today): string`, `dayTitle(k, today): string`;
  - `shortDate(k, today): string` (entro ±6 giorni `'lun 14'`, altrimenti `'3 mar'`);
  - `type DueTone = 'normal' | 'warn' | 'late'`;
  - `dueInfo(due: DateKey | null, today: DateKey): { text: string; tone: DueTone; icon: 'event' | 'schedule' | 'error' } | null`;
  - `isSoon(due: DateKey | null, today: DateKey): boolean` (entro 7 giorni o già scaduta);
  - `carriedLabel(since: DateKey, day: DateKey): string | null`;
  - `nextMonday(today: DateKey): DateKey`;
  - `backupLabel(lastBackupAt: number | null, now: Date): { text: string; stale: boolean }`.

- [ ] **Step 1: Test che fallisce.**

```ts
import * as d from '../../src/core/dates'
const T = '2026-12-09' // mercoledì
test('scadenze', () => {
  expect(d.dueInfo('2026-12-08', T)).toEqual({ text: 'Scaduta ieri', tone: 'late', icon: 'error' })
  expect(d.dueInfo('2026-12-01', T)?.text).toBe('Scaduta 1 dic')
  expect(d.dueInfo(T, T)).toEqual({ text: 'Scade oggi', tone: 'warn', icon: 'schedule' })
  expect(d.dueInfo('2026-12-10', T)).toEqual({ text: 'Entro domani', tone: 'warn', icon: 'schedule' })
  expect(d.dueInfo('2026-12-11', T)).toEqual({ text: 'Entro ven 11', tone: 'warn', icon: 'schedule' })
  expect(d.dueInfo('2026-12-14', T)).toEqual({ text: 'Entro lun 14', tone: 'normal', icon: 'event' })
  expect(d.dueInfo('2027-03-03', T)?.text).toBe('Entro 3 mar')
  expect(d.dueInfo(null, T)).toBeNull()
})
test('giorni ed etichette', () => {
  expect(d.lastThreeDays(T)).toEqual(['2026-12-07', '2026-12-08', T])
  expect(d.tabLabel('2026-12-07', T)).toBe('Lun 7')
  expect(d.tabLabel(T, T)).toBe('Oggi')
  expect(d.dayTitle('2026-12-08', T)).toBe('Martedì 8')
  expect(d.carriedLabel('2026-12-08', T)).toBe('Da ieri')
  expect(d.carriedLabel('2026-12-06', T)).toBe('Da 3 giorni')
  expect(d.carriedLabel(T, T)).toBeNull()
  expect(d.nextMonday(T)).toBe('2026-12-14')
  expect([d.isSoon('2026-12-16', T), d.isSoon('2026-12-17', T), d.isSoon('2026-12-01', T), d.isSoon(null, T)]).toEqual([true, false, true, false])
})
test('backup', () => {
  const now = new Date(2026, 11, 9, 12)
  expect(d.backupLabel(null, now)).toEqual({ text: 'Nessun backup ancora', stale: true })
  expect(d.backupLabel(+new Date(2026, 11, 6, 20), now)).toEqual({ text: 'Ultimo backup: 3 giorni fa', stale: false })
  expect(d.backupLabel(+new Date(2026, 11, 8, 9), now).text).toBe('Ultimo backup: ieri')
  expect(d.backupLabel(+new Date(2026, 11, 9, 8), now).text).toBe('Ultimo backup: oggi')
  expect(d.backupLabel(+new Date(2026, 10, 24), now).stale).toBe(true)
})
test('ora legale (Review Focus 1)', () => {
  expect(d.daysBetween('2026-03-28', '2026-03-30')).toBe(2)
  expect(d.toKey(new Date(2026, 2, 29, 0, 30))).toBe('2026-03-29')
  expect(d.addDays('2026-03-28', 1)).toBe('2026-03-29')
})
```

- [ ] **Step 2:** `npx vitest run tests/core/dates.test.ts` → FAIL ("Failed to resolve import").
- [ ] **Step 3: Implementa `src/core/dates.ts`.**
  - Usa liste fisse per i nomi italiani dei giorni (`dom lun mar mer gio ven sab` e `Domenica`…`Sabato`) e dei mesi (`gen`…`dic`). Niente `Intl`, così i testi sono esatti.
  - `daysBetween` confronta `Date.UTC(y, m-1, d)` dei due giorni, così il cambio d'ora non sposta i conti.
  - `backupLabel` conta i giorni di calendario tra le due date. È "stale" sopra i 14 giorni o se non c'è nessun backup.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat(core): date ed etichette in italiano`.

### Task 3: Modello e database

**Files:**
- Create: `src/core/model.ts`, `src/db/schema.ts`, `src/db/repo.ts`
- Test: `tests/db/repo-basics.test.ts`

**Interfaces:**
- Produces (`model.ts`):
  - `Category { id; name; colorIndex: 1|2|3|4|5|6|7|8; order: number; createdAt; updatedAt; deletedAt: number | null }`;
  - `Task { id; title; categoryId: string | null; due: DateKey | null; location: 'day' | 'later'; createdAt; updatedAt; deletedAt }`;
  - `Entry { id; taskId; date: DateKey; position: number; done: boolean; doneAt: number | null; since: DateKey; createdAt; updatedAt; deletedAt }`;
  - `Note { id; text; createdAt; updatedAt; deletedAt }`;
  - `Setting { key: 'lastRolloverDate' | 'lastBackupAt' | 'archiveAutoClean'; value: unknown }`;
  - `EntryView = Entry & { task: Task; category: Category | null; carriedForward: boolean }`;
  - `type Undo = () => Promise<void>`.
- Produces (`schema.ts`): `class SessionDb extends Dexie`, con le tabelle `categories`, `tasks`, `entries`, `notes`, `settings`. Versione 1, indici:

  ```
  categories: 'id, order'
  tasks: 'id, location, categoryId'
  entries: 'id, date, taskId'
  notes: 'id, createdAt'
  settings: 'key'
  ```

- Produces (`repo.ts`): `createRepo(db: SessionDb, clock: () => Date): Repo`, con questi metodi:
  - `today(): DateKey`;
  - `ensureDefaults(): Promise<void>`;
  - `categories(): Promise<Category[]>` (non eliminate, per `order`);
  - `addTask(input: { title: string; categoryId: string | null; due: DateKey | null }, where: { day: DateKey } | 'later'): Promise<Task>`;
  - `updateTask(id, patch: Partial<Pick<Task, 'title' | 'categoryId' | 'due'>>): Promise<void>`;
  - `dayEntries(date): Promise<EntryView[]>`: prima le non fatte per `position`, poi le fatte per `doneAt` decrescente;
  - `laterTasks(): Promise<Task[]>`;
  - `getSetting<T>(key, fallback: T): Promise<T>`, `setSetting(key, value): Promise<void>`.

- [ ] **Step 1: Test che fallisce.**

```ts
import { SessionDb } from '../../src/db/schema'
import { createRepo, type Repo } from '../../src/db/repo'
let repo: Repo
beforeEach(async () => {
  repo = createRepo(new SessionDb('t-' + crypto.randomUUID()), () => new Date(2026, 11, 9, 10))
  await repo.ensureDefaults()
})
test('categorie predefinite, una volta sola', async () => {
  await repo.ensureDefaults()
  expect((await repo.categories()).map(c => [c.name, c.colorIndex])).toEqual([['Studio', 1], ['Progetti', 2], ['Distrazioni', 3]])
})
test('nuove task in fondo alle non fatte del giorno', async () => {
  const a = await repo.addTask({ title: 'A', categoryId: null, due: null }, { day: '2026-12-09' })
  await repo.addTask({ title: 'B', categoryId: null, due: null }, { day: '2026-12-09' })
  const v = await repo.dayEntries('2026-12-09')
  expect(v.map(e => e.task.title)).toEqual(['A', 'B'])
  expect(v[0]).toMatchObject({ done: false, since: '2026-12-09', carriedForward: false })
  expect(a.id).toMatch(/^[0-9a-f-]{36}$/)
})
test('Più avanti non crea voci del giorno', async () => {
  const t = await repo.addTask({ title: 'Tesina', categoryId: null, due: '2027-03-03' }, 'later')
  expect((await repo.laterTasks()).map(x => x.id)).toEqual([t.id])
  expect(await repo.dayEntries('2026-12-09')).toEqual([])
})
```

- [ ] **Step 2:** `npx vitest run tests/db/repo-basics.test.ts` → FAIL.
- [ ] **Step 3: Implementa i tre file.**
  - Ogni scrittura imposta `updatedAt` = `clock()`.
  - `carriedForward` è vero se la stessa task ha una voce non eliminata in una data successiva.
  - Le letture escludono i record con `deletedAt`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat(db): modello, schema Dexie e repository di base`.

### Task 4: Riporto al giorno dopo

**Files:**
- Create: `src/core/rollover.ts`
- Modify: `src/db/repo.ts`
- Test: `tests/core/rollover.test.ts`, `tests/db/rollover.test.ts`

**Interfaces:**
- Consumes: `Entry`, `Repo` (Task 3), `daysBetween`, `carriedLabel` (Task 2).
- Produces:
  - `planRollover(lastDayOpen: Entry[], todayEntries: Entry[], liveDayTaskIds: ReadonlySet<string>): Array<{ taskId: string; since: DateKey }>`;
  - `repo.runRollover(): Promise<number>`, che restituisce quante voci ha creato.

- [ ] **Step 1: Test che falliscono.**

```ts
// tests/core/rollover.test.ts
const e = (taskId: string, position: number, done = false, since = '2026-12-08') => ({ taskId, position, done, since } as Entry)
test('porta le non fatte nell\'ordine, salta fatte, spostate, eliminate e già presenti', () => {
  const plan = planRollover([e('c', 2), e('a', 0), e('b', 1, true), e('x', 3), e('d', 4)], [e('d', 0)], new Set(['a', 'c', 'd']))
  expect(plan).toEqual([{ taskId: 'a', since: '2026-12-08' }, { taskId: 'c', since: '2026-12-08' }])
})
```

```ts
// tests/db/rollover.test.ts — orologio fermo al 2026-12-09 come in Task 3
test('riporta da ieri, prima delle task già create oggi, e non lo rifà', async () => {
  // ieri: A (da fare), B (fatta), C (da fare, since 2026-12-06); oggi: N creata prima del riporto
  // dopo runRollover(): oggi = [A, C, N], C.since === '2026-12-06'
  expect(await repo.runRollover()).toBe(2)
  expect((await repo.dayEntries('2026-12-09')).map(v => v.task.title)).toEqual(['A', 'C', 'N'])
  expect(await repo.runRollover()).toBe(0)
  expect((await repo.dayEntries('2026-12-08')).find(v => v.task.title === 'A')?.carriedForward).toBe(true)
})
test('dopo settimane di assenza arriva dritto a oggi (Review Focus 2)', async () => {
  // una sola voce da fare il 2026-10-30
  await repo.runRollover()
  const [v] = await repo.dayEntries('2026-12-09')
  expect(carriedLabel(v.since, '2026-12-09')).toBe('Da 40 giorni')
  expect(await repo.dayEntries('2026-11-15')).toEqual([])
})
```

- [ ] **Step 2:** `npx vitest run tests/core/rollover.test.ts tests/db/rollover.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - `planRollover` ordina per `position`.
  - `runRollover` lavora in una sola transazione Dexie:
    - esce subito se `lastRolloverDate === today`;
    - "ultimo giorno" = data massima `< today` tra le voci non eliminate;
    - le task "vive" sono quelle con `location === 'day'` e non eliminate;
    - crea le voci riportate in cima (`position` 0…n−1), sposta di n le voci già presenti oggi;
    - salva `lastRolloverDate`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat: riporto delle task non fatte`.

### Task 5: Azioni sulle task e sulle categorie

**Files:**
- Create: `src/core/later.ts`
- Modify: `src/db/repo.ts`
- Test: `tests/db/actions.test.ts`, `tests/core/later.test.ts`

**Interfaces:**
- Produces, sul repository:
  - `setDone(entryId: string, done: boolean): Promise<Undo>`;
  - `reorder(date: DateKey, entryId: string, toIndex: number): Promise<void>`, dove `toIndex` è la posizione tra le non fatte;
  - `moveToLater(taskId, fromDate): Promise<Undo>`;
  - `bringToday(taskId): Promise<Undo>`;
  - `deleteTask(taskId, fromDate: DateKey | null): Promise<Undo>`;
  - `addCategory(name): Promise<Category>`;
  - `renameCategory(id, name)`, `setCategoryColor(id, colorIndex)`;
  - `deleteCategory(id): Promise<void>`.
- Produces, in `later.ts`: `groupLater(tasks: Task[], cats: Category[]): Array<{ category: Category | null; label: string; tasks: Task[] }>`. I gruppi seguono `order` delle categorie, con "Senza categoria" per ultimo; dentro ogni gruppo, scadenza più vicina in alto e task senza scadenza in fondo.

- [ ] **Step 1: Test che falliscono** (orologio fermo al 2026-12-09).
  - `setDone(A, true)`:
    - A diventa la prima delle fatte, `doneAt` impostato;
    - `undo()` la rimette da fare nella posizione di prima.
  - `setDone(A, false)` su una fatta: A torna in fondo alle non fatte.
  - **Regola del giorno passato:** A è da fare il 2026-12-08 ed è riportata il 2026-12-09.
    - `setDone(A@08, true)`: la voce del 09 risulta eliminata (`deletedAt` impostato);
    - `undo()` ripristina entrambe.
  - `reorder('2026-12-09', C, 0)` su `[A, B, C]` dà `[C, A, B]`, con `position` 0, 1, 2.
  - `moveToLater(B, '2026-12-09')`:
    - B ha `location: 'later'` e nessuna voce da fare dal 09 in poi;
    - le fatte dei giorni passati restano;
    - `undo()` ripristina.
  - `bringToday(T)`:
    - T ha `location: 'day'`, in fondo alle non fatte di oggi, `since: '2026-12-09'`;
    - `undo()` ripristina.
  - `deleteTask(A, '2026-12-09')`: `task.deletedAt` impostato, voci da fare tolte. `undo()` ripristina.
  - `addCategory('Sport')` ha `colorIndex` 4: è il primo colore libero; se tutti gli 8 colori sono in uso si riparte dal ciclo `(n % 8) + 1`.
  - **Review Focus 5:**

    ```ts
    await repo.deleteCategory(studio.id)
    const t = (await repo.laterTasks()).find(x => x.title === 'Tesina')!
    expect(t.categoryId).toBeNull()
    expect(groupLater(await repo.laterTasks(), await repo.categories()).at(-1)!.label).toBe('Senza categoria')
    ```

  - `groupLater`: con le scadenze `'2027-05-20'`, `null`, `'2027-03-03'` l'ordine diventa `['2027-03-03', '2027-05-20', null]`.
- [ ] **Step 2:** `npx vitest run tests/db/actions.test.ts tests/core/later.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - Ogni azione gira in una transazione Dexie.
  - L'undo rimette i record com'erano: tiene una copia prima di scrivere.
  - Le eliminazioni della stessa azione hanno lo stesso `deletedAt`, così il Cestino (Task 6) le ripristina insieme.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat: azioni su task e categorie con annulla`.

### Task 6: Archivio e Cestino

**Files:**
- Modify: `src/db/repo.ts`
- Test: `tests/db/trash.test.ts`

**Interfaces:**
- Produces:
  - `type TrashItem = { kind: 'task' | 'note' | 'day'; id: string; label: string; deletedAt: number }`, dove `id` è la data per `kind: 'day'`;
  - `archiveDays(): Promise<DateKey[]>`: date più vecchie dei 3 tab con almeno una voce, dalla più recente;
  - `trash(): Promise<TrashItem[]>`, dal più recente;
  - `restore(item: TrashItem): Promise<void>`;
  - `deleteForever(item: TrashItem): Promise<void>`;
  - `purgeTrash(): Promise<number>`;
  - `applyArchiveAutoClean(): Promise<number>`, legge `archiveAutoClean: 'off' | '1m' | '3m' | '1y'` (predefinito `'off'`). La soglia è la stessa data 1, 3 o 12 mesi prima di oggi;
  - note: `notes(): Promise<Note[]>` (dalla più recente), `addNote(text): Promise<Note>`, `updateNote(id, text): Promise<void>`, `deleteNote(id): Promise<Undo>`.

- [ ] **Step 1: Test che falliscono** (oggi 2026-12-09).
  - `archiveDays()` con voci il 01, 05 e 07 dicembre → `['2026-12-05', '2026-12-01']`.
  - `trash()` elenca una task e una nota eliminate, dalla più recente; `label` = titolo, o le prime 40 lettere della nota.
  - `restore` di una task rimette la task e le voci eliminate con lo stesso `deletedAt`.
  - `purgeTrash()` cancella davvero un elemento eliminato 31 giorni fa e tiene quello di 29 giorni fa.
  - Con `archiveAutoClean` = `'1m'`, `applyArchiveAutoClean()` manda nel Cestino come `kind: 'day'` le giornate prima del 2026-11-09; `label` = `'Giornata di sabato 7 novembre'`.
  - Con `'off'` restituisce 0.
- [ ] **Step 2:** `npx vitest run tests/db/trash.test.ts` → FAIL.
- [ ] **Step 3: Implementa.** "Più di 30 giorni" si misura in millisecondi da `clock()`; i giorni si confrontano come `DateKey`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat: archivio e cestino`.

### Task 7: Export e import

**Files:**
- Create: `src/core/export/backup.ts`, `src/core/export/csv.ts`, `src/core/export/pdf.ts`
- Modify: `src/db/repo.ts`
- Test: `tests/core/export.test.ts`, `tests/db/backup.test.ts`

**Interfaces:**
- Produces:
  - `type BackupData = { app: 'SessionTracker'; schemaVersion: 1; exportedAt: number; categories; tasks; entries; notes; settings }`;
  - `toJson(data): string`;
  - `parseBackup(text: string): BackupData`, che lancia `BackupError` (con `message`);
  - `toCsv(data, today: DateKey): string`;
  - `buildPdf(data, today: DateKey): Promise<Blob>`;
  - sul repository: `exportData(): Promise<BackupData>` (tutto, eliminati compresi), `importData(data): Promise<void>` (sostituisce tutto in una transazione), `markBackup(): Promise<void>` (salva `lastBackupAt`).
- Testi esatti degli errori di import:
  - "Il file è danneggiato.";
  - "Questo file non è un backup di SessionTracker.";
  - "Questo backup viene da una versione più nuova dell'app.".
- Formato del CSV:
  - intestazione `Giorno;Task;Categoria;Scadenza;Stato`;
  - prima le voci per giorno, dalla più recente, con Stato `fatta` o `da fare`;
  - poi le task di Più avanti con Giorno = `Più avanti`;
  - niente record eliminati.
- Contenuto del PDF: sezioni "Giornate", "Più avanti", "Note", senza eliminati.

- [ ] **Step 1: Test che falliscono.**

```ts
test('backup: andata e ritorno', async () => {
  const data = await repoA.exportData()
  await repoB.importData(parseBackup(toJson(data)))
  expect({ ...(await repoB.exportData()), exportedAt: 0 }).toEqual({ ...data, exportedAt: 0 })
})
test('file sbagliati rifiutati, dati intatti (Review Focus 3)', async () => {
  expect(() => parseBackup('{')).toThrow('Il file è danneggiato.')
  expect(() => parseBackup('{"app":"Altro"}')).toThrow('Questo file non è un backup di SessionTracker.')
  expect(() => parseBackup(JSON.stringify({ app: 'SessionTracker', schemaVersion: 2 }))).toThrow('più nuova')
  expect((await repoA.exportData()).tasks.length).toBe(before)
})
test('CSV con caratteri difficili (Review Focus 4)', () => {
  const csv = toCsv(withTitle('Relazione; "finale"\nparte 2 🎯'), '2026-12-09')
  expect(csv.startsWith('﻿Giorno;Task;Categoria;Scadenza;Stato\r\n')).toBe(true)
  expect(csv).toContain('"Relazione; ""finale""\nparte 2 🎯"')
})
test('PDF valido anche con emoji', async () => {
  const blob = await buildPdf(withTitle('Gioco 🎮'), '2026-12-09')
  expect(new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 4))).toBe('%PDF')
})
```

- [ ] **Step 2:** `npx vitest run tests/core/export.test.ts tests/db/backup.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - Installa `jspdf jspdf-autotable`.
  - Nel PDF i caratteri fuori dalla codifica dei font standard (per esempio le emoji) diventano `?` prima di scrivere.
  - Il CSV mette tra virgolette i campi che contengono `;`, `"` o un a capo, raddoppiando le virgolette interne.
  - `parseBackup` controlla, in quest'ordine: JSON valido, `app`, `schemaVersion`, presenza degli array.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat: export PDF, CSV, JSON e import`.

### Task 8: Guscio: livelli, menù, snackbar, avvio

**Files:**
- Create:
  - `src/ui/repo.ts`, `src/ui/useLiveQuery.ts`, `src/ui/layers.ts`, `src/ui/snackbar.ts`, `src/ui/bootstrap.ts`;
  - `src/ui/components/TopBar.vue`, `NavDrawer.vue`, `Snackbar.vue`, `Fab.vue`;
  - `src/platform/backButton.ts`, `src/platform/storage.ts`;
  - `tests/fixtures/sample.ts`: `loadSample(repo: Repo): Promise<void>` ricrea i dati di `seed()` di `mockup/index.html` (oggi 2026-12-09). I test UI dei Task 8–13 partono da qui.
- Modify: `src/App.vue`, `src/main.ts`
- Test: `tests/ui/shell.test.ts`, `tests/ui/bootstrap.test.ts`

**Interfaces:**
- Produces:
  - `RepoKey: InjectionKey<Repo>` e `useRepo(): Repo`;
  - `useLiveQuery<T>(query: () => Promise<T>, initial: T): Ref<T>` (Dexie `liveQuery`, si disiscrive all'unmount);
  - `type LayerName = 'drawer' | 'sheet' | 'dialog' | 'later' | 'notes' | 'archive' | 'export' | 'settings' | 'trash'`;
  - `useLayers(): { stack: Readonly<Ref<LayerName[]>>; open(n: LayerName): void; close(): void; isOpen(n: LayerName): boolean }`;
  - `useSnackbar(): { show(text: string, undo?: Undo): void }`, che sparisce dopo 4500 ms;
  - `onBack(handler: () => boolean): () => void`:
    - su Android usa `App.addListener('backButton')`;
    - sul web usa Escape e il tasto Indietro del browser, tramite `history`;
    - quando nessun livello è aperto chiama `App.minimizeApp()` (Android);
  - `requestPersistence(): Promise<boolean>` (`navigator.storage.persist`);
  - `bootstrap(repo: Repo): Promise<void>`, che chiama in quest'ordine `ensureDefaults`, `purgeTrash`, `applyArchiveAutoClean`, `runRollover`.

- [ ] **Step 1: Test che falliscono.**
  - **Menù:**
    - si apre col pulsante menù e si chiude col velo grigio (scrim) e con Indietro;
    - voci nell'ordine `['Giornata', 'Più avanti', 'Note', 'Archivio', 'Esporta', 'Impostazioni']`;
    - sotto Esporta, il testo di `backupLabel`.
  - **Livelli:** con menù e pannello aperti, Indietro chiude solo il pannello.
  - **Pallino:** visibile sul pulsante menù e su "Più avanti" se una task di Più avanti ha `isSoon` vero, nascosto altrimenti.
  - **Snackbar:** `show('Task eliminata', undo)` mostra il testo; "Annulla" chiama `undo` e chiude.
  - **Avvio:** `bootstrap` chiama i 4 metodi nell'ordine scritto sopra (repository finto con `vi.fn`).
- [ ] **Step 2:** `npx vitest run tests/ui/shell.test.ts tests/ui/bootstrap.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - Installa `@capacitor/core @capacitor/app` (servono a `onBack` e, nel Task 9, all'evento `resume`).
  - Porta markup e stile di topbar, drawer, scrim, snackbar e FAB dal mockup.
  - `main.ts` chiama `requestPersistence()` e `bootstrap(repo)`, poi monta l'app.
  - Il FAB sale di 48 px quando c'è la snackbar.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat(ui): guscio, menù, livelli e snackbar`.

### Task 9: Schermata Giornata

**Files:**
- Create:
  - `src/ui/screens/DayScreen.vue`;
  - `src/ui/components/DayTabs.vue`, `TaskRow.vue`, `TaskList.vue`, `EmptyState.vue`;
  - `src/ui/useDaySwipe.ts`, `src/ui/useDayClock.ts`.
- Test: `tests/ui/day.test.ts`

**Interfaces:**
- Consumes: `dayEntries`, `setDone`, `reorder`, `runRollover`, `today` (Task 3–5); `dates.ts`; `useLiveQuery`, `useSnackbar` (Task 8).
- Produces:
  - `useDaySwipe(el: Ref<HTMLElement | undefined>, onSwipe: (dir: 1 | -1) => void)`: soglia 56 px, orizzontale se |dx| > 1,2·|dy|;
  - `useDayClock(): Ref<DateKey>`: si aggiorna a mezzanotte, a `visibilitychange` e all'evento Capacitor `resume`, e a ogni cambio chiama `runRollover()`.

- [ ] **Step 1: Test che falliscono** (dati di esempio come nel mockup, oggi 2026-12-09).
  - **Tab:**
    - etichette `['Lun 7', 'Mar 8', 'Oggi']`, Oggi selezionata;
    - tocco su "Mar 8" → `h1` = 'Martedì 8';
    - scorrendo a destra con eventi pointer da Oggi si passa a 'Martedì 8';
    - scorrendo a sinistra da Oggi non succede nulla.
  - **Righe:**
    - "Relazione di laboratorio" mostra 'Scaduta ieri' con classe `late` e 'Da ieri';
    - "Esercizi di matematica p. 112" mostra 'Entro domani' con classe `warn`.
  - **Spunta:** la riga passa nella lista "Completate"; l'intestazione diventa 'Completate (3)'; il titolo è barrato.
  - **Giorno passato:** "Mar 8" mostra 'Riportata' sulle task da fare.
  - **Stati vuoti, testi esatti:**
    - oggi vuoto: 'Niente da fare per oggi' / 'Tocca + per aggiungere una task. Quelle che non finisci passano da sole al giorno dopo.';
    - giorno passato vuoto: 'Nessuna task in questa giornata' / 'Se quel giorno hai fatto qualcosa senza segnarlo, aggiungilo con +.';
    - tutto fatto: 'Hai finito tutto per oggi.' (giorni passati: 'Tutto fatto in questa giornata.').
  - "Completate (N)" è aperta all'inizio e si chiude con un tocco.
- [ ] **Step 2:** `npx vitest run tests/ui/day.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - **Struttura:** porta struttura e CSS di riga, tab, sezione Completate e stati vuoti dal mockup.
  - **Riordino:** `vue-draggable-plus` con `delay: 450`, `animation: 200`, `filter: '.check'`; a fine trascinamento chiama `reorder`.
  - **Spunta:** `<TransitionGroup>` con `.row-move { transition: transform 260ms var(--ease-emph) }`; barratura animata come nel mockup.
  - **Cambio giorno:** il giorno nuovo si disegna subito e poi entra scivolando di 32 px in 220 ms, senza fase di uscita.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5: Verifica a mano.**
  - Lancia `npm run dev` e apri l'URL stampato.
  - Tieni premuta una task per 0,5 s e trascinala: l'ordine cambia e resta dopo aver ricaricato la pagina.
  - Scorrendo di lato cambia giorno.
- [ ] **Step 6:** Commit `feat(ui): schermata giornata`.

### Task 10: Pannello della task e selettore di data

**Files:**
- Create: `src/ui/components/BottomSheet.vue`, `TaskSheet.vue`, `CategoryChips.vue`, `DueChips.vue`, `DatePickerDialog.vue`
- Test: `tests/ui/sheet.test.ts`

**Interfaces:**
- Consumes: `addTask`, `updateTask`, `addCategory`, `moveToLater`, `bringToday`, `deleteTask`, `categories` (Task 3–5); `nextMonday`, `shortDate` (Task 2); `useLayers`, `useSnackbar` (Task 8).
- Produces:
  - `<TaskSheet :mode="'new' | 'edit'" :dest="'day' | 'later'" :date="DateKey" :task-id="string | null" @close />`;
  - `<DatePickerDialog :model-value="DateKey | null" :today="DateKey" @update:model-value />`.
- Testi esatti:
  - **Titoli del pannello:** 'Nuova task', 'Nuova task per martedì 8', 'Nuova task in Più avanti', 'Modifica task'.
  - **Campi:** etichetta 'Titolo'; sezioni 'Categoria' e 'Scadenza'.
  - **Nuova categoria:** chip 'Nuova' → campo 'Nome della categoria' con pulsante 'Aggiungi'.
  - **Scadenza:** chip 'Domani', 'Lun 14' (prossimo lunedì), 'Scegli data'; dopo una scelta personalizzata 'Entro 18 dic'.
  - **Pulsanti:** 'Annulla', 'Salva'.
  - **Azioni in modifica:**
    - da Giornata: 'Rimanda a Più avanti', 'Elimina';
    - da Più avanti: 'Porta in oggi', 'Elimina'.
  - **Snackbar:** 'Task eliminata', 'Spostata in Più avanti', 'Portata in oggi', sempre con 'Annulla'.
  - **Selettore di data:** intestazione 'Scegli la scadenza'; settimana da lunedì `L M M G V S D`; giorni prima di oggi disabilitati; OK disabilitato finché non scegli una data.

- [ ] **Step 1: Test che falliscono.**
  - 'Salva' è disabilitato col titolo vuoto e si abilita scrivendo; Invio salva.
  - Salvare con la categoria Progetti e 'Domani' crea la task con `categoryId` di Progetti e `due: '2026-12-10'`.
  - 'Nuova' → 'Sport' → 'Aggiungi' crea la categoria con colore 4 e la seleziona.
  - Il selettore disabilita il 2026-12-08 e abilita il 2026-12-18; OK mostra il chip 'Entro 18 dic'.
  - 'Elimina' mostra la snackbar 'Task eliminata'; 'Annulla' riporta la task nella lista.
- [ ] **Step 2:** `npx vitest run tests/ui/sheet.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - Porta markup e CSS di pannello, campo, chip, azioni e selettore di data dal mockup.
  - Il pannello è un livello `'sheet'` e il selettore un livello `'dialog'`, così Indietro li chiude nell'ordine giusto.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat(ui): pannello task e selettore di data`.

### Task 11: Più avanti

**Files:**
- Create: `src/ui/screens/LaterScreen.vue`
- Test: `tests/ui/later.test.ts`

**Interfaces:**
- Consumes: `laterTasks`, `categories`, `bringToday` (Task 3–5); `groupLater` (Task 5); `TaskSheet` (Task 10).
- Testi esatti:
  - pulsante indietro 'Indietro';
  - riga: pulsante tonale 'In oggi', con aria-label 'Porta in oggi: <titolo>';
  - FAB 'Nuova task in Più avanti';
  - senza scadenza 'Senza scadenza';
  - stato vuoto 'Niente in programma' / 'Qui stanno le cose da fare più avanti, divise per categoria. Quando è il momento, le porti in oggi.'.
- Le scadenze usano `dueInfo`, quindi `warn` solo entro 2 giorni.

- [ ] **Step 1: Test che falliscono.**
  - Gruppi 'Studio 3', 'Progetti 2', 'Distrazioni 2' con i titoli ordinati come in `groupLater`.
  - 'Entro dom 13' senza la classe `warn`.
  - 'In oggi' toglie la task da qui e la mette in fondo alle non fatte di oggi, con snackbar 'Portata in oggi'; 'Annulla' la riporta.
  - Toccando una riga si apre 'Modifica task' con 'Porta in oggi'.
  - Lo stato vuoto mostra i testi esatti.
- [ ] **Step 2:** `npx vitest run tests/ui/later.test.ts` → FAIL.
- [ ] **Step 3: Implementa** portando dal mockup la schermata, l'intestazione dei gruppi e il pulsante tonale. L'apertura è un livello `'later'`: la schermata entra da destra (32 px, 260 ms).
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat(ui): Più avanti`.

### Task 12: Note e Archivio

**Files:**
- Create: `src/ui/screens/NotesScreen.vue`, `ArchiveScreen.vue`
- Test: `tests/ui/notes-archive.test.ts`

**Interfaces:**
- Consumes: `notes`, `addNote`, `updateNote`, `deleteNote`, `archiveDays`, `dayEntries` (Task 3 e 6).

**Testi esatti:**
- **Note:**
  - titolo 'Note'; FAB 'Nuova nota'; ogni nota con la sua data ('mer 9 dic'), la più recente in alto;
  - si modifica in un pannello con il campo 'Nota';
  - eliminando compare la snackbar 'Nota eliminata' con 'Annulla';
  - vuoto: 'Nessuna nota' / 'Scrivi qui brevi osservazioni: restano solo sul telefono.'.
- **Archivio:**
  - titolo 'Archivio'; ogni riga 'Sabato 5 dicembre' con '3 fatte, 1 non fatta';
  - toccandola si apre la giornata in sola lettura, senza caselle attive;
  - vuoto: 'Archivio vuoto' / 'Qui finiscono le giornate più vecchie di quelle nelle tab.'.

- [ ] **Step 1: Test che falliscono.**
  - Una nota creata compare in alto con la data.
  - Una nota eliminata va nel Cestino e 'Annulla' la riporta.
  - L'archivio elenca i giorni di `archiveDays()` con i conteggi.
  - La giornata archiviata non ha checkbox abilitate.
- [ ] **Step 2:** `npx vitest run tests/ui/notes-archive.test.ts` → FAIL.
- [ ] **Step 3: Implementa** con le stesse liste e gli stessi stati vuoti della Giornata.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat(ui): note e archivio`.

### Task 13: Impostazioni, Cestino, Esporta

**Files:**
- Create: `src/ui/screens/SettingsScreen.vue`, `TrashScreen.vue`, `ExportScreen.vue`, `src/ui/components/ConfirmDialog.vue`, `src/platform/files.ts`
- Test: `tests/ui/settings-export.test.ts`, `tests/platform/files.test.ts`

**Interfaces:**
- Consumes:
  - dal repository: categorie (Task 5), Cestino (Task 6), `exportData`, `importData`, `markBackup` (Task 7);
  - da Task 7: `toJson`, `toCsv`, `buildPdf`, `parseBackup`.
- Produces: `saveAndShare(fileName: string, mime: string, data: string | Blob): Promise<void>`.
  - Sul web scarica il file tramite un link con `download`.
  - Su Android: `Filesystem.writeFile` in `Directory.Cache` (in base64 per i Blob), poi `Share.share({ files: [uri] })`.

**Testi esatti:**
- **Impostazioni:** sezioni 'Categorie', 'Cestino', 'Importa backup', 'Pulizia automatica dell'Archivio', 'Informazioni'.
  - Elimina categoria: 'Eliminare la categoria «Studio»? Le sue task restano, senza categoria.', con 'Annulla' / 'Elimina'.
  - Pulizia automatica: 'Mai' (predefinito), 'Dopo 1 mese', 'Dopo 3 mesi', 'Dopo 1 anno'.
  - Import: 'Sostituire tutti i dati con quelli del backup del 9 dicembre 2026?', con 'Annulla' / 'Sostituisci'. In caso di errore compare il messaggio di `BackupError` in una snackbar.
- **Cestino:**
  - nota in testa 'Gli elementi vengono eliminati per sempre dopo 30 giorni.';
  - azioni 'Ripristina' ed 'Elimina per sempre', con la conferma 'Eliminare per sempre? Non si può annullare.'.
- **Esporta:**
  - voci 'PDF', 'CSV (Excel, Fogli Google)', 'Backup completo (JSON)';
  - nomi dei file `sessiontracker-2026-12-09.pdf`, `.csv`, `.json`;
  - dopo il JSON, `markBackup()`.

- [ ] **Step 1: Test che falliscono.**
  - Rinominare e cambiare colore si vede subito nelle chip del pannello.
  - Eliminare una categoria chiede conferma, poi le task restano senza categoria.
  - L'import di un file valido sostituisce i dati.
  - L'import di `'{'` mostra 'Il file è danneggiato.' e non cambia nulla.
  - Export JSON chiama `saveAndShare('sessiontracker-2026-12-09.json', 'application/json', …)` e aggiorna 'Ultimo backup: oggi' nel menù.
  - Il Cestino ripristina ed elimina per sempre.
  - `saveAndShare` sul web crea un link con `download="sessiontracker-2026-12-09.csv"`.
  - `saveAndShare` su Android (con `Capacitor.isNativePlatform()` finto a `true` e `@capacitor/filesystem` / `@capacitor/share` finti con `vi.mock`) chiama `writeFile` con `directory: 'CACHE'` e poi `share` con l'URI restituito.
- [ ] **Step 2:** `npx vitest run tests/ui/settings-export.test.ts tests/platform/files.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - Installa `@capacitor/filesystem @capacitor/share`.
  - Ogni schermata è un livello con barra in alto e freccia indietro, come Più avanti.
  - L'import usa `<input type="file" accept="application/json">`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** Commit `feat(ui): impostazioni, cestino, esporta`.

### Task 14: Android con Capacitor

**Prerequisito, a cura dell'utente:** installare Android Studio (con JDK e SDK) e collegare il telefono con il debug USB attivo.

**Files:**
- Create: `capacitor.config.ts`, `src/platform/textZoom.ts`, `android/` (generata)
- Modify: `android/app/src/main/AndroidManifest.xml`, `src/main.ts`
- Test: `tests/platform/textZoom.test.ts`

**Interfaces:**
- Produces: `applySystemTextZoom(): Promise<void>`. Su Android legge `TextZoom.getPreferred()` e lo applica con `TextZoom.set()`, così il testo segue la dimensione del carattere del telefono, come chiede il brief. Sul web non fa nulla.

- [ ] **Step 1: Test che fallisce.** Con `Capacitor.isNativePlatform()` finto a `true` e `@capacitor/text-zoom` finto (`getPreferred` → `{ value: 1.3 }`), `applySystemTextZoom()` chiama `set({ value: 1.3 })`. Sul web non lo chiama.
- [ ] **Step 2:** `npx vitest run tests/platform/textZoom.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - Installa `@capacitor/cli @capacitor/android @capacitor/text-zoom`.
  - Scrivi `textZoom.ts` e chiamalo in `main.ts` prima di montare l'app.
  - Esegui `npx cap init SessionTracker com.sessiontracker.app --web-dir dist`, poi `npm run build`, `npx cap add android`, `npx cap sync`.
- [ ] **Step 4: Configura il manifest.** Nel tag `<application>` imposta `android:allowBackup="false"` e togli `android:fullBackupContent` e `android:dataExtractionRules`. Da Android 12 il trasferimento diretto a un nuovo telefono resta possibile.
- [ ] **Step 5: Verifica.**
  - `npm test` → tutti PASS.
  - `grep -n 'allowBackup' android/app/src/main/AndroidManifest.xml` → `android:allowBackup="false"`.
  - `cd android && ./gradlew assembleDebug` → `BUILD SUCCESSFUL` e il file `android/app/build/outputs/apk/debug/app-debug.apk`.
- [ ] **Step 6: Verifica sul telefono.** Installa con `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`, poi controlla:
  - in modalità aereo tutto funziona;
  - Indietro chiude pannello, poi menù, poi esce;
  - Esporta apre il menù Condividi di Android;
  - nessun contenuto finisce sotto la barra di stato o la barra di navigazione (Android 15 disegna fino ai bordi): se succede, applica gli inset con `env(safe-area-inset-*)` o con l'opzione di Capacitor per i margini;
  - con il carattere al 130% il testo si ingrandisce e nessun testo viene tagliato;
  - il tema scuro segue il telefono.
- [ ] **Step 7:** Commit `feat: app Android con Capacitor`.

### Task 15: Colore dinamico (Material You)

**Files:**
- Create:
  - `android/app/src/main/java/com/sessiontracker/app/DynamicColorPlugin.java`;
  - `src/platform/dynamicColor.ts`;
  - `src/core/theme.ts`.
- Modify: `android/app/src/main/java/com/sessiontracker/app/MainActivity.java`
- Test: `tests/core/theme.test.ts`

**Interfaces:**
- Produces:
  - `schemeToCssVars(seedHex: string, dark: boolean): Record<string, string>`, con le chiavi `--primary`, `--on-primary`, `--primary-container`, `--on-primary-container`, `--secondary-container`, `--on-secondary-container`, `--surface`, `--on-surface`, `--on-surface-variant`, `--surface-c-low`, `--surface-c`, `--surface-c-high`, `--surface-c-highest`, `--outline`, `--outline-variant`, `--inverse-surface`, `--inverse-on-surface`, `--inverse-primary`;
  - `applyDynamicColor(): Promise<boolean>`. Su Android 12+ legge il colore dal plugin `DynamicColor.getSeed()` e scrive le variabili su `<html>`. Altrove restituisce `false` e restano i colori di base.
- I colori di categoria, `--warn` ed `--error` non cambiano.

- [ ] **Step 1: Test che fallisce.**

```ts
test('schema dal colore del telefono', () => {
  const light = schemeToCssVars('#3F6E4E', false), dark = schemeToCssVars('#3F6E4E', true)
  expect(Object.keys(light)).toHaveLength(18)
  for (const v of Object.values(light)) expect(v).toMatch(/^#[0-9a-f]{6}$/i)
  expect(light['--primary']).not.toBe(dark['--primary'])
})
```

- [ ] **Step 2:** `npx vitest run tests/core/theme.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
  - `theme.ts` usa `@material/material-color-utilities`: `SchemeTonalSpot` più `MaterialDynamicColors.*.getArgb`.
  - Il plugin Java restituisce `system_accent1_500` come `#RRGGBB` su API ≥ 31, altrimenti `null`; si registra in `MainActivity` con `registerPlugin(DynamicColorPlugin.class)` prima di `super.onCreate`.
  - `main.ts` chiama `applyDynamicColor()` prima di montare l'app.
- [ ] **Step 4: Verifica.**
  - Stesso comando → PASS.
  - Sul telefono, cambiando lo sfondo e riaprendo l'app, cambiano i colori della barra e del FAB; le categorie restano uguali.
- [ ] **Step 5:** Commit `feat: colore dinamico di Android`.

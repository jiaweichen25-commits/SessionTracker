# Leggere (i PDF) — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aggiungere a SessionTracker la schermata «Leggere»: importare PDF dal telefono, tenerli divisi per categorie, leggerli a scorrimento e a schermo intero una pagina alla volta, girandole con il dito.

**Architecture:** La logica resta in TypeScript e non si scrive nessun plugin Java: PDF.js disegna le pagine dentro la WebView, `SystemBars` di Capacitor nasconde le barre, il selettore file è un `<input type="file">`. I file importati si copiano **a pezzi** nella cartella privata dell'app; il database tiene solo le schede. Il repository (`src/db/`) non tocca mai il filesystem: restituisce i nomi dei file da cancellare e ci pensa chi chiama, perché ogni livello usa solo quelli sotto di sé.

**Tech Stack:** Vue 3 + TypeScript strict · Dexie (IndexedDB) · Capacitor 9 (`@capacitor/filesystem`, `SystemBars` di `@capacitor/core`) · `pdfjs-dist` 6 · Vitest + @vue/test-utils + happy-dom + fake-indexeddb.

**Spec:** `docs/superpowers/specs/2026-12-19-leggere-pdf-design.md` — il piano discende da lì: chi esegue legge tutti e due. Il mockup `mockup/leggere.html` mostra il comportamento finito.

## Global Constraints

Valgono per ogni task, senza ripeterle.

- **Tutto offline:** nessuna chiamata di rete mentre l'app gira. PDF.js **e il suo worker** vanno serviti dall'APK.
- **Nessun plugin Java nuovo:** `SystemBars.hide()` / `show()` sono già in `@capacitor/core`.
- **`src/db/` non chiama `src/platform/`:** ogni livello usa solo quelli sotto di sé (`README.md`).
- **PDF.js si carica solo quando serve,** con un import dinamico, come fa `src/core/export/pdf.ts` con jsPDF.
- **Interfaccia in italiano.** Testi esatti: solo quelli scritti qui o nella spec.
- **Ogni file si apre con un commento in italiano** che dice cosa fa; ogni cartella ha un `README.md` aggiornato.
- **TypeScript strict:** `npx vue-tsc --noEmit` deve passare a ogni task.
- **Android 8.0 minimo** (`minSdkVersion 26`), target 37, Capacitor 9. Telefono di prova: Pixel 8a, Android 17.
- **La fascia esterna di 24px per lato non riceve il gesto:** lì il dito appartiene ad Android (spec §7.6, misurato).
- **Commit:** mai righe `Co-Authored-By` né altre firme di Claude. Mai push senza che l'utente lo chieda.

## Review Focus

Cinque casi che la spec implica ma non nomina, e che darebbero fastidio a chi usa l'app. Il test di ognuno è già nel task che possiede quel codice.

1. **Un PDF con zero pagine, o che PDF.js apre senza errore ma vuoto:** l'import non deve creare una scheda illeggibile. → Task 5 (il rifiuto) e Task 9 (nessuna scheda).
2. **`lastPage` fuori dall'intervallo** (scheda da un backup, file reimportato più corto): il lettore deve aprirsi alla pagina 1, non a una pagina che non esiste. → Task 11.
3. **Import interrotto a metà** (l'app va in secondo piano, il file sparisce): non deve restare una copia parziale senza scheda, cioè un file che occupa spazio e che l'utente non vede. → Task 9.
4. **Doppio tocco sul «+»:** due import contemporanei dello stesso file non devono creare due schede. → Task 9.
5. **Nome del file assurdo** (caratteri che il filesystem rifiuta, lunghezza eccessiva): `fileName` si ricava dall'`id`, mai dal nome scelto dall'utente, e `name` si taglia. → Task 3 (il taglio) e Task 9 (il `fileName` dall'`id`).

---

### Task 1: I dati — `Document`, categorie dei media, schema 4

**Files:**
- Modify: `src/core/model.ts`, `src/core/upgrade.ts`, `src/db/schema.ts`
- Test: `tests/db/migration.test.ts`, `tests/core/upgrade.test.ts` (nuovo)

**Interfaces:**
- Consumes: niente.
- Produces:
  - `type DocumentKind = 'pdf'`
  - `interface Document extends Stamped { kind: DocumentKind; name: string; fileName: string; size: number; pageCount: number; lastPage: number; categoryId: string | null }`
  - `type CategoryKind = 'task' | 'note' | 'media'`
  - `function upgradeDocument(d: Record<string, unknown>): Document`
  - `SessionDb.documents: Table<Document, string>`

- [ ] **Step 1: Scrivi i test che falliscono**

In `tests/db/migration.test.ts`, accanto a quelli che ci sono:

```ts
it('la versione 4 crea la tabella documents, vuota', async () => {
  const { db } = await freshRepo()
  expect(db.verno).toBe(4)
  expect(await db.documents.count()).toBe(0)
})

it("l'aggiornamento alla 4 non tocca le categorie esistenti", async () => {
  const { db, repo } = await freshRepo()
  const before = await repo.categories('task')
  expect(before.map(c => c.kind)).toEqual(['task', 'task', 'task'])
})
```

In `tests/core/upgrade.test.ts` (nuovo):

```ts
it('upgradeDocument mette i valori di partenza che mancano', () => {
  expect(upgradeDocument({ id: 'd1', name: 'Reti', fileName: 'd1.pdf' })).toMatchObject({
    kind: 'pdf', size: 0, pageCount: 0, lastPage: 1, categoryId: null,
  })
})

it('upgradeDocument non tocca i campi già presenti', () => {
  expect(upgradeDocument({ id: 'd1', lastPage: 7, pageCount: 32 })).toMatchObject({ lastPage: 7, pageCount: 32 })
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/db/migration.test.ts tests/core/upgrade.test.ts`
Expected: FAIL — `db.documents` non esiste, `upgradeDocument` non è esportata.

- [ ] **Step 3: Aggiungi i tipi in `src/core/model.ts`**

`DocumentKind`, `Document` (vedi Interfaces) e `'media'` in `CategoryKind`. `Document` estende `Stamped` come gli altri record. Commenta ogni campo come fanno `Task` e `Note`.

- [ ] **Step 4: Aggiungi `upgradeDocument` in `src/core/upgrade.ts`**

Stessa forma di `upgradeTask`: valori di partenza prima dello spread, `kind: 'pdf'`, `size: 0`, `pageCount: 0`, `lastPage: 1`, `categoryId: null`.

- [ ] **Step 5: Aggiungi la versione 4 in `src/db/schema.ts`**

`this.version(4).stores({ documents: 'id, createdAt, categoryId, kind' })`. Nessun `upgrade()`: la tabella nasce vuota. Dichiara `declare documents: Table<Document, string>`.

- [ ] **Step 6: Esegui i test e i tipi**

Run: `npx vitest run tests/db tests/core && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/core/model.ts src/core/upgrade.ts src/db/schema.ts tests/db/migration.test.ts tests/core/upgrade.test.ts
git commit -m "dati: tabella documents, categorie dei media, schema 4"
```

---

### Task 2: Il backup alla versione 4

**Files:**
- Modify: `src/core/export/backup.ts`, `src/db/repo.ts`
- Test: `tests/db/backup.test.ts`, `tests/core/export.test.ts`

**Interfaces:**
- Consumes: `Document`, `upgradeDocument` (Task 1).
- Produces:
  - `SCHEMA_VERSION = 4`
  - `BackupData.documents: Document[]`
  - `repo.importData(data: BackupData): Promise<string[]>` — **i `fileName` rimasti senza scheda**, da cancellare da chi chiama.

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
it('un backup 3 si importa con documents vuoto', () => {
  const parsed = parseBackup(JSON.stringify({ ...backup3, schemaVersion: 3 }))
  expect(parsed.schemaVersion).toBe(4)
  expect(parsed.documents).toEqual([])
})

it('un backup 4 conserva le schede dei PDF', () => {
  const parsed = parseBackup(JSON.stringify({ ...backup4, documents: [doc] }))
  expect(parsed.documents).toHaveLength(1)
})

it('importData restituisce i file rimasti senza scheda', async () => {
  const { repo, db } = await freshRepo()
  await db.documents.add(docRow({ id: 'vecchio', fileName: 'vecchio.pdf' }))
  const orfani = await repo.importData({ ...emptyBackup, documents: [docRow({ id: 'nuovo', fileName: 'nuovo.pdf' })] })
  expect(orfani).toEqual(['vecchio.pdf'])
})

it("importData non segnala come orfano un file che il backup nomina ancora", async () => {
  const { repo, db } = await freshRepo()
  await db.documents.add(docRow({ id: 'a', fileName: 'a.pdf' }))
  const orfani = await repo.importData({ ...emptyBackup, documents: [docRow({ id: 'a', fileName: 'a.pdf' })] })
  expect(orfani).toEqual([])
})
```

L'ultimo è l'anti-obiettivo del §4: **un backup rifatto sullo stesso telefono non deve perdere nessun PDF.**

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/db/backup.test.ts tests/core/export.test.ts`
Expected: FAIL — `documents` non esiste nel backup.

- [ ] **Step 3: Porta `backup.ts` alla versione 4**

`SCHEMA_VERSION = 4`; `documents` in `BackupData` e in `TABLES`; in `parseBackup`, per i backup più vecchi, `documents: (record.documents as … ?? []).map(upgradeDocument)`. Aggiorna il commento in cima che elenca le versioni.

- [ ] **Step 4: Porta `exportData` e `importData` nel repository**

`exportData` aggiunge `documents: await db.documents.toArray()`.
`importData(data: BackupData): Promise<string[]>` include `db.documents` nella transazione, e **dopo** aver scritto le schede nuove restituisce i `fileName` che nessuna scheda nomina più. Niente cancellazioni qui: il repository non tocca il filesystem.

- [ ] **Step 5: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/core/export/backup.ts src/db/repo.ts tests/
git commit -m "backup: versione 4 con le schede dei PDF e la riconciliazione dei file"
```

---

### Task 3: Il repository dei documenti

**Files:**
- Modify: `src/db/repo.ts`
- Test: `tests/db/documents.test.ts` (nuovo)

**Interfaces:**
- Consumes: `Document` (Task 1).
- Produces, su `Repo`:
  - `documents(categoryId?: string | null): Promise<Document[]>` — non eliminati, dal più recente; `undefined` = tutti, `null` = senza categoria.
  - `addDocument(input: NewDocument): Promise<Document>` con `interface NewDocument { name: string; fileName: string; size: number; pageCount: number; categoryId: string | null }`
  - `updateDocument(id: string, patch: Partial<Pick<Document, 'name' | 'categoryId' | 'lastPage'>>): Promise<void>`
  - `deleteDocument(id: string): Promise<Undo>`
  - `TrashItem.kind` include `'document'`
  - `deleteForever(item: TrashItem): Promise<string[]>` e `purgeTrash(): Promise<{ count: number; fileNames: string[] }>`
- **Nome:** `addDocument` taglia `name` a 80 caratteri; `fileName` lo decide chi chiama e deriva dall'`id` (Review Focus 5).

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
it('documents elenca dal più recente e salta gli eliminati', async () => { … })
it('documents filtra per categoria, e con null dà quelli senza categoria', async () => { … })
it('addDocument taglia il nome a 80 caratteri', async () => {
  const { repo } = await freshRepo()
  const d = await repo.addDocument({ ...nuovo, name: 'x'.repeat(200) })
  expect(d.name).toHaveLength(80)
})
it('deleteDocument manda nel Cestino e Annulla lo rimette', async () => { … })
it('il Cestino mostra il PDF con il suo nome', async () => {
  expect((await repo.trash())[0]).toMatchObject({ kind: 'document', label: 'Reti — lezione 4' })
})
it('restore rimette il PDF nell\'elenco', async () => { … })
it('deleteForever di un PDF restituisce il suo fileName', async () => {
  expect(await repo.deleteForever(item)).toEqual(['d1.pdf'])
})
it('purgeTrash restituisce i fileName dei PDF scaduti', async () => { … })
it('eliminando una categoria dei media i PDF restano senza categoria', async () => { … })
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/db/documents.test.ts`
Expected: FAIL — i metodi non esistono.

- [ ] **Step 3: Implementa i metodi in `src/db/repo.ts`**

Segui lo stile dei metodi delle note: `alive`, `stamp()`, `undoFor` dove serve, transazioni su `db.documents`. `deleteForever` e `purgeTrash` **raccolgono** i `fileName` dei documenti eliminati e li restituiscono invece di cancellarli. In `deleteCategory`, il ramo `kind === 'media'` azzera `categoryId` sui documenti, come fa già per note e task.

- [ ] **Step 4: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS. I test esistenti di `trash` e `purgeTrash` vanno aggiornati alla firma nuova.

- [ ] **Step 5: Commit**

```bash
git add src/db/repo.ts tests/db/
git commit -m "repository: elenco, import, rinomina, Cestino e ripristino dei PDF"
```

---

### Task 4: I file — `src/platform/documentFiles.ts`

**Files:**
- Create: `src/platform/documentFiles.ts`
- Modify: `src/platform/README.md`
- Test: `tests/platform/documentFiles.test.ts` (nuovo)

**Interfaces:**
- Produces:
  - `pickPdf(): Promise<File | null>` — `<input type="file" accept="application/pdf">`; `null` se l'utente annulla.
  - `copyToPrivate(file: File, fileName: string, onProgress: (done: number, total: number) => void): Promise<void>` — **a pezzi**, `File.slice` + `Filesystem.appendFile`.
  - `readDocument(fileName: string): Promise<Uint8Array>`
  - `deleteDocuments(fileNames: string[]): Promise<void>` — ignora i file che non ci sono.
  - `listDocumentFiles(): Promise<string[]>` — una lettura sola della cartella.
  - `const DOCUMENTS_DIR = 'documents'`
- Nel browser (`npm run dev`) tutto funziona lo stesso: Capacitor Filesystem ha il suo ripiego web.

- [ ] **Step 1: Scrivi i test che falliscono**

Con `Filesystem` finto (`vi.mock('@capacitor/filesystem')`), sullo stile di `tests/platform/files.test.ts`:

```ts
it('copyToPrivate scrive a pezzi, non tutto in una volta', async () => {
  await copyToPrivate(fileDa(300_000), 'd1.pdf', () => {})
  expect(Filesystem.appendFile).toHaveBeenCalled()
  expect(Filesystem.writeFile).toHaveBeenCalledTimes(1) // solo il primo pezzo, che crea il file
})

it('copyToPrivate racconta l\'avanzamento fino alla fine', async () => {
  const visti: number[] = []
  await copyToPrivate(fileDa(300_000), 'd1.pdf', (done, total) => visti.push(done / total))
  expect(visti.at(-1)).toBe(1)
})

it('deleteDocuments non si ferma su un file che non c\'è', async () => {
  vi.mocked(Filesystem.deleteFile).mockRejectedValueOnce(new Error('File does not exist'))
  await expect(deleteDocuments(['manca.pdf', 'c-e.pdf'])).resolves.toBeUndefined()
  expect(Filesystem.deleteFile).toHaveBeenCalledTimes(2)
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/platform/documentFiles.test.ts`
Expected: FAIL — il modulo non esiste.

- [ ] **Step 3: Implementa `src/platform/documentFiles.ts`**

La copia legge il file a fette e le scrive in base64: la prima con `Filesystem.writeFile` (crea il file, con `recursive: true`), le altre con `appendFile`. Dimensione delle fette: scelta tua, dell'ordine di qualche centinaio di KB — mai l'intero file in memoria. Riusa la conversione a base64 di `platform/files.ts` invece di riscriverla.

- [ ] **Step 4: Esegui i test e i tipi**

Run: `npx vitest run tests/platform && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/platform/documentFiles.ts src/platform/README.md tests/platform/documentFiles.test.ts
git commit -m "file dei PDF: scelta, copia a pezzi, lettura e cancellazione"
```

---

### Task 5: PDF.js — `src/platform/pdf.ts`

**Files:**
- Create: `src/platform/pdf.ts`
- Modify: `package.json` (`pdfjs-dist`), `vite.config.ts` se serve per il worker
- Test: `tests/platform/pdf.test.ts` (nuovo)

**Interfaces:**
- Produces:
  - `class PdfPasswordError extends Error` — `name = 'PdfPasswordError'`
  - `openPdf(bytes: Uint8Array): Promise<OpenPdf>` con `interface OpenPdf { pageCount: number; renderPage(n: number, canvas: HTMLCanvasElement, scale: number): Promise<void>; close(): void }`
  - L'import di `pdfjs-dist` è **dinamico**, dentro `openPdf`.
  - Un PDF cifrato fa lanciare `PdfPasswordError`; un PDF con `numPages === 0` fa lanciare `Error('PDF senza pagine')`.

- [ ] **Step 1: Scrivi i test che falliscono**

Con `pdfjs-dist` finto:

```ts
it('openPdf dice quante pagine ha', async () => {
  expect((await openPdf(bytes)).pageCount).toBe(32)
})
it('un PDF protetto da password lancia PdfPasswordError', async () => {
  mockPasswordException()
  await expect(openPdf(bytes)).rejects.toBeInstanceOf(PdfPasswordError)
})
it('un PDF senza pagine viene rifiutato', async () => {   // Review Focus 1
  mockNumPages(0)
  await expect(openPdf(bytes)).rejects.toThrow('PDF senza pagine')
})
it('pdfjs-dist non si carica finché non si apre un PDF', async () => {
  // il modulo si importa senza che il finto sia stato chiamato
  expect(pdfjsCaricato()).toBe(false)
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/platform/pdf.test.ts`
Expected: FAIL — il modulo non esiste.

- [ ] **Step 3: Installa `pdfjs-dist` e implementa `src/platform/pdf.ts`**

```bash
npm install pdfjs-dist
```

`openPdf` importa `pdfjs-dist` con `await import(...)`, imposta il worker su un file servito dall'app (vedi §11 della spec: con Vite si può importare l'URL del worker con `?url`), apre il documento e traduce `PasswordException` in `PdfPasswordError`. `renderPage` disegna la pagina sul canvas con il `viewport` alla scala data.

- [ ] **Step 4: Verifica che il worker non venga da internet**

Run: `npm run build` poi controlla che `dist/` contenga il file del worker e che `dist/assets` non abbia riferimenti a `cdn`.
Expected: il worker è nella build.

- [ ] **Step 5: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vite.config.ts src/platform/pdf.ts src/platform/README.md tests/platform/pdf.test.ts
git commit -m "PDF.js: apertura di un PDF e disegno di una pagina, caricato solo quando serve"
```

---

### Task 6: Il gesto per girare pagina

**Files:**
- Create: `src/core/pageTurn.ts`, `src/ui/usePageTurn.ts`
- Modify: `src/core/README.md`, `src/ui/README.md`
- Test: `tests/core/pageTurn.test.ts`, `tests/ui/page-turn.test.ts` (nuovi)

**Interfaces:**
- Produces:
  - `const EDGE_PX = 24` e `const TURN_FRACTION = 1 / 3` in `src/core/pageTurn.ts`
  - `function inEdgeBand(x: number, width: number): boolean`
  - `function pageAfterDrag(page: number, pageCount: number, dx: number, width: number): number` — **comanda la direzione**: `dx < 0` avanti, `dx > 0` indietro, oltre `width * TURN_FRACTION`; fuori dall'intervallo resta `page`.
  - `function usePageTurn(el, opts: { pageCount: () => number; page: () => number; enabled: () => boolean; onTurn: (page: number) => void }): { dx: Readonly<Ref<number>>; side: Readonly<Ref<'l' | 'r' | null>> }`

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/core/pageTurn.test.ts`:

```ts
it('oltre un terzo verso sinistra va alla pagina dopo', () => {
  expect(pageAfterDrag(4, 32, -200, 400)).toBe(5)
})
it('oltre un terzo verso destra va alla pagina prima', () => {
  expect(pageAfterDrag(4, 32, 200, 400)).toBe(3)
})
it('sotto la soglia non cambia pagina', () => {
  expect(pageAfterDrag(4, 32, -100, 400)).toBe(4)
})
it('comanda la direzione, non la metà di partenza', () => {
  // stesso dx, qualunque sia il punto di partenza: il risultato è lo stesso
  expect(pageAfterDrag(4, 32, -200, 400)).toBe(pageAfterDrag(4, 32, -200, 400))
})
it('alla prima pagina indietro non fa niente', () => {
  expect(pageAfterDrag(1, 32, 200, 400)).toBe(1)
})
it("all'ultima pagina avanti non fa niente", () => {
  expect(pageAfterDrag(32, 32, -200, 400)).toBe(32)
})
it('la fascia dei 24px ai lati non è del gesto', () => {
  expect(inEdgeBand(10, 400)).toBe(true)
  expect(inEdgeBand(395, 400)).toBe(true)
  expect(inEdgeBand(200, 400)).toBe(false)
})
```

`tests/ui/page-turn.test.ts`:

```ts
it('un trascinamento che finisce fuori dall\'elemento cambia pagina lo stesso', async () => {
  // pointerdown dentro, pointermove e pointerup con coordinate fuori: grazie a setPointerCapture gli eventi arrivano qui
  expect(onTurn).toHaveBeenCalledWith(2)
})
it('cattura il puntatore appena comincia il trascinamento', async () => {
  expect(el.setPointerCapture).toHaveBeenCalled()
})
it('un gesto che parte nella fascia del bordo viene ignorato', async () => {
  expect(onTurn).not.toHaveBeenCalled()
})
it('con enabled() falso (pagina ingrandita) non gira pagina', async () => {
  expect(onTurn).not.toHaveBeenCalled()
})
it('un secondo dito annulla il trascinamento', async () => {
  expect(onTurn).not.toHaveBeenCalled()
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/core/pageTurn.test.ts tests/ui/page-turn.test.ts`
Expected: FAIL — i moduli non esistono.

- [ ] **Step 3: Implementa `src/core/pageTurn.ts`**

Funzioni pure, nessun DOM.

- [ ] **Step 4: Implementa `src/ui/usePageTurn.ts`**

Sulla falsariga di `src/ui/useDaySwipe.ts`: `pointerdown` / `pointermove` / `pointerup` / `pointercancel` sull'elemento, `setPointerCapture` appena il gesto comincia, `dx` che segue il dito, pulizia in `onScopeDispose`. Un secondo puntatore annulla il gesto in corso (lo zoom ha la precedenza).

- [ ] **Step 5: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/core/pageTurn.ts src/ui/usePageTurn.ts src/core/README.md src/ui/README.md tests/
git commit -m "gesto: calcolo della pagina dal trascinamento e puntatore catturato"
```

---

### Task 7: La voce «Leggere» nel menù

**Files:**
- Modify: `src/ui/layers.ts`, `src/ui/components/NavDrawer.vue`, `src/App.vue`, `src/ui/components/README.md`
- Create: `src/ui/screens/ReadScreen.vue` (guscio vuoto, riempito nel Task 8)
- Test: `tests/ui/read-menu.test.ts` (nuovo)

**Interfaces:**
- Produces: `LayerName` con `'read'` e `'reader'`; `Destination` con `'read'`; `ReadScreen` montata da `App.vue` quando `layers.isOpen('read')`.

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
it('il menù ha Leggere tra Archivio ed Esporta', async () => {
  const { wrapper } = await mountApp()
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const voci = wrapper.findAll('.nav-item').map(i => i.get('.nav-label').element.firstChild?.textContent)
  expect(voci).toEqual(['Giornata', 'Più avanti', 'Note', 'Archivio', 'Leggere', 'Esporta', 'Impostazioni'])
})

it('Leggere ha un divisore sopra e uno sotto', async () => {
  // il divisore prima di Leggere e quello tra Leggere ed Esporta
  expect(wrapper.findAll('.drawer .divider')).toHaveLength(2)
})

it('Leggere apre la sua schermata', async () => {
  await openFromMenu(wrapper, 'Leggere')
  expect(screen(wrapper, 'Leggere').exists()).toBe(true)
  expect(stack()).toContain('read')
})

it('Indietro chiude Leggere', async () => {
  await openFromMenu(wrapper, 'Leggere')
  pressBack()
  await nextTick()
  expect(stack()).not.toContain('read')
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/read-menu.test.ts`
Expected: FAIL — la voce non c'è.

- [ ] **Step 3: Aggiungi `'read'` e `'reader'` in `src/ui/layers.ts`**

`'read'` va in `DESTINATIONS` (è una voce del menù e una schermata intera); `'reader'` è una schermata ma non una destinazione del menù.

- [ ] **Step 4: Aggiungi la voce in `NavDrawer.vue`**

Fuori da `MAIN`, come Esporta, perché ha i suoi divisori: divisore, «Leggere» con l'icona `menu_book`, divisore, Esporta. Aggiorna il commento in cima al file.

- [ ] **Step 5: Monta `ReadScreen` in `App.vue`**

Come le altre schermate: `<Transition name="screen">` e `:inert="topScreen !== 'read'"`. Per ora `ReadScreen.vue` è una `TopBar` con titolo «Leggere» e `aria-label="Leggere"`.

- [ ] **Step 6: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/ui/layers.ts src/ui/components/NavDrawer.vue src/App.vue src/ui/screens/ReadScreen.vue src/ui/README.md src/ui/screens/README.md src/ui/components/README.md tests/ui/read-menu.test.ts
git commit -m "menù: la voce Leggere, con un divisore sopra e uno sotto"
```

---

### Task 8: L'elenco dei PDF

**Files:**
- Modify: `src/ui/screens/ReadScreen.vue`
- Test: `tests/ui/read-screen.test.ts` (nuovo)

**Interfaces:**
- Consumes: `repo.documents` (Task 3), `listDocumentFiles` (Task 4).
- Produces: la schermata con i chip di filtro, le righe e il FAB «Importa un PDF».

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
it('mostra i PDF dal più recente, con categoria, pagine e data', async () => { … })
it('i chip filtrano per categoria', async () => { … })
it('senza PDF mostra lo stato vuoto', async () => {
  expect(screen(wrapper, 'Leggere').text()).toContain('Nessun PDF')
  expect(screen(wrapper, 'Leggere').text()).toContain('Importa una dispensa o delle slide: restano solo sul telefono.')
})
it('con un filtro e nessun PDF dentro, lo dice', async () => {
  expect(screen(wrapper, 'Leggere').text()).toContain('Nessun PDF in questa categoria')
})
it('una scheda senza file dice «File mancante» e non si apre', async () => {
  // listDocumentFiles finto che non restituisce il file della scheda
  expect(riga.text()).toContain('File mancante')
  await riga.trigger('click')
  expect(stack()).not.toContain('reader')
})
it('i file si controllano una volta sola all\'apertura, non a ogni ridisegno', async () => {
  expect(listDocumentFiles).toHaveBeenCalledTimes(1)
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/read-screen.test.ts`
Expected: FAIL.

- [ ] **Step 3: Scrivi `ReadScreen.vue`**

Ricalca `NotesScreen.vue`: `TopBar`, fila di chip scritta a mano (filtra e basta, nessuna pressione lunga), `useLiveQuery` sulle righe, `EmptyState`, `Fab`, `useFlip`. La riga mostra nome, segno e nome della categoria, numero di pagine e data (`noteDate` di `core/dates.ts`). I file presenti si leggono **una volta sola** quando la schermata si monta.

- [ ] **Step 4: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/screens/ReadScreen.vue tests/ui/read-screen.test.ts
git commit -m "Leggere: l'elenco dei PDF con i chip di filtro e lo stato vuoto"
```

---

### Task 9: Importare un PDF

**Files:**
- Modify: `src/ui/screens/ReadScreen.vue`
- Test: `tests/ui/read-import.test.ts` (nuovo)

**Interfaces:**
- Consumes: `pickPdf`, `copyToPrivate` (Task 4), `openPdf`, `PdfPasswordError` (Task 5), `repo.addDocument` (Task 3).
- Produces: il FAB importa; `fileName` è `` `${id}.pdf` `` con l'`id` generato prima della copia.

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
it('il «+» importa e il PDF compare nell\'elenco', async () => { … })
it("con un filtro attivo il PDF importato entra in quella categoria", async () => { … })
it('mostra «Importazione in corso…» con l\'avanzamento', async () => {
  expect(screen(wrapper, 'Leggere').text()).toContain('Importazione in corso…')
})
it('un PDF protetto da password dice che è protetto', async () => {
  expect(snack()).toBe('Questo PDF è protetto da password.')
})
it('un PDF illeggibile dice «Importazione non riuscita»', async () => {
  expect(snack()).toBe('Importazione non riuscita.')
})
it('un PDF senza pagine non crea nessuna scheda', async () => {   // Review Focus 1
  expect(await repo.documents()).toHaveLength(0)
})
it('se la copia fallisce, il file copiato a metà viene cancellato', async () => {   // Review Focus 3
  expect(deleteDocuments).toHaveBeenCalledWith(['<id>.pdf'])
  expect(await repo.documents()).toHaveLength(0)
})
it('due tocchi sul «+» non creano due schede', async () => {   // Review Focus 4
  await fab.trigger('click'); await fab.trigger('click')
  expect(pickPdf).toHaveBeenCalledTimes(1)
})
it('due PDF con lo stesso nome convivono, con file diversi', async () => {
  const [a, b] = await repo.documents()
  expect(a.name).toBe(b.name)
  expect(a.fileName).not.toBe(b.fileName)
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/read-import.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa l'import in `ReadScreen.vue`**

Ordine: genera l'`id`, scegli il file, copia a pezzi mostrando l'avanzamento, leggi `pageCount` con `openPdf`, **poi** crea la scheda. Se qualcosa va storto dopo la copia, cancella il file copiato: niente file orfani, niente schede a metà. Un flag `importing` impedisce due import insieme.

- [ ] **Step 4: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/screens/ReadScreen.vue tests/ui/read-import.test.ts
git commit -m "Leggere: importare un PDF, con l'avanzamento e gli errori"
```

---

### Task 10: Rinomina, categoria, elimina

**Files:**
- Create: `src/ui/useLongPress.ts`, `src/ui/components/DocumentSheet.vue`
- Modify: `src/ui/screens/ReadScreen.vue`, `src/App.vue`, `src/ui/sheets.ts`
- Test: `tests/ui/document-sheet.test.ts`, `tests/ui/long-press.test.ts` (nuovi)

**Interfaces:**
- Produces:
  - `useLongPress(opts: { onLongPress: (id: string) => void; scroller?: () => HTMLElement | null })` → gestori `pointerdown` / `pointermove` / `pointerup` / `contextmenu`
  - `useDocumentSheet()` in `sheets.ts`, come `useNoteSheet`
  - `DocumentSheet.vue`: «Rinomina», «Categoria» (con `CategoryChips` e `kind="media"`), «Elimina»

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/ui/long-press.test.ts`:

```ts
it('la pressione lunga non si annulla su pointercancel', async () => {   // dal mockup
  expect(onLongPress).toHaveBeenCalled()
})
it('uno spostamento di più di 10px la annulla', async () => {
  expect(onLongPress).not.toHaveBeenCalled()
})
it('se la lista scorre, la annulla', async () => {
  expect(onLongPress).not.toHaveBeenCalled()
})
it('impedisce il menù contestuale del browser', async () => {
  expect(evento.defaultPrevented).toBe(true)
})
```

`tests/ui/document-sheet.test.ts`:

```ts
it('la pressione lunga su una riga apre il pannello', async () => { … })
it('un tocco breve apre il lettore, non il pannello', async () => { … })
it('Rinomina cambia il nome nell\'elenco', async () => { … })
it('Categoria → Nuova crea una categoria dei media e la assegna', async () => {
  expect((await repo.categories('media'))).toHaveLength(1)
})
it('Elimina manda nel Cestino, e Annulla lo rimette', async () => { … })
it('una riga «File mancante» si può comunque eliminare', async () => { … })
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/long-press.test.ts tests/ui/document-sheet.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/ui/useLongPress.ts`**

Timer da `LONG_PRESS_MS` (`useDaySwipe.ts`). **Non** si annulla su `pointercancel`: solo su uno spostamento oltre 10px, sul rilascio, o sullo scorrimento del contenitore. `contextmenu` viene fermato.

- [ ] **Step 4: Implementa `DocumentSheet.vue` e collegalo**

Un `BottomSheet` con il campo del nome, `CategoryChips` con `kind="media"` e l'azione «Elimina» in rosso. `sheets.ts` prende `useDocumentSheet`; `App.vue` lo monta come fa con `NoteSheet`. `ReadScreen` usa `useLongPress` sulle righe.

- [ ] **Step 5: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/ui/useLongPress.ts src/ui/components/DocumentSheet.vue src/ui/screens/ReadScreen.vue src/App.vue src/ui/sheets.ts src/ui/README.md src/ui/components/README.md tests/ui/
git commit -m "Leggere: pressione lunga, rinomina, categoria ed eliminazione di un PDF"
```

---

### Task 11: Il lettore a scorrimento

**Files:**
- Create: `src/ui/screens/PdfReaderScreen.vue`
- Modify: `src/App.vue`, `src/ui/screens/ReadScreen.vue`, `src/ui/screens/README.md`
- Test: `tests/ui/reader.test.ts` (nuovo)

**Interfaces:**
- Consumes: `openPdf`, `readDocument`, `repo.updateDocument`.
- Produces: la schermata del lettore sul livello `'reader'`, con la barra in alto (Indietro, nome, schermo intero) e le pagine una sotto l'altra.

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
it('un tocco su un PDF apre il lettore con il suo nome', async () => { … })
it('disegna una pagina per ogni pagina del PDF', async () => { … })
it('riapre il PDF alla pagina in cui eri', async () => {
  // scheda con lastPage: 7
  expect(paginaInVista()).toBe(7)
})
it('se lastPage è fuori dall\'intervallo riparte da 1', async () => {   // Review Focus 2
  // scheda con lastPage: 99 e pageCount: 18
  expect(paginaInVista()).toBe(1)
})
it('scorrendo salva la pagina raggiunta', async () => {
  expect(await repo.documents()).toMatchObject([{ lastPage: 3 }])
})
it('il pulsante in alto a destra ha l\'icona a quattro angoli', async () => {
  expect(bottone.text()).toBe('fullscreen')
})
it('Indietro torna all\'elenco', async () => { … })
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/reader.test.ts`
Expected: FAIL.

- [ ] **Step 3: Scrivi `PdfReaderScreen.vue`**

Legge il file, apre il PDF, disegna le pagine su canvas una sotto l'altra. `lastPage` si limita con `Math.min(Math.max(1, lastPage), pageCount)`. La pagina raggiunta si salva mentre si scorre, non a ogni pixel. Lo zoom con due dita c'è anche qui (spec §7.4): com'è fatto lo decidi tu, ma non deve impedire lo scorrimento verticale.

- [ ] **Step 4: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/screens/PdfReaderScreen.vue src/App.vue src/ui/screens/ReadScreen.vue src/ui/screens/README.md tests/ui/reader.test.ts
git commit -m "lettore: le pagine a scorrimento e la pagina ricordata"
```

---

### Task 12: Lo schermo intero

**Files:**
- Create: `src/platform/fullscreen.ts`
- Modify: `src/ui/screens/PdfReaderScreen.vue`, `src/platform/README.md`
- Test: `tests/platform/fullscreen.test.ts`, `tests/ui/reader-fullscreen.test.ts` (nuovi)

**Interfaces:**
- Produces: `enterFullscreen(): Promise<void>` e `exitFullscreen(): Promise<void>` (nel browser non fanno niente); la modalità a schermo intero del lettore.

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
it('entrando nasconde le barre di sistema', async () => {
  expect(SystemBars.hide).toHaveBeenCalled()
})
it('uscendo le rimette', async () => {
  expect(SystemBars.show).toHaveBeenCalled()
})
it('mostra una pagina sola', async () => { … })
it('il gesto gira pagina', async () => { … })
it('i comandi spariscono da soli e tornano a un tocco', async () => { … })
it('i comandi spariti non ricevono tocchi', async () => {   // dal mockup
  // un tocco dove sta il pulsantino invisibile non deve uscire dallo schermo intero
  expect(fullscreenAttivo()).toBe(true)
})
it('«Riduci» compare solo con la pagina ingrandita e non sparisce mai', async () => { … })
it('«Riduci» rimette l\'ingrandimento a posto', async () => { … })
it('con la pagina ingrandita il trascinamento non gira pagina', async () => { … })
it('uscendo si resta sulla stessa pagina, senza portare via la barra in alto', async () => {   // dal mockup
  expect(topbar().getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
})
```

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/platform/fullscreen.test.ts tests/ui/reader-fullscreen.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/platform/fullscreen.ts`**

Due funzioni sottili su `SystemBars.hide()` e `show()`, con lo stesso stile di `systemBars.ts` (niente nel browser, errori scritti in console senza fermare l'app).

- [ ] **Step 4: Aggiungi la modalità a schermo intero a `PdfReaderScreen.vue`**

Una pagina sola, misurata per starci **intera** (il lato che tocca per primo comanda, l'altro viene di conseguenza), ricalcolata quando la finestra cambia dimensione. Pulsantino `fullscreen_exit` e numero di pagina in basso a destra, che spariscono dopo qualche secondo e **mentre sono spariti non ricevono tocchi**. Doppio tocco per ingrandire; con la pagina ingrandita compare «Riduci» in basso a sinistra, che non sparisce. Uscendo si scorre il lettore impostando direttamente lo `scrollTop` del contenitore delle pagine, **mai** con `scrollIntoView`.

- [ ] **Step 5: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/platform/fullscreen.ts src/ui/screens/PdfReaderScreen.vue src/platform/README.md tests/
git commit -m "lettore: schermo intero, gesto, ingrandimento e comandi che spariscono"
```

---

### Task 13: I file che restano indietro

**Files:**
- Modify: `src/ui/screens/TrashScreen.vue`, `src/ui/screens/SettingsScreen.vue`, `src/ui/bootstrap.ts`
- Test: `tests/ui/trash-documents.test.ts` (nuovo)

**Interfaces:**
- Consumes: `deleteForever`, `purgeTrash`, `importData` (restituiscono i `fileName`), `deleteDocuments` (Task 4).
- Produces: nessuna interfaccia nuova; è il collegamento tra il repository e il filesystem.

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
it('svuotando il Cestino i file dei PDF vengono cancellati', async () => {
  expect(deleteDocuments).toHaveBeenCalledWith(['d1.pdf'])
})
it('finché è nel Cestino il file resta e il PDF si riapre', async () => {
  expect(deleteDocuments).not.toHaveBeenCalled()
})
it('la pulizia dei 30 giorni cancella i file scaduti', async () => { … })
it('importando un backup si cancellano solo i file rimasti senza scheda', async () => {
  expect(deleteDocuments).toHaveBeenCalledWith(['vecchio.pdf'])
})
it('reimportando un backup fatto dallo stesso telefono non si perde nessun PDF', async () => {
  expect(deleteDocuments).toHaveBeenCalledWith([])
  expect(await repo.documents()).toHaveLength(3)
})
```

L'ultimo è l'anti-obiettivo del §4: va tenuto anche se sembra ovvio.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/trash-documents.test.ts`
Expected: FAIL.

- [ ] **Step 3: Collega i `fileName` restituiti a `deleteDocuments`**

Nei tre punti: «Elimina per sempre» e «Svuota Cestino» (`TrashScreen.vue`), la pulizia all'avvio (`bootstrap.ts`), l'import di un backup (`SettingsScreen.vue`). Nessuno di questi vive in `src/db/`.

- [ ] **Step 4: Esegui i test e i tipi**

Run: `npx vitest run && npx vue-tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/screens/TrashScreen.vue src/ui/screens/SettingsScreen.vue src/ui/bootstrap.ts tests/ui/trash-documents.test.ts
git commit -m "Cestino e backup: cancellare i file dei PDF solo quando non servono più"
```

---

### Task 14: Documenti, APK e prove sul telefono

**Files:**
- Modify: `README.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, `TODO-v1.1.md`

- [ ] **Step 1: Aggiorna i documenti**

`README.md`: «Leggere» tra le cose che fa, `pdfjs-dist` tra le librerie, la tabella `documents` nella descrizione del database. `PRODUCT.md`: la riga delle capacità. `DESIGN.md` e `.impeccable/design.json`: l'icona `menu_book`, i due divisori del menù, i comandi del lettore.

- [ ] **Step 2: Compila l'APK e misura quanto è cresciuto**

```bash
npm run build && npx cap sync android && (cd android && ./gradlew assembleDebug)
```

Scrivi la dimensione prima e dopo in `TODO-v1.1.md`. Atteso: circa +1,7 MB.

- [ ] **Step 3: Prova sul telefono, con l'utente**

Dalla spec §10. Da riportare con un numero, non con «funziona»:
- importare un PDF vero, anche grande, e quanto ci mette;
- girare pagina a schermo intero venti volte di fila, **contando quante volte il gesto non arriva**: deve essere **zero**;
- uscire dallo schermo intero con il pulsantino;
- ruotare il telefono mentre si legge: stessa pagina, intera, e si gira ancora;
- ingrandire con due dita, spostare la pagina, e verificare che il trascinamento non giri pagina.

- [ ] **Step 4: Commit**

```bash
git add README.md PRODUCT.md DESIGN.md .impeccable/design.json TODO-v1.1.md
git commit -m "docs: Leggere nei documenti del progetto, con la crescita dell'APK"
```

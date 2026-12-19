# 1.1 — Categorie speciali (Riservata, Importante) e avvisi — Piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Regole del progetto: le skill si avviano solo con l'ok dell'utente (per questa sessione l'utente ha detto «libero di usare skill»); mai righe `Co-Authored-By` o altre firme di Claude nei commit; nessun push o merge senza chiedere.

**Obiettivo:** Riservata (note) e Importante (task) come categorie speciali con interruttore e simbolo, e un avviso locale il giorno prima della scadenza per le task importanti, anche con «Non disturbare» se l'utente lo autorizza.

**Architettura:**
- **`src/core/reminders.ts`:** una funzione pura che, dalle task, decide quali avvisi programmare e quali task segnare come «avvisate».
- **`src/platform/reminders.ts`:** parla con `@capacitor/local-notifications` e con un piccolo plugin Java nostro (`ImportantChannel`) per il canale che scavalca «Non disturbare».
- **`src/ui/reminderSync.ts`:** ricalcola tutto ogni volta che i dati cambiano (una query live) e al ritorno in primo piano.

**Stack:** quello attuale (Vue 3, TypeScript strict, Dexie 4, Vitest + happy-dom + fake-indexeddb, Capacitor 9), più `@capacitor/local-notifications`.

**Spec:** `docs/superpowers/specs/2026-12-19-categorie-speciali-avvisi-design.md`, che estende `2026-12-11-note-categorie-icone-design.md` e `2026-12-09-sessiontracker-design.md`. Per l'ambiente Android leggere `docs/superpowers/handoff-2026-12-11.md` e `handoff-2026-12-11-note.md`.

## Vincoli globali

- Interfaccia in italiano, con i testi esatti di questo piano e della spec.
- Nessuna chiamata di rete mentre l'app gira.
- Ogni file nuovo ha un commento iniziale in italiano; ogni cartella toccata ha il README aggiornato.
- Fine riga LF. Commit uno per task, in italiano (`feat: …`, `fix: …`, `docs: …`), senza `Co-Authored-By`.
- **Icone speciali** (Material Symbols, a linee, colore `var(--on-surface-variant)`):
  - Riservata: `shield_lock`;
  - Importante: `notification_important`.
- **Testi:**
  - «Riservata», «Importante», «Nota riservata»;
  - «Aggiungi una scadenza per ricevere l'avviso»;
  - «Notifiche spente: attivale per ricevere l'avviso»;
  - avviso: titolo «Scade domani» o «Scade oggi», testo = titolo della task;
  - dialog: «Per ricevere l'avviso anche con Non disturbare, autorizza SessionTracker nelle Impostazioni di Android.» con i pulsanti «Non ora» e «Apri Impostazioni»;
  - Impostazioni: sezione «Avvisi», righe «Orario degli avvisi», «Avvisi con Non disturbare» («Consentiti» / «Non consentiti»), «Notifiche spente».
- **Orario degli avvisi:** di base `'09:00'`, chiave `reminderTime`.
- **Versioni:** Dexie versione 3; backup `SCHEMA_VERSION` 3, che accetta 1, 2 e 3.
- **Gradle:** `JAVA_HOME="/c/Program Files/Android/Android Studio/jbr"`, `ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"`. Ciclo completo: `npm run build && npx cap sync android && (cd android && ./gradlew assembleDebug)`. Dopo aver spostato risorse, serve `./gradlew clean assembleDebug`.
- **Verifiche di ogni task:** `npm test` e `npx vue-tsc --noEmit` verdi prima del commit.

## Review Focus

1. **Importante acceso alle 22:00 per una task che scade domani:** l'avviso «Scade domani» parte subito, una volta sola. Riaprire l'app o spuntare un'altra task non lo ripete. Test nel Task 2.
2. **Spunta e «Annulla»:** spuntare una task importante cancella l'avviso; «Annulla» lo rimette, senza ripetere un avviso già partito. Test nel Task 4.
3. **Orario cambiato dopo che l'avviso è partito:** nessun nuovo avviso per la stessa scadenza; uno futuro invece si sposta. Test nel Task 2.
4. **Task riportata su più giorni** (più voci): un solo avviso, con un id stabile. Test nel Task 2.
5. **Backup della 1.0** (versione 2) e backup con `dndPromptShown`: le task arrivano con `important: false` e `remindedDue: null`; `dndPromptShown` non si esporta e non si importa. Test nel Task 1.

---

### Task 1: Dati — task importanti, schema 3, backup 3, impostazioni

**Files:**
- Modify: `src/core/model.ts`, `src/core/upgrade.ts`, `src/db/schema.ts`, `src/db/repo.ts`, `src/core/export/backup.ts`
- Test: `tests/db/migration.test.ts`, `tests/db/backup.test.ts`, `tests/db/actions.test.ts`
- Modify: i README di `src/core`, `src/db`, `tests/db` dove serve

**Interfaces:**
- Produces:
  - `Task` con in più `important: boolean` e `remindedDue: DateKey | null`;
  - `SettingKey` comprende `'reminderTime' | 'dndPromptShown'`;
  - `upgradeTask(t: Record<string, unknown>): Task`: aggiunge `important: false` e `remindedDue: null` se mancano;
  - `NewTask` con in più `important: boolean`; `updateTask(id, patch)` accetta anche `important`;
  - Dexie `version(3)`, con l'upgrade delle task tramite `upgradeTask` (nessun indice nuovo);
  - `SCHEMA_VERSION = 3`: `parseBackup` applica `upgradeTask` alle task dei backup 1 e 2 e scarta la riga `dndPromptShown` dalle impostazioni; `exportData()` non scrive `dndPromptShown`.

- [ ] **Step 1: Scrivi i test che falliscono**
  - In `migration.test.ts`: «aggiornare dalla 2 alla 3: le task prendono important false e remindedDue null». Crea un database con lo schema della versione 2 (come fa il test della 1→2), con una task; aprendolo con `SessionDb`, la task è `toMatchObject({ important: false, remindedDue: null })`.
  - In `backup.test.ts`:
    - «un backup della 1.0 (schema 2) si importa con important false»: `parseBackup` di un backup `schemaVersion: 2` con una task e la riga `{ key: 'dndPromptShown', value: true }` → `schemaVersion` 3, task con `important: false, remindedDue: null`, nessuna riga `dndPromptShown`;
    - «l'export non porta dndPromptShown»: dopo `setSetting('dndPromptShown', true)`, `exportData().settings` non ha quella chiave;
    - un backup con `schemaVersion: 4` è rifiutato con il messaggio della versione più nuova.
  - In `actions.test.ts`: «una task importante resta importante dopo Rimanda, Porta in oggi e il riporto». `addTask({ title, categoryId: null, due: '2026-12-10', important: true }, { day: '2026-12-09' })`, poi `moveToLater` e `bringToday`: `getTask` ha `important: true`.
  - Adegua i `NewTask` scritti a mano nei test esistenti con `important: false`.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/db`
Expected: FAIL (manca `important` e lo schema 3).

- [ ] **Step 3: Implementa modello, upgrade, schema 3, `addTask` e `updateTask` con `important`, backup 3**

`addTask` scrive `remindedDue: null`. `putTask` in `tests/db/helpers.ts` riceve di base `important: false` e `remindedDue: null`.

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde. Se i pannelli non compilano per `NewTask`, `TaskSheet` passa `important: false` finché non arriva il Task 5.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: task importanti nei dati, schema 3 e backup 3"
```

---

### Task 2: Calcolo degli avvisi (logica pura) e letture dal repository

**Files:**
- Create: `src/core/reminders.ts`
- Modify: `src/db/repo.ts`
- Test: `tests/core/reminders.test.ts`, `tests/db/reminders.test.ts`

**Interfaces:**
- Consumes: `Task.important`, `Task.remindedDue` (Task 1)
- Produces, in `src/core/reminders.ts`:
  - `export interface ReminderTask { id: string; title: string; due: DateKey | null; important: boolean; done: boolean; remindedDue: DateKey | null }`
  - `export interface PlannedReminder { id: number; taskId: string; at: Date | null; title: 'Scade domani' | 'Scade oggi'; body: string }`: `at` null = «subito»
  - `export function reminderId(taskId: string): number`: un intero positivo a 31 bit, stabile per lo stesso id (per esempio FNV-1a del testo, con `& 0x7fffffff`)
  - `export function planReminders(tasks: ReminderTask[], reminderTime: string, now: Date): { reminders: PlannedReminder[]; mark: Array<{ taskId: string; due: DateKey }> }`
- Le regole (spec §7.4), per ogni task con `important && due && !done`:
  - **momento** = il giorno prima di `due`, all'orario `reminderTime`, ora locale;
  - **`due` prima di oggi:** niente;
  - **momento nel futuro:** si programma con `at` = momento e titolo «Scade domani»; si segna se `remindedDue !== due`;
  - **momento passato e `remindedDue !== due`:** si programma con `at: null`, titolo «Scade domani» se `due` è domani o «Scade oggi» se `due` è oggi, e si segna;
  - **altrimenti:** niente.
- Produces, in `repo`:
  - `reminderTasks(): Promise<ReminderTask[]>`: le task non eliminate, una per task.
    - `done` per una task della Giornata: vero se la sua voce non eliminata più recente è fatta, oppure se non ha voci; falso per una task di Più avanti.
  - `markReminded(items: Array<{ taskId: string; due: DateKey }>): Promise<void>`: scrive `remindedDue = due` senza toccare `updatedAt`, così la modifica non conta come una modifica dell'utente.

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/core/reminders.test.ts`, con `now = new Date(2026, 11, 9, 10)` (mercoledì 9 dicembre, 10:00), `T('2026-12-11')` = una `ReminderTask` importante, da fare, con quella scadenza e `remindedDue: null`:

```ts
test('scadenza tra due giorni: avviso domani alle 9:00, da segnare', () => {
  const p = planReminders([T('2026-12-11')], '09:00', now)
  expect(p.reminders).toEqual([{ id: reminderId('t'), taskId: 't', at: new Date(2026, 11, 10, 9), title: 'Scade domani', body: 'Tesina' }])
  expect(p.mark).toEqual([{ taskId: 't', due: '2026-12-11' }])
})
test('Review Focus 1: scadenza domani, le 9:00 di oggi sono passate: subito, una volta sola', () => {
  const first = planReminders([T('2026-12-10')], '09:00', now)
  expect(first.reminders[0]).toMatchObject({ at: null, title: 'Scade domani' })
  const again = planReminders([{ ...T('2026-12-10'), remindedDue: '2026-12-10' }], '09:00', now)
  expect(again).toEqual({ reminders: [], mark: [] })
})
test('scadenza oggi e mai avvisata: subito, «Scade oggi»', () => {
  expect(planReminders([T('2026-12-09')], '09:00', now).reminders[0]).toMatchObject({ at: null, title: 'Scade oggi' })
})
test('scadenza passata, task fatta, non importante o senza scadenza: niente', () => {
  const none = [T('2026-12-08'), { ...T('2026-12-11'), done: true }, { ...T('2026-12-11'), important: false }, { ...T('2026-12-11'), due: null }]
  expect(planReminders(none, '09:00', now)).toEqual({ reminders: [], mark: [] })
})
test('Review Focus 3: un avviso futuro si sposta con l\'orario; uno passato non si ripete', () => {
  const future = { ...T('2026-12-11'), remindedDue: '2026-12-11' }
  expect(planReminders([future], '08:00', now).reminders[0].at).toEqual(new Date(2026, 11, 10, 8))
  expect(planReminders([future], '08:00', now).mark).toEqual([])
  expect(planReminders([{ ...T('2026-12-10'), remindedDue: '2026-12-10' }], '08:00', now).reminders).toEqual([])
})
test('una nuova scadenza riarma l\'avviso', () => {
  expect(planReminders([{ ...T('2026-12-10'), remindedDue: '2026-12-08' }], '09:00', now).reminders).toHaveLength(1)
})
test('reminderId è stabile, positivo e diverso tra due id', () => {
  expect(reminderId('a')).toBe(reminderId('a'))
  expect(reminderId('a')).toBeGreaterThan(0)
  expect(reminderId('a')).not.toBe(reminderId('b'))
})
```

`tests/db/reminders.test.ts`:
- «Review Focus 4: una task riportata su tre giorni dà una sola ReminderTask, da fare». Usa `putTask`/`putEntry` su tre giorni, l'ultima da fare.
- «fatta nel giorno più recente → done: true; in Più avanti → done: false».
- «markReminded scrive remindedDue e non cambia updatedAt».

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/core/reminders.test.ts tests/db/reminders.test.ts`
Expected: FAIL (moduli e metodi mancanti).

- [ ] **Step 3: Implementa `reminderId`, `planReminders`, `reminderTasks` e `markReminded`**

Le date si calcolano in ora locale con `core/dates.ts` (`addDays`, `fromKey`, `todayKey`), mai con `toISOString`.

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: calcolo degli avvisi delle task importanti"
```

---

### Task 3: Piattaforma — notifiche locali, canale «Importante» e «Non disturbare»

**Files:**
- Create:
  - `src/platform/reminders.ts`;
  - `android/app/src/main/java/com/sessiontracker/app/ImportantChannelPlugin.java`.
- Modify:
  - `package.json` (dipendenza `@capacitor/local-notifications`, ultima versione compatibile con Capacitor 9);
  - `android/app/src/main/java/com/sessiontracker/app/MainActivity.java` (registrazione del plugin);
  - `android/app/src/main/AndroidManifest.xml`: `POST_NOTIFICATIONS`, `ACCESS_NOTIFICATION_POLICY` e quello che il plugin ufficiale chiede per programmare gli avvisi.
- Test: `tests/platform/reminders.test.ts`
- Modify: `src/platform/README.md`, `tests/platform/README.md`, `android/README.md`

**Interfaces:**
- Consumes: `PlannedReminder` (Task 2)
- Produces, in `src/platform/reminders.ts` (nel browser: nessun effetto, `notificationsAllowed` e `requestNotifications` restituiscono `true`, `dndAllowed` `false`):
  - `IMPORTANT_CHANNEL = 'important'`;
  - `notificationsAllowed(): Promise<boolean>` e `requestNotifications(): Promise<boolean>`;
  - `scheduleReminders(list: PlannedReminder[]): Promise<void>`:
    - cancella tutti gli avvisi in attesa dell'app;
    - programma la lista sul canale `IMPORTANT_CHANNEL`, con `at: null` → tra un secondo;
    - aspetta `ensureChannel()` prima di programmare;
  - `ensureChannel(): Promise<void>`: crea il canale con il plugin Java (una volta per avvio);
  - `dndAllowed(): Promise<boolean>`, `openDndSettings(): Promise<void>` e `openNotificationSettings(): Promise<void>`;
  - gli errori dei plugin finiscono in `console.error` e non si propagano.
- **Plugin Java `ImportantChannel`** (`@CapacitorPlugin(name = "ImportantChannel")`):
  - `createChannel()`: `NotificationChannel(id = "important", name = "Importante", IMPORTANCE_HIGH)`, con `setBypassDnd(true)`;
  - `isDndAllowed()` risponde `{ allowed: boolean }`, cioè `NotificationManager.isNotificationPolicyAccessGranted()` oppure il canale con `canBypassDnd()`;
  - `openDndSettings()` apre la pagina che serve. Verifica su Android 17 quale tra `ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS` e le impostazioni del canale (`ACTION_CHANNEL_NOTIFICATION_SETTINGS`) dà davvero l'opzione per scavalcare «Non disturbare», e scrivi la scelta in un commento;
  - `openNotificationSettings()` apre `ACTION_APP_NOTIFICATION_SETTINGS`.

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/platform/reminders.test.ts`, con `@capacitor/core` e `@capacitor/local-notifications` finti (`vi.hoisted` + `vi.mock`, come `tests/platform/deviceLock.test.ts`):
- «nel browser non programma niente e dice che le notifiche ci sono»;
- «su Android: cancella i pendenti e programma sul canale important, con at null → tra un secondo»: con `Date.now` finto, `schedule` riceve `{ notifications: [{ id, title: 'Scade domani', body: 'Tesina', channelId: 'important', schedule: { at: <now + 1000>, allowWhileIdle: true } }] }`;
- «il canale si crea prima di programmare»: `createChannel` chiamato prima di `schedule`;
- «se il plugin dà errore, nessuna eccezione».

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/platform/reminders.test.ts`
Expected: FAIL (modulo mancante).

- [ ] **Step 3: Installa il plugin e implementa il modulo TypeScript**

Run: `npm install @capacitor/local-notifications`

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Implementa il plugin Java, la registrazione e il manifest, poi compila l'APK**

Run: il ciclo completo dei Vincoli globali.
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/platform tests/platform android
git commit -m "feat: notifiche locali e canale Importante che può scavalcare Non disturbare"
```

---

### Task 4: Ricalcolo automatico degli avvisi

**Files:**
- Create: `src/ui/reminderSync.ts`
- Modify: `src/App.vue` (avvia il ricalcolo), `src/ui/README.md`
- Test: `tests/ui/reminders.test.ts`

**Interfaces:**
- Consumes:
  - `planReminders`, `reminderTasks`, `markReminded` (Task 2);
  - `scheduleReminders` (Task 3);
  - `onAppVisible` (`src/platform/appLifecycle.ts`);
  - `useLiveQuery`.
- Produces: `useReminderSync(): void`, chiamata una volta in `App.vue`.
  - Una query live legge `reminderTasks()` e `getSetting('reminderTime', '09:00')`. A ogni risultato, e a ogni `onAppVisible`:
    - `planReminders(..., new Date())`;
    - se `mark` non è vuoto, `markReminded(mark)`;
    - `scheduleReminders(reminders)`.
  - Le chiamate non si sovrappongono: se arriva un ricalcolo mentre un altro è in corso, se ne fa uno solo alla fine.
  - `markReminded` riscrive le task e fa ripartire la query, ma al secondo giro `mark` è vuoto, quindi il ciclo si ferma.

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/ui/reminders.test.ts`. Usa `mountApp` con un orologio fisso (mercoledì 9 dicembre, 10:00) e `src/platform/reminders` finto: `scheduleReminders` è un `vi.fn()` che si ricorda l'ultima lista.
- «una task importante con scadenza venerdì: un avviso giovedì alle 9:00». Accendi `important` con `repo.updateTask` → ultima lista con una voce, `at` = 10 dicembre alle 9:00.
- «Review Focus 2: spunta e Annulla». Con una task importante della Giornata con scadenza venerdì: dopo `repo.setDone(entry, true)` l'ultima lista è vuota; dopo l'`undo()` restituito torna con un avviso.
- «cambio dell'orario»: `setSetting('reminderTime', '08:00')` → `at` alle 8:00.
- «al ritorno in primo piano si ricalcola»: con `appLifecycle` finto, chiamare il callback di `onAppVisible` fa ripartire `scheduleReminders`.

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/reminders.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `useReminderSync` e chiamala in `App.vue`**

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde. Se dei test vecchi fanno partire il plugin vero, aggiungi in `tests/setup.ts` un finto di `src/platform/reminders` che non fa niente.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: gli avvisi si ricalcolano da soli quando cambiano le task"
```

---

### Task 5: Importante nel pannello e nella riga della task; permessi e dialog di «Non disturbare»

**Files:**
- Modify:
  - `src/ui/components/TaskSheet.vue`, `src/ui/components/TaskRow.vue`;
  - `src/ui/confirm.ts` e `src/ui/components/ConfirmDialog.vue` (etichetta del pulsante «no»);
  - `src/styles/base.css` se serve.
- Test: `tests/ui/important.test.ts`

**Interfaces:**
- Consumes:
  - `NewTask.important` e `updateTask` (Task 1);
  - `notificationsAllowed`, `requestNotifications`, `dndAllowed`, `openDndSettings` (Task 3);
  - le classi `.switch-row` e `.field-help` che ci sono già.
- Produces:
  - `useConfirm().ask(text, confirmLabel, cancelLabel = 'Annulla')`;
  - **TaskSheet:**
    - sotto la scadenza, il pulsante `role="switch"` «Importante», come «Riservata»;
    - con l'interruttore acceso e senza scadenza, sotto compare `<p class="field-help hint">Aggiungi una scadenza per ricevere l'avviso</p>`, nel colore `on-surface-variant`;
    - con l'interruttore acceso e le notifiche negate, compare «Notifiche spente: attivale per ricevere l'avviso»;
    - salva `important` con la task.
  - **Accendere «Importante»:**
    - se `notificationsAllowed()` è falso, `requestNotifications()`; l'interruttore resta acceso in ogni caso;
    - poi, se l'impostazione `dndPromptShown` non è vera e `dndAllowed()` è falso, `ask(testo del dialog, 'Apri Impostazioni', 'Non ora')`. Con sì, `openDndSettings()`. In entrambi i casi `setSetting('dndPromptShown', true)`.
  - **TaskRow:** se `entry.task.important` e la voce non è fatta, il primo elemento della riga di supporto è `<span class="meta important"><span class="ms" aria-hidden="true">notification_important</span>Importante</span>`.

- [ ] **Step 1: Scrivi i test che falliscono**

`tests/ui/important.test.ts`, con `src/platform/reminders` finto:
- «interruttore Importante: si salva, e la riga mostra campanella e Importante per prima». Il primo `.meta` della riga ha il testo che finisce con «Importante» e contiene `notification_important`.
- «senza scadenza compare l'invito ad aggiungerla».
- «task fatta: Importante sparisce dalla riga ma resta salvato».
- «prima accensione: permesso, poi il dialog con Non ora e Apri Impostazioni; la seconda volta niente dialog»:
  - `ask` mostra il testo esatto;
  - il pulsante «Non ora» c'è;
  - «Apri Impostazioni» chiama `openDndSettings`;
  - dopo, `getSetting('dndPromptShown')` è `true`;
  - una seconda task importante non apre il dialog.
- «notifiche negate: l'interruttore resta acceso e compare Notifiche spente».

- [ ] **Step 2: Esegui i test e verifica che falliscano**

Run: `npx vitest run tests/ui/important.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa il pannello, la riga e `cancelLabel`**

- [ ] **Step 4: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: interruttore Importante, campanella nella riga e permessi degli avvisi"
```

---

### Task 6: Riservata come categoria speciale nella schermata Note

**Files:**
- Modify: `src/ui/screens/NotesScreen.vue`, `src/ui/sheets.ts` (`useNoteSheet`), `src/ui/components/NoteSheet.vue`, `src/App.vue`
- Test: `tests/ui/notes-screen.test.ts`, `tests/ui/note-sheet.test.ts`

**Interfaces:**
- Produces:
  - `useNoteSheet().open(noteId, opts: { categoryId?: string | null; reserved?: boolean } = {})`; `NoteSheet` riceve il prop `reserved` (di base false), il valore di partenza dell'interruttore per una nota nuova;
  - il filtro della schermata Note è `null | 'reserved' | <id di categoria>`;
  - la fila del filtro **compare sempre**: «Tutte», poi «Riservata» (con `shield_lock`), poi le categorie normali;
  - filtro «Riservata» → solo le note con `reserved`;
  - FAB con il filtro «Riservata» → `open(null, { reserved: true })`;
  - una riga riservata ha `.preview` = `<span class="ms" aria-hidden="true">shield_lock</span>Riservata`, al posto di `••••••••`.

- [ ] **Step 1: Adegua e aggiungi i test, e guarda quelli nuovi fallire**
  - In `notes-screen.test.ts`:
    - la riga riservata ha `.preview` con testo che finisce con «Riservata» e contiene `shield_lock`;
    - nessuna riga ha `••••••••`;
    - senza categorie normali, i chip del filtro sono `['Tutte', 'Riservata']`, togliendo i nomi dei glifi;
    - «filtro Riservata: solo le note riservate, di qualunque categoria»;
    - «con il filtro Riservata il + apre una nota con Riservata già acceso». L'interruttore ha `aria-checked="true"`, e senza titolo compare «Serve un titolo per le note riservate».
  - Togli da `notes-screen.test.ts` l'attesa «senza categorie la fila del filtro non c'è».

Run: `npx vitest run tests/ui/notes-screen.test.ts tests/ui/note-sheet.test.ts`
Expected: FAIL nei test nuovi o adeguati.

- [ ] **Step 2: Implementa il filtro, la riga e l'apertura con `reserved`**

- [ ] **Step 3: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 4: Commit**

```bash
git add src tests
git commit -m "feat: Riservata come categoria speciale delle note, con chip di filtro e scudo"
```

---

### Task 7: Sezione «Avvisi» nelle Impostazioni

**Files:**
- Modify: `src/ui/screens/SettingsScreen.vue`
- Test: `tests/ui/settings-export.test.ts`

**Interfaces:**
- Consumes:
  - `getSetting` e `setSetting('reminderTime', 'HH:MM')`;
  - `dndAllowed`, `openDndSettings`, `notificationsAllowed`, `openNotificationSettings` (Task 3);
  - `onAppVisible`.
- Produces:
  - le sezioni diventano `['Avvisi', 'Cestino', 'Importa backup', "Pulizia automatica dell'Archivio", 'Informazioni']`;
  - **«Orario degli avvisi»:** una `set-row` con il valore attuale e un `<input type="time">` (etichettato «Orario degli avvisi») che salva al cambio;
  - **«Avvisi con Non disturbare»:** mostra «Consentiti» o «Non consentiti»; un tocco chiama `openDndSettings()`;
  - **«Notifiche spente»:** compare solo se `notificationsAllowed()` è falso, e un tocco chiama `openNotificationSettings()`;
  - i due stati si rileggono a ogni `onAppVisible`, perché l'utente torna dalle Impostazioni di Android.

- [ ] **Step 1: Scrivi i test che falliscono**
  - Aggiorna «sezioni in ordine…» con «Avvisi» in testa.
  - «orario degli avvisi: si cambia e si salva»: `setValue('08:30')` sull'input → `getSetting('reminderTime')` vale `'08:30'`.
  - «Non disturbare: stato e apertura delle impostazioni»: con `dndAllowed` finto a `false`, la riga dice «Non consentiti» e il tocco chiama `openDndSettings`.
  - «Notifiche spente compare solo se le notifiche sono negate».

Run: `npx vitest run tests/ui/settings-export.test.ts`
Expected: FAIL.

- [ ] **Step 2: Implementa la sezione**

- [ ] **Step 3: Esegui i test e verifica che passino**

Run: `npm test` e `npx vue-tsc --noEmit`
Expected: tutto verde.

- [ ] **Step 4: Commit**

```bash
git add src tests
git commit -m "feat: sezione Avvisi nelle Impostazioni"
```

---

### Task 8: Documenti di design

**Files:**
- Modify:
  - `DESIGN.md`: le categorie speciali, i simboli e il loro colore, l'interruttore «Importante», la riga riservata, il chip «Riservata», la sezione «Avvisi», il dialog;
  - `.impeccable/design.json`: gli stessi componenti e le stesse regole;
  - `mockup/index.html`: la riga e il chip «Riservata», l'interruttore e la campanella di Importante;
  - `README.md`: la sezione «Cosa fa», con le categorie speciali e gli avvisi.

- [ ] **Step 1: Aggiorna i documenti**
- [ ] **Step 2: Controlla il mockup nel Browser.** Usa la configurazione «mockup» di `.claude/launch.json`. Expected: nessun errore in console; la schermata Note mostra il chip «Riservata» e la riga con lo scudo; il pannello della task ha «Importante».
- [ ] **Step 3: Commit**

```bash
git add DESIGN.md .impeccable/design.json mockup README.md
git commit -m "docs: design, mockup e README con le categorie speciali e gli avvisi"
```

---

### Task 9: Verifica finale e prove sul telefono

**Files:**
- Create: `docs/superpowers/handoff-2026-12-19-avvisi.md` (stato, decisioni, prove)
- Modify: `docs/superpowers/README.md`, `docs/superpowers/plans/README.md`

- [ ] **Step 1:** `npm test`, `npx vue-tsc --noEmit`, `npm run build`. Expected: tutto verde.
- [ ] **Step 2:** APK di debug con il ciclo completo. Expected: `BUILD SUCCESSFUL`.
- [ ] **Step 3: Prove sul telefono, con l'utente.** Installare con `adb install -r`, poi controllare:
  - per provare, un orario degli avvisi vicino e una task importante che scade domani: l'avviso arriva all'orario;
  - Importante acceso dopo l'orario: l'avviso arriva subito, una volta sola;
  - con «Non disturbare» attivo: prima senza autorizzazione (silenzioso), poi autorizzato dal dialog (suona);
  - un riavvio del telefono prima dell'avviso: arriva lo stesso;
  - task spuntata o eliminata prima dell'avviso: niente avviso;
  - permesso delle notifiche rifiutato: compare «Notifiche spente».
- [ ] **Step 4: Commit**

```bash
git add docs/superpowers
git commit -m "docs: passaggio di consegne della 1.1, categorie speciali e avvisi"
```

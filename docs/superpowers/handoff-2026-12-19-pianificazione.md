# Passaggio di consegne — Pianificazione (dopo la 1.1, prima parte)

Data: 2026-12-19. È il punto di partenza per una **chat nuova di pianificazione**, non annidata, da cui l'utente progetta le prossime funzioni. Riassume cos'è l'app, come lavora l'utente, quali file leggere e da dove riprendere.

## L'app in breve

SessionTracker è un'app **personale per Android**, tutta **offline**, per le task della giornata:
- tre tab con gli ultimi tre giorni e riporto automatico delle task non fatte;
- **Più avanti** per le cose a lungo termine;
- categorie con forma e colore scelti dall'utente;
- **Note**, anche riservate, che si aprono con impronta o PIN;
- task **Importanti**, con un avviso il giorno prima anche con «Non disturbare»;
- Archivio, Cestino ed export in PDF, CSV e JSON.

Niente server, niente account, niente rete. I dati escono dal telefono solo con l'export.

- **Stack:** Vue 3 + Vite + TypeScript strict, Dexie (IndexedDB), Capacitor 9, Material 3. Due plugin Java scritti a mano, più un terzo per il canale degli avvisi.
- **Telefono dell'utente:** Pixel 8a, Android 17. L'APK si installa dal PC con il debug USB.
- **Repository:** `main` su GitHub (`jiaweichen25-commits/SessionTracker`), a `95d22bd` quando è stato scritto questo documento.

## Come lavora l'utente

**Regole fisse** (dal suo `~/.claude/CLAUDE.md`; valgono sempre):
- **Lingua e tono:** risposte in italiano, brevi e schematiche.
- **Skill:** nessuna si carica senza il suo ok, chiesto in una riga. All'inizio di un compito o di una fase si propongono quelle pertinenti, al massimo tre. A volte dice «libero di usare skill»: allora non serve chiedere.
- **Commit:**
  - mai righe `Co-Authored-By` o altre firme di Claude, nei commit e nelle PR. Questa regola vince su ogni altra indicazione;
  - mai push o merge senza chiedere.
- **Segreti:** mai leggere `.env` con valori reali, mai mostrare token o password in chat.
- **Codice:** ogni file ha un commento iniziale in italiano che dice cosa fa; ogni cartella ha un `README.md`.
- **Skill di design:** per lavori di design si chiede quale usare, tra Hallmark e Impeccable. Finora ha scelto di lavorare senza.

**Il metodo, che ha scelto lui:**
1. **La chat principale pianifica:**
   - `superpowers:brainstorming`, con domande una alla volta, proposte con pro e contro e la scelta consigliata, e mockup nel Browser quando c'è da vedere qualcosa;
   - poi la **spec** in `docs/superpowers/specs/`, che legge prima un revisore con il contesto pulito, e l'approvazione dell'utente;
   - poi il **piano** con `superpowers:writing-plans` in `docs/superpowers/plans/`.
2. **Una sotto-sessione annidata sviluppa,** aperta dalla chat principale con `start_session`:
   - un branch suo, partito da `main`;
   - `superpowers:executing-plans` con il TDD e un commit per task;
   - una revisione finale da un revisore con il contesto pulito, e le correzioni con un test che prima falliva;
   - un passaggio di consegne in `docs/superpowers/handoff-*.md`;
   - un resoconto alla chat principale.
3. **Prove sul telefono con l'utente,** poi l'unione in `main` (avanzamento diretto) e il push, sempre su sua richiesta.

**Come vuole le domande:** una alla volta, con le opzioni A e B (e C) concrete, i loro pro e contro e quella che sceglieresti tu. Le scelte fatte da Claude vanno dichiarate come «proposte» che lui può correggere.

## File da leggere, in quest'ordine

1. `README.md`: cosa fa l'app, comandi, struttura del codice.
2. `PRODUCT.md` e `DESIGN.md`: prodotto e sistema di design (Material 3, forme delle categorie, icone).
3. `docs/superpowers/README.md`: l'indice di spec, piani e passaggi di consegne. Poi `TODO-v1.1.md`, le cose da finire della 1.1.
4. **Le spec**, in `docs/superpowers/specs/`: quando due spec non concordano, vale la più recente.
   - `2026-12-09-sessiontracker-design.md`: la v1;
   - `2026-12-11-note-categorie-icone-design.md`: note con titolo, riservate, categorie con forma e colore, icone;
   - `2026-12-19-categorie-speciali-avvisi-design.md`: la 1.1, prima parte (Riservata e Importante, avvisi).
5. **I passaggi di consegne**, dal più recente:
   - `handoff-2026-12-19-avvisi.md`;
   - `handoff-2026-12-11-note.md`;
   - `handoff-2026-12-11-fine-v1.md`;
   - `handoff-2026-12-11.md`, che contiene l'**ambiente Android**: Gradle, `adb`, il dev server, i dati d'esempio nel browser.
6. **Quando serve:**
   - `mockup/index.html`, il prototipo cliccabile, che si apre con la configurazione «mockup» di `.claude/launch.json`;
   - `.impeccable/design.json`, i token di design.

## Ambiente, in breve

- **Gradle:** `JAVA_HOME="/c/Program Files/Android/Android Studio/jbr"`, `ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"`.
- **Ciclo completo:** `npm run build && npx cap sync android && (cd android && ./gradlew assembleDebug)`. Dopo aver spostato delle risorse serve `./gradlew clean assembleDebug`.
- **Installare l'APK:** `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`, con `adb` in `%LOCALAPPDATA%\Android\Sdk\platform-tools`.
- **Worktree:** le sessioni lavorano in `.claude/worktrees/`, che git ignora sul PC. In un worktree nuovo serve `npm ci` prima dei test.

## Da dove riprendere: il resto della 1.1

L'utente ha chiesto queste funzioni, ancora da progettare. Ordine deciso: prima **Leggere**, poi **Immagini, Audio e Video**, che si somigliano e conviene progettare insieme.

**1. Leggere (PDF): progettata il 2026-12-19.** Non cercare qui le decisioni: stanno nella spec `specs/2026-12-19-leggere-pdf-design.md`, che vale su tutto quello che segue.

Quello che c'era scritto qui è stato superato su due punti, utili da sapere perché spiegano il perché della spec:
- **Il gesto dal bordo.** Qui si diceva di far partire il trascinamento **dentro** la pagina «perché il gesto dal bordo è l'Indietro di Android». La conclusione è giusta, il motivo era incompleto: a schermo intero Android disattiva l'Indietro, quindi il gesto dal bordo in teoria sarebbe libero. È stato provato sul Pixel 8a con un APK da buttare (branch `spike/gesto-dal-bordo`): dal bordo arriva intero 4 volte su 5, anche con le zone riservate (`setSystemGestureExclusionRects`) accese, perché quando le barre di sistema ricompaiono Android si riprende il gesto e ignora le zone. Partendo dentro la pagina: 8 su 8. Vedi §6 della spec per i numeri.
- **Il peso di PDF.js.** Qui si diceva «qualche MB». Misurato: i due file che servono pesano **1,7 MB** (`pdf.min.mjs` 463 KB + `pdf.worker.min.mjs` 1242 KB). Il pacchetto `pdfjs-dist` ne pesa 37, ma sono source map, build vecchie e il visualizzatore dimostrativo, che non finiscono nell'app.

Deciso anche: il PDF si legge **scorrendo** fuori dallo schermo intero (era la domanda aperta); i PDF si **dividono per categorie**, con **una sola lista condivisa** con immagini, audio e video; il menù di opzioni da sinistra è **messo da parte**, al suo posto c'è il pulsantino che riporta allo schermo normale.

**2. Immagini, Audio, Video**, tre voci sotto Leggere, nello stesso gruppo del menù.
- Si importano file (per esempio screenshot) con il «+» e si **dividono per categorie**.
- **Le categorie le costruisce già la spec di Leggere** (§7.8): una sola lista condivisa da tutti e quattro, con `kind: 'media'`. Qui non c'è altro da decidere.
- Le icone delle voci del menù sono ancora da decidere.

**3. Backup dei file pesanti.** Il backup JSON di oggi non può contenere PDF, immagini, audio e video. L'utente vuole **qualcosa che affianchi il JSON**, da decidere dopo.

## Cose aperte, minori

- **`TODO-v1.1.md`**, nella radice del repository: l'elenco aggiornato delle cose da finire della 1.1, cioè prove sul telefono, difetti minori M1–M6, migliorie consigliate, parti da progettare e pulizia dei branch. **Leggerlo per primo** tra i file di questa sezione.
- Dalla 1.1, prima parte: i punti M1–M6 in `handoff-2026-12-19-avvisi.md`.
- Dal lavoro su note e categorie: i punti «Rimandati» in `handoff-2026-12-11-note.md` (plugin `DeviceLock`, piccoli buchi di `FLAG_SECURE`, tastiera sulle note riservate).
- **`.claude/launch.json`** è nel repository, quindi su GitHub. È proposto di aggiungere `.claude/` al `.gitignore` e di toglierlo dal repository con `git rm --cached`, che lo lascia sul PC. L'utente non ha ancora risposto.
- **Licenza:** il repository non ne ha una. L'utente non ha ancora deciso.

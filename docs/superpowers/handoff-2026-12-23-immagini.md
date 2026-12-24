# Passaggio di consegne — 1.1, «Immagini»

Data: 2026-12-23. Segue `handoff-2026-12-19-leggere-pdf.md`.
Per le regole dell'utente e l'ambiente Android vale ancora `handoff-2026-12-11.md`.

## Stato

- **Spec:** `docs/superpowers/specs/2026-12-23-immagini-design.md`, approvata dall'utente con il mockup `mockup/immagini.html`.
- **Piano:** `docs/superpowers/plans/2026-12-23-immagini.md`, 13 task, tutti fatti. Delle prove sul telefono manca solo quella del backup.
- **Esecuzione:** inline (`superpowers:executing-plans`), test prima del codice, un commit per task, poi la revisione di tutto il branch da un revisore con il contesto pulito.
- **Branch:** `claude/immagini-9cf025`, partito da `main` a `b6c441e`. Unito in `main` il 2026-12-24, non caricato su GitHub: lo decide l'utente.
- **Verifiche:** 563 test in 66 file verdi, `npx vue-tsc --noEmit` pulito, APK di debug compilato. Provato nel browser con immagini vere: import di una e di cinque insieme (un HEIC rifiutato), foto da 12 megapixel, screenshot lungo, PNG trasparente, GIF, immagine bassa e larga, zoom, telefono in orizzontale, tema chiaro e scuro.
- **Provato sul Pixel 8a il 2026-12-24,** con l'utente: import di una e di 23 insieme, screenshot lungo, GIF, PNG trasparente, foto ruotata, JPG da 99 e 101 megapixel, scorrimento veloce (25 gesti, zero persi), zoom, rotazione, gesto da sopra i comandi, un PDF in Leggere. Le misure sono in `TODO-v1.1.md`, sezione «Immagini (1.1 terza parte)».
- **Resta da fare** il backup esportato e reimportato: l'utente l'ha rimandato.

## Cosa c'è di nuovo

- **Voce «Immagini» nel menù,** sotto «Leggere», icona `image`.
- **Elenco** con l'anteprima di ogni immagine, filtro per categoria (le stesse categorie di Leggere), «File mancante», pressione lunga per modificare o eliminare.
- **Import:** una sola → il pannello «Nuova immagine» chiede nome e categoria prima di copiare; più d'una → entrano con il nome del file (o la data dell'import, se Android dà solo un numero), la prima scelta in cima, e un messaggio solo alla fine. JPG, PNG, WebP e GIF, fino a 100 megapixel.
- **Schermo intero:** un tocco apre quell'immagine, il dito passa alla successiva nell'ordine dell'elenco; stesso gesto, zoom e comandi dei PDF, più il nome in alto a sinistra.
- **Backup:** schema 5, con schede e anteprime delle immagini. Legge anche da 1 a 4.
- **In Leggere:** a schermo intero la pagina si gira anche partendo da sopra i comandi; uscire durante un import non perde più l'avanzamento; reimportare un backup non cancella più i file dei PDF che stavano nel Cestino da più di 30 giorni, e la conferma dice quanti file andranno persi.

## Come è fatto

| Dove | Cosa |
|---|---|
| `src/core/model.ts` | `Document` è l'unione di PDF e immagine. |
| `src/core/imageFile.ts` | Il formato dai primi byte, il ritaglio, il tetto dei megapixel, il nome di partenza, la frase finale. Funzioni pure. |
| `src/platform/images.ts` | Scelta delle immagini, controllo, anteprima (WebP 160 px), indirizzo per `<img>`. |
| `src/ui/mediaImport.ts` | L'import di PDF e immagini e i file presenti, fuori dalle schermate; la pulizia degli avanzi. |
| `src/ui/components/MediaList.vue`, `MediaThumb.vue` | L'elenco comune a Leggere e Immagini, e l'anteprima. |
| `src/ui/components/FullscreenPager.vue`, `src/ui/usePinchZoom.ts` | Lo schermo intero comune: comandi, gesto e zoom. |
| `src/ui/viewer.ts`, `src/ui/screens/ImageViewerScreen.vue` | Quali immagini si scorrono, fissate all'apertura, e la schermata che le mostra. |

## Crescita dell'APK (misurata, debug)

Con lo stesso JDK e lo stesso SDK, contro `b6c441e`: da 11.923.075 a 11.928.143 byte, **5.068 byte in più**. Nessuna libreria nuova. Per misurare serve una compilazione da zero (`./gradlew assembleDebug --rerun-tasks`): quella incrementale lascia spazio vuoto nell'APK, qui 157 KB. La misura è di prima del nome con la data, che aggiunge poche righe.

## Decisioni prese durante l'esecuzione

- **Corretto un difetto di Leggere che c'era già:** un PDF che non si apriva dopo che si era usciti dal lettore chiudeva un'altra schermata. Rendeva saltuari i test. Costo se sbagliata: nessuno.
- **`read-menu.test.ts` smonta l'app dopo ogni test:** lasciarla montata dava un errore saltuario. Nessuna attesa cambiata.
- **Il pannello di modifica riceve subito il tipo dalla riga:** altrimenti per un attimo il titolo direbbe «Modifica PDF» per un'immagine. Nessun costo.
- **Il tocco che fa ricomparire i comandi non fa mai uscire,** anche se il browser dà quel clic al pulsantino appena ricomparso. Costo se sbagliata: un tocco in più per uscire.
- **I controlli tra un task e l'altro** hanno girato in modo più rapido (stessi test); alla fine si è rilanciato `npm test`.

## Cambiato dopo le prove sul telefono

- **Il nome con la data:** il selettore di foto di Android dà un numero interno al posto del nome («1000001781»). Un nome di sole cifre diventa «Immagine 24 dic, 0:22», poi «(2)», «(3)». Scelto dall'utente. Scritto dopo la revisione finale, con i suoi test: il revisore non l'ha visto.
- **Le anteprime pesano più della stima:** nelle prime quattro immagini vere 7,4 KB di media nel backup, non 3. L'anteprima resta com'è.
- **Il tetto dei 100 megapixel non scatta con i JPG:** la WebView li rimpicciolisce da sola, quindi entrano e si aprono. Resta per PNG, WebP e GIF, non provato sul telefono.

## Revisione finale

Nessun difetto critico. Il revisore ha seguito gli incroci tra import, pulizia, Cestino e backup senza trovare modi di perdere un file.

- **Corretti, con un test che prima falliva:**
  - scorrendo in fretta, un'immagine pesante finita di caricare tardi dava la sua forma, o il suo errore, a quella nuova;
  - una riga tenuta premuta mentre si apriva «Nuova immagine» annullava l'import senza dirlo.
- **Rimandato:** I1 in `TODO-v1.1.md` (il conto dei file persi, se si importa un backup durante un import di immagini).
- **Lasciati come sono:** il conto dei file persi comprende anche quelli nel Cestino (sbaglia per eccesso, come dice la spec); il «+» durante un import non fa niente e non lo dice; un nome oltre 80 caratteri può essere tagliato a metà di un'emoji; Indietro a schermo intero nel lettore di PDF chiude tutto il lettore (era già così).

## Cose di Leggere viste e non corrette

Sono in `TODO-v1.1.md`, «Viste facendo Immagini»: la pagina girata in orizzontale che resta scorsa, il gesto nei primissimi istanti, e le righe dell'elenco attaccate al bordo sinistro.

# Passaggio di consegne — 1.1, «Riservata» in Leggere, Immagini e Audio

Data: 2026-12-25. Segue `handoff-2026-12-24-audio.md`.
Per le regole dell'utente e l'ambiente Android vale ancora `handoff-2026-12-11.md`.

## Stato

- **Spec:** `docs/superpowers/specs/2026-12-25-riservata-media-design.md`, approvata dall'utente. Nessun mockup: i pezzi sono quelli delle Note.
- **Piano:** `docs/superpowers/plans/2026-12-25-riservata-media.md`, 8 task, fatti tutti.
- **Esecuzione:** inline (`superpowers:executing-plans`), test prima del codice, un commit per task, poi la revisione di tutto il branch da un revisore con il contesto pulito.
- **Branch:** `claude/riservata-media-71a6bc`, partito da `main` a `f858494`. Non unito e non caricato su GitHub: lo decide l'utente.
- **Verifiche:** 801 test verdi, `npx vue-tsc --noEmit` pulito, APK di debug compilato. Provati nel browser: gli elenchi di Immagini e Audio, il filtro, il pannello, i due gruppi a schermo intero, il lettore; tema scuro, e chiaro solo in Audio. L'import dal filtro «Riservata» e il PDF riservato solo con i test automatici.
- **Sul telefono non è stato provato niente.** Impronta, screenshot, notifica e schermata di blocco si vedono solo lì: l'elenco è in `TODO-v1.1.md`, «Riservata in Leggere, Immagini e Audio».

## Unire in `main`

In `main` ci sono modifiche in corso, non committate, su categorie, icone e altro: vanno committate prima di unire. Confronto del 2026-12-25:

- **Si uniscono da soli:** `src/core/model.ts`, `src/ui/screens/ImagesScreen.vue`, i README di `src/ui`, `src/ui/components` e `tests/ui`.
- **Da unire a mano, solo testo:** `README.md`, `DESIGN.md` (CRLF), `android/README.md`, `src/platform/README.md` e il commento iniziale di `MainActivity.java`. Vanno tenute le due versioni della riga.

## Cosa c'è di nuovo

- **Interruttore «Riservata»** nel pannello di PDF, immagini e audio, chip di filtro e scudo negli elenchi. Aprire o tenere premuta una riga riservata chiede impronta o PIN.
- **Due gruppi separati:** da un file normale si scorrono solo i normali, da uno riservato solo i riservati, con una sola impronta.
- **Mentre è aperto** niente screenshot; dopo più di un minuto fuori dall'app si torna all'elenco.
- **Audio:** fuori dall'app si legge «Audio riservato», senza autore e copertina. Se suona non si interrompe; in pausa si chiude dopo più di un minuto fuori dall'app, con il punto salvo.
- **Import** dal filtro «Riservata»: i file entrano già riservati.
- **Dati:** database versione 6, backup schema 8 (legge da 1 a 7). Importare un backup vecchio non toglie la protezione.

## Come è fatto

| Dove | Cosa |
|---|---|
| `src/ui/reserved.ts` | Le regole, scritte una volta sola: impronta, schermo protetto, minuto. Le usano anche le Note. |
| `src/ui/components/ReservedSwitch.vue` | La riga con l'interruttore, uguale in tutti i pannelli. |
| `src/ui/components/MediaList.vue` | Chip, scudo, sblocco e gruppi, per tutti gli elenchi. |
| `src/ui/layers.ts`, `closeFrom` | Chiude una schermata con quello che ha sopra. |
| `src/ui/player.ts` | Il titolo fuori dall'app e la chiusura di un audio riservato in pausa. |
| `android/.../AudioService.java` | Toglie autore e copertina, e dice se l'audio è stato zittito solo per un momento. |

## Cosa eredita Video

Elenco, pannello, import, Cestino e backup funzionano da soli aggiungendo il suo `DocumentKind`. Nella sua schermata a tutto schermo deve chiamare `useSecureScreen` e `useRelock`, come `ImageViewerScreen.vue`. Se suonerà in sottofondo vale la spec §7.6.

## Decisioni prese durante l'esecuzione

- **Test più veloci durante il lavoro** (`--pool=vmThreads`, 30 secondi invece di 77). Alla fine è stata rilanciata la suite normale.
- **Una telefonata vale come una pausa, un avviso o il navigatore no:** l'audio zittito per un momento si chiude solo se poi resta fermo.

## Revisione finale

Nessun difetto critico. Corretti tutti e quattro quelli trovati:

- un avviso di un'altra app, arrivato proprio mentre si rientrava, chiudeva l'audio riservato in ascolto (con due test che prima fallivano; la parte Java è da confermare sul telefono);
- una cosa riservata che si apriva ad app già nascosta, per esempio un import lungo, sfuggiva alla regola del minuto (con un test);
- una richiesta di impronta partita ad app già in secondo piano poteva non rispondere mai, e bloccare tutto ciò che è riservato fino al riavvio (Java, senza test);
- due README e due commenti non citavano ancora i file riservati.

**Limiti accettati nella spec:** file e database non sono cifrati; l'originale di un file importato resta nella galleria o in Download; il nome si legge negli elenchi, nella barretta e nel Cestino.

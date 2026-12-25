# Passaggio di consegne — 1.1, «Video»

Data: 2026-12-25. Segue `handoff-2026-12-25-riservata.md`.
Per le regole dell'utente e l'ambiente Android vale ancora `handoff-2026-12-11.md`.

## Stato

- **Spec:** `docs/superpowers/specs/2026-12-25-video-design.md`, approvata dall'utente con il mockup `mockup/video.html`.
- **Piano:** `docs/superpowers/plans/2026-12-25-video.md`, 9 task, fatti tutti.
- **Esecuzione:** inline (`superpowers:executing-plans`), test prima del codice, poi la revisione di tutto il branch da un revisore con il contesto pulito.
- **Branch:** `claude/video-e02460`, partito da `main` a `59566dc`, unito in `main` il 2026-12-26. Unico conflitto: in `DESIGN.md`, nella riga del menù, tenute le due modifiche (il pennino di Note e la pellicola di Video).
- **Verifiche:** 922 test verdi, `npx vue-tsc --noEmit` pulito, APK di debug compilato.
- **Sul Pixel non è stato provato niente.** L'elenco delle prove è in `TODO-v1.1.md`, «Video (1.1 quinta parte)».

## Cosa c'è di nuovo

- **Voce «Video»** nel menù, sotto «Audio», con la pellicola dal centro chiaro (sostituita il 2026-12-26 da angoli e pallino in un cerchio, scelta dall'utente). Elenco con anteprima, durata, categorie sue e «Riservata».
- **Import** con «Annulla» e il controllo dello spazio prima di cominciare. Se si ferma a metà, il messaggio dice quali video mancano. In tutte le sezioni il «+» ora dice «Un'importazione è già in corso.» invece di non fare niente.
- **Lettore** verticale, con i comandi negli stessi posti di Audio: barra, indietro di 10 secondi e avanti di 30, velocità, «Riascolta piano».
- **Schermo intero** che si gira da solo per i video larghi, anche con la rotazione bloccata. Uscendo si torna al lettore, dritto.
- **2× tenendo premuto,** finché non si alza il dito.
- **Il video si ferma** uscendo dall'app, staccando le cuffie o facendo ripartire un audio. Non riparte mai da solo.
- **Dati:** database sempre alla versione 6, backup schema 9 (legge anche da 1 a 8). I file dei video non entrano nel backup.

## Come è fatto

| Dove | Cosa |
|---|---|
| `android/.../VideoFiles.java` | Serve i file alla pagina (`/_video_/…`) un pezzo alla volta. Quello di Capacitor non apre i file oltre 2 GB. |
| `android/.../VideoPlugin.java`, `src/platform/videoPlugin.ts` | Scelta, copia con avanzamento e annullamento, spazio, orientamento, cuffie. |
| `src/platform/videos.ts` | Il controllo di un video e la sua anteprima, e tutto il ponte con il telefono. |
| `src/core/video.ts` | I conti e le frasi: spazio, punto di partenza, nomi mancanti. Funzioni pure. |
| `src/ui/mediaImport.ts` | L'import, comune a immagini, audio e video. |
| `src/ui/useVideoPlayback.ts` | Le regole della riproduzione, senza disegno. |
| `src/ui/screens/VideoPlayerScreen.vue`, `components/VideoControls.vue` | Lettore e schermo intero: è lo stesso `<video>`, quindi passando dall'uno all'altro non si interrompe. |

## Provato sull'emulatore (Android 15, app vera, filmati generati)

- File da 2,63 GB: copia in 9,3 secondi, si apre e salta ovunque. Sul Pixel i tempi vanno misurati.
- «Annulla», app chiusa a metà copia e disco pieno: non resta né la riga né il file.
- Schermo intero con la rotazione bloccata, uscita con pulsante e Indietro, Home e ritorno, schermo spento e riacceso: il video resta fermo sul punto.
- Tasto delle cuffie: con l'app in vista comanda il video, fuori dall'app l'audio. Avviso di cuffie staccate, simulato.
- 2× tenendo premuto, velocità, punto ricordato, tema scuro.

**Non provati da nessuna parte:** telefonata, riprese HDR e 4K, un video preso da un archivio in rete. «Riservata» nei video solo con i test automatici.

## Crescita dell'APK (debug)

Contenuto compresso: da 15.333.920 a 15.350.658 byte, **circa 17 KB in più**. Nessuna libreria nuova.

## Decisioni prese durante l'esecuzione

- **L'anteprima aspetta che il fotogramma sia disegnabile,** al massimo un secondo: `seeked` arriva un attimo prima, e l'anteprima veniva bianca. Costo: se non arriva, c'è l'icona.
- **Il tipo dichiarato è sempre `video/mp4`,** anche per MKV, MOV e WebM: è così che si è provato. Se una WebView futura lo guardasse, si cambia in `VideoFiles.java`.
- **La copia si scrive sul disco davvero prima di dire che è fatta,** perché l'utente può cancellare l'originale subito dopo.
- **«Riascolta piano» e 2× finiscono anche cambiando la velocità,** come in Audio.
- **Una striscia bianca accanto alla fotocamera** a schermo intero si vede solo con WebView vecchie, come già in Leggere e Immagini. Sul Pixel è da guardare.

## Revisione finale

Nessun difetto critico. Corretti i due importanti, con i test:

- fuori dall'app il tasto delle cuffie comandava ancora il video invece dell'audio;
- un originale che arriva da un'altra app un pezzo alla volta poteva essere rifiutato per sbaglio, e una copia interrotta poteva passare per intera. La parte Java è da confermare con un video preso da un archivio in rete.

**Rimandati:** V1 e V2 in `TODO-v1.1.md`.

**Lasciati come sono:** mentre si controlla l'originale, fino a 5 secondi, non si vede ancora niente; dopo un 2× a schermo intero i comandi ricompaiono per un attimo; chiudendo un video riservato l'ultimo fotogramma si vede durante l'animazione d'uscita, come nelle altre sezioni.

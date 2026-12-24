# Passaggio di consegne — 1.1, «Audio»

Data: 2026-12-24. Segue `handoff-2026-12-23-immagini.md`.
Per le regole dell'utente e l'ambiente Android vale ancora `handoff-2026-12-11.md`.

## Stato

- **Spec:** `docs/superpowers/specs/2026-12-24-audio-design.md`, approvata dall'utente con il mockup `mockup/audio.html`.
- **Piano:** `docs/superpowers/plans/2026-12-24-audio.md`, 11 task, fatti tutti tranne le prove sul telefono.
- **Esecuzione:** inline (`superpowers:executing-plans`), test prima del codice, un commit per task, poi la revisione di tutto il branch da un revisore con il contesto pulito.
- **Branch:** `claude/audio-f1f9d8`, partito da `main` a `98549df`. Unito in `main` il 2026-12-24, non caricato su GitHub: lo decide l'utente.
- **Verifiche:** 710 test in 79 file verdi, `npx vue-tsc --noEmit` pulito, APK di debug compilato. Provato nel browser con audio generati: import di più file con uno rotto, «Riascolta piano», passaggio da solo al prossimo, velocità, barretta, tema chiaro e scuro, telefono in orizzontale. Il carattere grande no.
- **Provata una prima volta sul Pixel il 2026-12-24.** Lì è uscito un difetto grave, corretto e riprovato lì: la pausa dalla schermata di blocco chiudeva l'app. In `SessionPlayer`, dentro `AudioService.java`, `pause()` senza il nome del servizio davanti chiamava il lettore stesso, senza fine. I comandi ora sono scritti `AudioService.this.…`: chi ne aggiunge uno faccia lo stesso. Poi 40 minuti di ascolto a telefono bloccato senza un salto, e una pausa di 16 minuti ripresa dalla schermata di blocco, dallo stesso punto. **Per l'utente va bene così** (2026-12-24). Le prove che restano sono in `TODO-v1.1.md`, «Audio (1.1 quarta parte)».

## Cosa c'è di nuovo

- **Voce «Audio» nel menù,** sotto «Immagini», icona Play con le onde (disegnata, `AppIcon.vue`); elenco con durata, categoria e «In ascolto» sull'audio caricato.
- **Import:** uno solo → chiede nome e categoria; più d'uno → entrano con il nome del file. Un file che il telefono non sa leggere viene rifiutato.
- **Lettore:** barra del punto, precedente e prossimo nella categoria, «Riascolta piano» (2 secondi indietro a 0,5×, poi la velocità di prima), velocità da 0,5× a 2× per ogni audio. Alla fine parte il prossimo.
- **Schermo spento e altre app:** suona un servizio Android con Media3, con i comandi in notifica, schermata di blocco e cuffie.
- **Barretta** in tutte le schermate finché un audio è caricato, tranne nel lettore e a schermo intero.
- **Categorie separate per Leggere, Immagini e Audio,** chieste dall'utente a fine lavoro: `CategoryKind` è `task`, `note` o il tipo del documento. Le condivise si dividono con `splitMediaCategories` (`src/core/upgrade.ts`), nel database (versione 5) e nei backup vecchi. **Video:** basta aggiungere il suo `DocumentKind`; chi non lo prevede non compila.
- **Una categoria di Leggere, Immagini o Audio ora si può modificare** tenendola premuta: prima il pannello si chiudeva subito.
- **Backup:** schema 7, con le schede degli audio, il punto raggiunto e le categorie divise. Legge anche da 1 a 6.
- **In Leggere:** le righe dell'elenco hanno il margine di 16 px a sinistra, e l'icona è il libro che si sfoglia (`auto_stories`), scelta dall'utente.

## Come è fatto

| Dove | Cosa |
|---|---|
| `android/.../AudioService.java` | Suona, tiene la playlist, salva il punto ogni 5 secondi. Nessuna regola dipende dalla pagina, che a schermo spento può essere ferma. |
| `android/.../AudioPlayerPlugin.java`, `src/platform/audioPlayer.ts` | Il ponte tra l'app e il servizio. `webAudioPlayer.ts` fa lo stesso nel browser, con le stesse regole. |
| `src/core/audio.ts` | I conti: tempi, velocità, playlist, punto calcolato. Funzioni pure. |
| `src/ui/player.ts` | L'audio caricato, condiviso da tutta l'app: è l'unico che riporta i punti nelle schede. |
| `src/ui/screens/AudioScreen.vue`, `PlayerScreen.vue` | Elenco e lettore. |
| `src/ui/components/MiniPlayer.vue`, `SpeedControl.vue` | La barretta e il numero della velocità. |

## Crescita dell'APK (misurata, debug)

Con lo stesso JDK e lo stesso SDK: da 11.928.379 a 15.434.042 byte, **3.505.663 in più** (circa 3,5 MB). È Media3. La misura vuole una compilazione da zero (`./gradlew assembleDebug --rerun-tasks`): quella incrementale dava quasi 1 MB in più, di spazio vuoto.

## Decisioni prese durante l'esecuzione

- **Il file resta in memoria per gli ultimi 30 secondi,** e «Riascolta piano» torna indietro lì dentro: il metodo previsto dalla spec non andava con molti MP3 a velocità variabile.
- **Se il lettore non parte affatto** si dice «Questo audio non si può riprodurre.». Costo se sbagliata: il messaggio dà la colpa al file.
- **Se il lettore non risponde,** eliminare un audio, importare ed esportare un backup vanno avanti lo stesso. Costo: quel punto raggiunto si perde.
- **Per lo screen reader** il lettore si chiama «Lettore audio», non «Lettore» come nel mockup: quel nome è già del lettore di PDF.
- **Un audio che sparisce** chiude il lettore con quello che ha eventualmente sopra.

## Revisione finale

Nessun difetto critico.

- **Corretti:**
  - trascinando la velocità si poteva salvare quella di un passo prima (con un test che prima falliva);
  - un audio più lungo della durata stimata si chiudeva dopo un minuto dicendo che non si può riprodurre (Java, da confermare sul telefono);
  - finito l'ultimo audio, dopo una pausa lunga «Ricomincia» non faceva niente, e nella scheda finiva il punto sbagliato (Java, da confermare sul telefono).
- **Rimandati:** A1-A4 in `TODO-v1.1.md`.
- **Lasciati come sono:** in un file con la durata stimata troppo corta, un punto oltre la stima riparte dall'inizio; con una troppo lunga può esserci silenzio prima del prossimo; togliendo l'app dalle recenti durante una telefonata l'audio si chiude, con il punto salvo; le altre app possono comandare l'audio e leggerne il titolo, come serve a cuffie e auto; se tutti gli audio dopo sono rotti il lettore si chiude.

# tests/core — test della logica pura

Provano le funzioni di `src/core/` con dati scritti a mano, senza database né interfaccia.

| File | Cosa controlla |
|---|---|
| `dates.test.ts` | Etichette in italiano, scadenze e i loro toni, riporto, backup, date di note e archivio, e i conti dei giorni con l'ora legale. |
| `reminders.test.ts` | Gli avvisi delle task importanti: il giorno prima all'orario, «subito» una volta sola, niente per le task fatte o scadute, avvisi passati da non cancellare, id stabili. |
| `rollover.test.ts` | Quali task passano a oggi: solo le non fatte, nell'ordine, senza doppioni, senza quelle spostate o eliminate. |
| `later.test.ts` | I gruppi di Più avanti e l'ordine dentro ogni gruppo. |
| `theme.test.ts` | Lo schema di colori dal colore del telefono: 18 variabili in `#rrggbb`, diverse tra chiaro e scuro, senza toccare categorie, avvisi e scadenze. |
| `pageTurn.test.ts` | Il gesto per girare pagina: soglia, direzione, prima e ultima pagina, e la fascia dei bordi. |
| `audio.test.ts` | Durate scritte e a parole, giro e limiti delle velocità, punto calcolato (piano, in pausa, oltre la fine, durata ignota), «Riascolta piano», playlist ed estensioni strane. |
| `importText.test.ts` | Per gli audio: il nome di partenza di una scheda e la frase che chiude un import di più file; per i video, anche quali mancano e quali sono da ricontrollare. |
| `video.test.ts` | Se un video è largo, il fotogramma dell'anteprima, il punto da cui si riparte, le dimensioni scritte e lo spazio che manca, nomi ed estensioni. |
| `imageFile.test.ts` | Il formato riconosciuto dai primi byte (HEIC, WAV e file vuoti rifiutati), il ritaglio, il tetto dei megapixel, i nomi strani e la frase finale dell'import. |
| `pdfRender.test.ts` | La scala del disegno (densità fermata a 2, tetto ai pixel del canvas) e la pagina che sta tutta dentro, in verticale come in orizzontale. |
| `serial.test.ts` | La coda dei disegni: uno alla volta, nell'ordine, e un errore che non blocca quelli dopo. |
| `upgrade.test.ts` | I valori di partenza delle schede dei PDF nei backup vecchi: quelli che mancano, e quelli già presenti che non si toccano. |
| `export.test.ts` | CSV con caratteri difficili (`;`, virgolette, a capo, emoji) e PDF valido anche con le emoji. |

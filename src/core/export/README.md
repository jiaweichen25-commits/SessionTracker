# src/core/export — export e import

Trasformano tutti i dati dell'app (un oggetto `BackupData`) in file, e un file JSON di nuovo in dati. Non scrivono file: quello lo fa `src/platform/files.ts`.

| File | Cosa contiene |
|---|---|
| `backup.ts` | Il formato del backup JSON (`BackupData`), `toJson` per scriverlo e `parseBackup` per leggerlo. Rifiuta con un messaggio chiaro un file rotto, di un'altra app o di una versione più nuova (`BackupError`). Versione 5 (schede dei PDF e, dalla 5, delle immagini, non i file): legge anche i backup 1, 2 e 3; `dndPromptShown` resta sul telefono (`LOCAL_SETTINGS`). |
| `csv.ts` | Il CSV per Excel e Fogli Google: separatore `;`, UTF-8 con BOM, righe CRLF, così Excel in italiano lo apre come tabella. |
| `pdf.ts` | Il PDF da leggere, con le sezioni Giornate, Più avanti e Note (jsPDF). L'app lo carica solo quando chiedi un PDF, perché la libreria è pesante. |
| `rows.ts` | Le righe in comune tra CSV e PDF: giornate dalla più recente, task di Più avanti, note; niente elementi eliminati. |

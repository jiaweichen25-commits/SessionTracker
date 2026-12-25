# src/db — il database sul telefono

I dati stanno in IndexedDB, il database del browser (dentro l'app Android è quello della WebView). Si usa tramite la libreria Dexie.

| File | Cosa contiene |
|---|---|
| `schema.ts` | Le tabelle (`categories`, `tasks`, `entries`, `notes`, `documents`, `settings`) e gli indici per cercarle in fretta. Versione 6 (1.1; dalla 6 le schede dei documenti hanno «riservata»): `documents` tiene le schede dei PDF di «Leggere», delle immagini, degli audio e dei video (`kind`); i file veri stanno nella cartella privata, non qui; le categorie sono separate per sezione (`kind`). |
| `repo.ts` | Il repository: l'unico punto da cui l'app legge e scrive. Crea le categorie predefinite, fa il riporto, spunta, riordina, sposta in Più avanti, elimina, gestisce Cestino e Archivio, esporta e importa. Tiene anche le schede dei PDF di «Leggere» (elenco, import, rinomina, Cestino, ripristino; `documentFileNames` serve a riconoscere i file orfani) e, poiché non tocca il filesystem, restituisce i `fileName` da cancellare a chi lo chiama. Per gli avvisi legge le task (`reminderTasks`) e segna le scadenze già avvisate (`markReminded`). |

Regole comuni:

- Niente si cancella subito. Un elemento eliminato riceve la data di eliminazione (`deletedAt`), va nel Cestino e sparisce per sempre dopo 30 giorni.
- Le azioni che si possono annullare restituiscono una funzione `Undo`: la snackbar la chiama quando tocchi "Annulla".
- L'orologio arriva da fuori (`createRepo(db, clock)`), così i test possono fissare il giorno.

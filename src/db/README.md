# src/db — il database sul telefono

I dati stanno in IndexedDB, il database del browser (dentro l'app Android è quello della WebView). Si usa tramite la libreria Dexie.

| File | Cosa contiene |
|---|---|
| `schema.ts` | Le tabelle (`categories`, `tasks`, `entries`, `notes`, `documents`, `settings`) e gli indici per cercarle in fretta. Versione 4 (1.1): `documents` tiene le schede dei PDF di «Leggere»; i file veri stanno nella cartella privata, non qui. |
| `repo.ts` | Il repository: l'unico punto da cui l'app legge e scrive. Crea le categorie predefinite, fa il riporto, spunta, riordina, sposta in Più avanti, elimina, gestisce Cestino e Archivio, esporta e importa. Per gli avvisi legge le task (`reminderTasks`) e segna le scadenze già avvisate (`markReminded`). |

Regole comuni:

- Niente si cancella subito. Un elemento eliminato riceve la data di eliminazione (`deletedAt`), va nel Cestino e sparisce per sempre dopo 30 giorni.
- Le azioni che si possono annullare restituiscono una funzione `Undo`: la snackbar la chiama quando tocchi "Annulla".
- L'orologio arriva da fuori (`createRepo(db, clock)`), così i test possono fissare il giorno.

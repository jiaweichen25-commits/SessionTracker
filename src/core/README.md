# src/core — la logica pura

Funzioni in TypeScript che non usano né Vue né Capacitor né il database. Ricevono dati e restituiscono dati, quindi si testano da sole (`tests/core/`) e potranno servire anche alla futura versione per PC.

| File | Cosa contiene |
|---|---|
| `dates.ts` | Le date come chiavi `'YYYY-MM-DD'` del giorno locale (mai in UTC), i conti sui giorni (anche con l'ora legale) e tutte le etichette in italiano: tab, titoli, scadenze ("Scade oggi", "Entro lun 14"), riporto ("Da ieri"), ultimo backup, date di note e archivio. |
| `model.ts` | I tipi dei dati salvati: categoria, task, voce del giorno (la presenza di una task in un giorno), nota, impostazione; più `EntryView` (voce con task e categoria) e `Undo` (la funzione "Annulla"). |
| `rollover.ts` | Il piano del riporto: quali task non fatte dell'ultimo giorno passano a oggi, e in che ordine. |
| `later.ts` | I gruppi di Più avanti: per categoria, scadenza più vicina in alto, "Senza categoria" in fondo. |
| `theme.ts` | Il colore dinamico: dal colore dello sfondo del telefono ricava lo schema di Material 3 (le variabili CSS di `tokens.css`), chiaro o scuro. Le categorie, `--warn` ed `--error` restano fisse. Da non confondere con `ui/theme.ts`, che sceglie tra tema chiaro e scuro. |
| `export/` | Backup JSON, CSV e PDF (vedi il README della cartella). |

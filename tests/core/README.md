# tests/core — test della logica pura

Provano le funzioni di `src/core/` con dati scritti a mano, senza database né interfaccia.

| File | Cosa controlla |
|---|---|
| `dates.test.ts` | Etichette in italiano, scadenze e i loro toni, riporto, backup, date di note e archivio, e i conti dei giorni con l'ora legale. |
| `rollover.test.ts` | Quali task passano a oggi: solo le non fatte, nell'ordine, senza doppioni, senza quelle spostate o eliminate. |
| `later.test.ts` | I gruppi di Più avanti e l'ordine dentro ogni gruppo. |
| `export.test.ts` | CSV con caratteri difficili (`;`, virgolette, a capo, emoji) e PDF valido anche con le emoji. |

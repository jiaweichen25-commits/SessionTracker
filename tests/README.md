# tests — i test automatici

Si eseguono con `npm test` (Vitest). Girano senza browser né telefono:

- `happy-dom` simula la pagina;
- `fake-indexeddb` simula il database;
- Capacitor, dove serve, è sostituito da finti oggetti (`vi.mock`).

Quasi tutti i test fissano l'orologio a mercoledì 9 dicembre 2026, alle 10.

| Cartella o file | Cosa contiene |
|---|---|
| `setup.ts` | Eseguito prima di ogni file di test: attiva il finto IndexedDB e il fuso orario di Roma. |
| `core/` | Test della logica pura: date, riporto, Più avanti, export. |
| `db/` | Test del repository sul database: azioni, riporto, Cestino, Archivio, backup. |
| `platform/` | Test del tasto Indietro e del salvataggio dei file, sul web e su Android finto. |
| `ui/` | Test dell'interfaccia: montano l'app e la usano come farebbe una persona. |
| `fixtures/` | Dati di esempio uguali a quelli del mockup, usati dai test dell'interfaccia. |

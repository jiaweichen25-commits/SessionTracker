# src — il codice dell'app

Qui c'è tutto il codice che finisce nell'app. Le sottocartelle sono i quattro livelli descritti nel README principale.

| Cartella o file | Cosa contiene |
|---|---|
| `core/` | Logica pura in TypeScript (date, riporto, Più avanti, export), senza Vue né Capacitor. |
| `db/` | Database IndexedDB (Dexie) e repository con tutte le letture e le scritture. |
| `platform/` | Funzioni che cambiano tra Android e browser: tasto Indietro, file, archiviazione persistente. |
| `styles/` | Colori, caratteri e classi CSS presi dal mockup e da DESIGN.md. |
| `ui/` | Interfaccia Vue: schermate, componenti e stato condiviso dell'interfaccia. |
| `main.ts` | Punto di partenza: carica font e stili, sceglie il tema chiaro o scuro, prepara il database e monta l'app. |
| `App.vue` | Il componente radice: la giornata, le schermate che si aprono sopra, il menù, i pannelli, la snackbar e le conferme. |
| `env.d.ts` | Dichiarazioni di tipo per TypeScript: i file `.vue` e la costante `__APP_VERSION__`. |

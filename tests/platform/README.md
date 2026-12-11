# tests/platform — test dello strato piattaforma

Provano `src/platform/` sia come nel browser sia come su Android. Per Android, `@capacitor/core` e i plugin sono sostituiti da finti oggetti che registrano le chiamate.

| File | Cosa controlla |
|---|---|
| `backButton.test.ts` | Esc e il tasto Indietro del browser; la cronologia del browser quando si aprono e chiudono i livelli; su Android, Indietro che chiude un livello alla volta e poi mette l'app in secondo piano. |
| `textZoom.test.ts` | La dimensione del testo presa dal telefono su Android, e niente nel browser. |
| `files.test.ts` | Il download sul web e, su Android, il file scritto nella cache e passato al menù Condividi. |

# src/styles — gli stili globali

I fogli di stile che valgono per tutta l'app, presi dal mockup approvato e da `DESIGN.md`. Gli stili che servono a un solo componente stanno invece dentro quel componente, nel blocco `<style scoped>`.

| File | Cosa contiene |
|---|---|
| `tokens.css` | Le variabili di colore e di movimento di Material 3, nel tema chiaro (`:root`) e scuro (`[data-theme=dark]`). Tra queste ci sono i 13 colori delle categorie (`--cat-1` … `--cat-13`; il 6 non si sceglie più), l'arancio degli avvisi (`--warn`) e il rosso delle scadenze passate (`--error`). `--status-h` e `--nav-h` sono lo spazio delle barre di sistema di Android, in alto e in basso. |
| `base.css` | Le classi dei componenti, condivise da molte schermate: barra in alto, tab, righe, caselle, FAB, snackbar, menù, pannello, chip, pulsanti, selettore di data, righe delle impostazioni e animazioni delle schermate. |

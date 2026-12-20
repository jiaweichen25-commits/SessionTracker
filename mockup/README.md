# mockup — il mockup approvato

| File | Cosa contiene |
|---|---|
| `index.html` | Il mockup cliccabile della Giornata, di Più avanti, delle Note (filtro per categoria, note riservate), del menù, dei pannelli della task, della nota e della categoria (aperto da «Nuova» o tenendo premuto un chip) e del selettore di data, con dati d'esempio inventati. È il riferimento per aspetto, testi e comportamento: l'app ne riprende markup, CSS e testi. Non fa parte dell'app. |
| `leggere.html` | Il mockup di **«Leggere»** (1.1, seconda parte, ancora da costruire): elenco dei PDF con filtro per categoria, importazione con l'avanzamento, riga «File mancante», lettore a scorrimento e schermo intero con il gesto per girare pagina. I PDF sono finti, disegnati in CSS: non apre file veri. Serve a provare il comportamento prima di scrivere il codice. Riferimento: `docs/superpowers/specs/2026-12-19-leggere-pdf-design.md`. |
| `icona-piu-avanti.html` | Banco di prova per l'**icona di «Più avanti»**: cursori per asta, punta e apertura del cerchio, con il disegno che si aggiorna subito accanto all'icona di Giornata e alle grandezze vere (24 e 40 px). In fondo dà i numeri e l'SVG già pronto per `src/ui/components/LaterIcon.vue`. Serve a scegliere la forma senza giri di prove. |

Per aprirlo basta un server statico sulla cartella, per esempio la configurazione "mockup" in `.claude/launch.json` (porta 8765).

Alcuni parametri nell'indirizzo preparano uno stato preciso:

- `tema=scuro`;
- `stato=vuoto` o `stato=primo-avvio`;
- `giorno=0|1|2`;
- `vista=piu-avanti` o `vista=note`;
- `menu=1`;
- `pannello=nuova|modifica`;
- `data=1`;
- `statico` (senza animazioni).

Il mockup carica font e icone da Google Fonts. L'app invece li include, senza nessuna chiamata di rete.

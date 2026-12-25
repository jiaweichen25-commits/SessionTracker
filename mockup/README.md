# mockup — il mockup approvato

| File | Cosa contiene |
|---|---|
| `index.html` | Il mockup cliccabile della Giornata, di Più avanti, delle Note (filtro per categoria, note riservate), del menù, dei pannelli della task, della nota e della categoria (aperto da «Nuova» o tenendo premuto un chip) e del selettore di data, con dati d'esempio inventati. È il riferimento per aspetto, testi e comportamento: l'app ne riprende markup, CSS e testi. Per le forme e i colori delle categorie vale `DESIGN.md`: sono cambiati il 2026-12-25. Non fa parte dell'app. |
| `leggere.html` | Il mockup di **«Leggere»** (1.1, seconda parte): elenco dei PDF con filtro per categoria, importazione con l'avanzamento, riga «File mancante», lettore a scorrimento e schermo intero con il gesto per girare pagina. I PDF sono finti, disegnati in CSS: non apre file veri. Serve a provare il comportamento prima di scrivere il codice. Riferimento: `docs/superpowers/specs/2026-12-19-leggere-pdf-design.md`. |
| `immagini.html` | Il mockup di **«Immagini»** (1.1, terza parte, costruita): elenco con le anteprime, pannello del nome appena scelta un'immagine, import di più immagini insieme, schermo intero in cui si scorre da un'immagine all'altra. Le immagini in elenco sono disegnate; il «+» ne apre di vere, che non escono dalla pagina. Riferimento: `docs/superpowers/specs/2026-12-23-immagini-design.md`. |
| `audio.html` | Il mockup di **«Audio»** (1.1, quarta parte): elenco con la durata, import con o senza la domanda del nome, lettore con precedente e prossimo della categoria, «Riascolta piano» e la velocità da toccare o trascinare, e la barretta che segue in Giornata e in Leggere. Gli audio in elenco ripetono una voce di prova generata al computer; il «+» ne apre di veri, che non escono dalla pagina. Riferimento: `docs/superpowers/specs/2026-12-24-audio-design.md`. |
| `video.html` | Il mockup di **«Video»** (1.1, quinta parte): elenco con le anteprime, import che si può annullare, lettore, schermo intero che si gira da solo per i video larghi, pannello della pressione lunga. I video in elenco sono due filmati finti di un minuto, senza suono; il «+» ne apre di veri, che non escono dalla pagina. Riferimento: `docs/superpowers/specs/2026-12-25-video-design.md`. |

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

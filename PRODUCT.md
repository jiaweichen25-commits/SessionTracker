# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Stack

Vue 3 + Vite + TypeScript, impacchettata come app Android con Capacitor (APK installato dal PC, niente Play Store). Dati in IndexedDB tramite Dexie. Vue + Capacitor scelti dall'utente; TypeScript e Dexie proposti e approvati nella spec. L'interfaccia è web dentro la WebView di Capacitor, ma segue le convenzioni Android per scelta dell'utente.

## Users

Un solo utente: il proprietario, uno studente. Tiene traccia di tutto quello che fa durante la giornata, non solo al computer: studio (slide, compiti con scadenza "entro lunedì"), progetti (es. ProgettoArcieri2), programmazione, videogiochi, video da finire, altro. Usa l'app sul suo telefono Android, a sprazzi, durante tutta la giornata.

## Product Purpose

App personale per segnare le task della giornata, lavorarci (tutte insieme, non una alla volta) e barrarle quando sono fatte. Le task non fatte si ricopiano da sole nel giorno dopo; le cose a lungo termine stanno in "Più avanti" finché non è il momento; le scadenze restano sotto controllo.

Successo: l'utente la usa ogni giorno senza fatica, senza manutenzione a mano e senza che i suoi dati escano dal telefono.

## Positioning

Non è una lista di cose da fare generica: l'unità è la giornata. Ogni giorno è una tabella, le ultime 3 giornate sono tab, le task non finite passano da sole al giorno dopo con l'indicazione "(da ieri)" o "(da N giorni)", e le cose a lungo termine vivono in una lista separata raggiungibile solo dal menù. Tutto offline e privato: niente account, niente server, niente backup automatico su cloud. Strumento personale, non un prodotto per altri.

## Operating Context

- Telefono Android, usato a sprazzi: a casa, a scuola, al PC.
- Le task del giorno si portano avanti in parallelo.
- Scadenze scolastiche a pochi giorni; obiettivi a lungo termine anche a mesi.
- Backup solo manuale con export JSON; export PDF e CSV per leggere i dati su telefono e portatile.
- Spec completa e approvata: `docs/superpowers/specs/2026-12-09-sessiontracker-design.md`.

## Capabilities and Constraints

Prima versione (v1), dalla spec approvata:

- Giornata a tutto schermo; in alto 3 tab con gli ultimi 3 giorni, oggi compreso; si cambia giorno toccando la tab o scorrendo.
- Task con titolo, categoria facoltativa (Studio, Progetti, Distrazioni, più quelle create dall'utente) e scadenza facoltativa.
- Due stati: da fare, fatta (barrata, resta nel giorno come traccia). Nessuno stato "in corso".
- Riporto automatico delle non fatte al giorno dopo; priorità = ordine della lista, riordinabile trascinando.
- "Più avanti": task a lungo termine create lì, divise per categoria, ordinate per scadenza; "Porta in oggi" e "Rimanda a Più avanti"; pallino nel menù se una scadenza è entro 7 giorni.
- Menù laterale apribile: Più avanti, Note, Archivio, Esporta (con "Ultimo backup: N giorni fa"); ingranaggio delle Impostazioni in basso a sinistra.
- Note brevi, Archivio dei giorni vecchi in sola lettura, Cestino che si svuota dopo 30 giorni, Esporta PDF/CSV/JSON, Importa backup.

Aggiunto nella 1.1 (seconda parte), dalla spec `docs/superpowers/specs/2026-12-19-leggere-pdf-design.md`:

- **Leggere:** importare PDF dal telefono e leggerli dentro l'app. Elenco diviso per categorie sue (anche Immagini e Audio hanno ognuna le proprie, e così il futuro Video), lettura a scorrimento con le pagine una sotto l'altra, e schermo intero con una pagina alla volta che si gira trascinando il dito dentro la pagina (mai dal bordo: lì il gesto appartiene ad Android). Il file viene copiato nella cartella privata dell'app, a pezzi, senza limiti di dimensione; il backup JSON porta le schede, non i file.

Aggiunto nella 1.1 (terza parte), dalla spec `docs/superpowers/specs/2026-12-23-immagini-design.md`:

- **Immagini:** importare screenshot e foto dal telefono (JPG, PNG, WebP, GIF) e guardarli dentro l'app. Importandone una si scelgono subito nome e categoria; importandone più d'una entrano con il nome del file. Se il telefono dà solo un numero al posto del nome, si usa la data dell'import. Elenco con anteprima, categorie condivise con Leggere, e schermo intero con lo stesso gesto e lo stesso zoom dei PDF. Il backup JSON porta le schede e le anteprime, non i file.

Aggiunto nella 1.1 (quarta parte), dalla spec `docs/superpowers/specs/2026-12-24-audio-design.md`:

- **Audio:** importare audio dal telefono (podcast, lezioni, vocali) e ascoltarli dentro l'app, anche a schermo spento o usando altro. Ogni audio ricorda il punto raggiunto e la sua velocità, da 0,5× a 2×. «Riascolta piano» torna indietro di 2 secondi a 0,5×, per una parola non capita, poi riprende da solo la velocità di prima. La categoria fa da playlist: precedente, prossimo, e alla fine di un audio parte quello dopo. Una barretta in basso segue in tutte le schermate. Il backup JSON porta le schede con il punto raggiunto, non i file.

Vincoli: tutto offline; nessun server, hosting o chiamata di rete; backup automatico di Android su Google Drive disattivato; interfaccia in italiano; stesso codice Vue riusabile per la futura versione PC (web); dati pronti per una futura sincronizzazione.

Fuori dalla v1: avvisi delle scadenze (v1.1), versione PC e sincronizzazione (v2), cronometro, widget, statistiche, account, iPhone, Play Store, task in giorni futuri.

Termini: "task", "giornata", "Più avanti", "categoria" o "etichetta", "fatta", "(da ieri)", "Distrazioni".

## Brand Commitments

- Nome: SessionTracker.
- Interfaccia in italiano.
- "Triviale" rifiutato dall'utente: la categoria si chiama "Distrazioni".
- Stile "liscio" (parola dell'utente): minimale, niente interfaccia carica.
- Aspetto: lo standard Android (Material 3), scelto dall'utente al posto di un mondo visivo proprio; convenzioni seguite fino in fondo, senza stravaganze. Livello di cura di riferimento: Microsoft To Do e Todoist.

## Evidence on Hand

- Contenuti d'esempio dati dall'utente: slide da studiare, ProgettoArcieri2, programmazione, videogiochi, video da finire; scadenze tipo "entro lunedì"; cose da fare "entro qualche mese".
- Nessun logo, icona o altro asset grafico.
- Nessun dato reale: nel mockup i dati sono d'esempio, inventati.

## Product Principles

1. Il giorno è l'unità: si vede e si usa una giornata alla volta.
2. Zero manutenzione: date, riporti e pulizie li fa l'app.
3. I dati restano sul telefono: escono solo con un export voluto.
4. Pochi tocchi: segnare, barrare e spostare una task deve essere immediato.
5. Minimale ora, espandibile dopo (avvisi, PC, cronometro) senza rifare la base.

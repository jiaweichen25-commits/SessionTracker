# Product

<!-- impeccable:product-schema 1 -->

Il perché del prodotto e i suoi vincoli. Le funzioni sono nel `README.md`, l'aspetto in `DESIGN.md`, le decisioni nelle spec in `docs/superpowers/specs/`.

## Platform

android

## Stack

Vue 3 + Vite + TypeScript, impacchettata come app Android con Capacitor. Dati in IndexedDB tramite Dexie. L'interfaccia è web, ma segue le convenzioni Android.

## Users

Un solo utente: il proprietario, uno studente. Usa l'app sul suo telefono Android, a sprazzi, durante tutta la giornata: a casa, a scuola, al PC. Ci segna studio, progetti e svago.

## Product Purpose

Segnare le task della giornata, portarle avanti insieme e barrarle quando sono fatte. Quelle non fatte passano da sole al giorno dopo; quelle a lungo termine stanno in «Più avanti». Accanto alle task, le note e i file che servono: PDF, immagini e audio, poi i video.

Successo: l'utente la usa ogni giorno senza fatica, senza manutenzione a mano e senza che i suoi dati escano dal telefono.

## Positioning

Non è una lista di cose da fare generica: l'unità è la giornata. È uno strumento personale, non un prodotto per altri.

## Capabilities and Constraints

- Tutto offline: nessun server, account o chiamata di rete.
- I dati escono solo con un export voluto; il backup automatico di Android su Google Drive è spento.
- Una task è da fare o fatta: nessuno stato «in corso».
- Lo stesso codice Vue deve poter servire per una futura versione PC, con i dati pronti per una sincronizzazione.
- Fuori per ora: versione PC e sincronizzazione (v2), cronometro, widget, statistiche, iPhone, Play Store, task in giorni futuri.

## Brand Commitments

- Nome: SessionTracker. Interfaccia in italiano.
- Stile «liscio» (parola dell'utente): minimale, niente interfaccia carica.
- Aspetto: lo standard Android (Material 3), senza stravaganze. Livello di cura di riferimento: Microsoft To Do e Todoist.

## Product Principles

1. Il giorno è l'unità: si vede e si usa una giornata alla volta.
2. Zero manutenzione: date, riporti e pulizie li fa l'app.
3. I dati restano sul telefono.
4. Pochi tocchi: segnare, barrare e spostare una task deve essere immediato.
5. Minimale ora, espandibile dopo senza rifare la base.

/**
 * Preparazione comune: Vitest la esegue prima di ogni file di test (vedi `setupFiles` in vite.config.ts).
 * Attiva un IndexedDB finto, in memoria, così Dexie funziona anche senza browser,
 * e fissa il fuso orario di Roma, così le date si comportano come sul telefono.
 */
import 'fake-indexeddb/auto'

// Stesso fuso su ogni computer: il test dell'ora legale (Review Focus 1, in tests/core/dates.test.ts) conta sul cambio d'ora del 29 marzo 2026.
process.env.TZ = 'Europe/Rome'

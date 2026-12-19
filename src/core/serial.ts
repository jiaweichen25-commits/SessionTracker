/**
 * Una coda che fa girare un lavoro alla volta, nell'ordine in cui arrivano.
 * La usa il lettore per i disegni: PDF.js rifiuta due `render()` insieme sullo stesso canvas
 * («Cannot use the same canvas during multiple render operations») e il secondo rovinerebbe il primo.
 */

/**
 * Crea una coda. `run(job)` restituisce una promessa che finisce quando quel lavoro è finito;
 * un lavoro che fallisce restituisce il suo errore a chi l'ha messo in coda, senza bloccare quelli dopo.
 */
export function serialQueue(): (job: () => Promise<void>) => Promise<void> {
  // La catena di tutti i lavori: ogni nuovo lavoro si attacca in fondo.
  let last: Promise<void> = Promise.resolve()
  return job => {
    // `catch` sulla coda, non sul risultato: un errore non deve rompere la catena per i lavori dopo.
    const next = last.then(job)
    last = next.catch(() => {})
    return next
  }
}

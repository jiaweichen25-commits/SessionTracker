/**
 * L'archiviazione persistente, che protegge i dati dell'app quando lo spazio sul telefono scarseggia.
 * La chiama main.ts all'avvio, senza aspettare la risposta.
 */
/** Chiede al browser (la WebView di Android) di non cancellare i nostri dati IndexedDB quando lo spazio scarseggia. Restituisce true se i dati sono protetti. */
export async function requestPersistence(): Promise<boolean> {
  const storage = navigator.storage
  if (!storage?.persist) return false
  try {
    if (await storage.persisted()) return true
    return await storage.persist()
  } catch {
    return false
  }
}

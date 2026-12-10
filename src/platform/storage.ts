/** Asks the browser (the Android WebView) not to evict our IndexedDB data when storage runs low. */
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

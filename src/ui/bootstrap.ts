/**
 * Prepara i dati all'avvio, prima che compaia l'interfaccia.
 * La chiamano main.ts all'apertura dell'app e le Impostazioni dopo l'import di un backup.
 */

import type { Repo } from '../db/repo'

/**
 * Lavori di avvio, uno dopo l'altro: categorie predefinite (se mancano), Cestino scaduto,
 * pulizia automatica dell'Archivio, infine il riporto. Del repository chiede solo i quattro metodi che usa.
 */
export async function bootstrap(repo: Pick<Repo, 'ensureDefaults' | 'purgeTrash' | 'applyArchiveAutoClean' | 'runRollover'>): Promise<void> {
  await repo.ensureDefaults()
  await repo.purgeTrash()
  await repo.applyArchiveAutoClean()
  await repo.runRollover()
}

/**
 * Prepara i dati all'avvio, prima che compaia l'interfaccia.
 * La chiamano main.ts all'apertura dell'app e le Impostazioni dopo l'import di un backup.
 */

import type { Repo } from '../db/repo'

/**
 * Lavori di avvio, uno dopo l'altro: categorie predefinite (se mancano), Cestino scaduto, riporto,
 * infine la pulizia automatica dell'Archivio. Il riporto viene prima: dopo un'assenza più lunga del periodo di pulizia,
 * le task non finite devono arrivare a oggi prima che la loro giornata vada nel Cestino.
 * Del repository chiede solo i quattro metodi che usa.
 */
export async function bootstrap(repo: Pick<Repo, 'ensureDefaults' | 'purgeTrash' | 'applyArchiveAutoClean' | 'runRollover'>): Promise<void> {
  await repo.ensureDefaults()
  await repo.purgeTrash()
  await repo.runRollover()
  await repo.applyArchiveAutoClean()
}

import type { Repo } from '../db/repo'

/** Startup housekeeping, one step after the other: categories, expired trash, archive auto-clean, then the carry-over. */
export async function bootstrap(repo: Pick<Repo, 'ensureDefaults' | 'purgeTrash' | 'applyArchiveAutoClean' | 'runRollover'>): Promise<void> {
  await repo.ensureDefaults()
  await repo.purgeTrash()
  await repo.applyArchiveAutoClean()
  await repo.runRollover()
}

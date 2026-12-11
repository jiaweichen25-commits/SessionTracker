/**
 * Porta ai componenti il repository dei dati (definito in src/db/repo.ts), senza che lo importino direttamente.
 * main.ts lo fornisce con app.provide(RepoKey, repo) e ogni componente lo prende con useRepo().
 * Così i test possono montare l'app su un database di prova.
 */

import { inject, type InjectionKey } from 'vue'
import type { Repo } from '../db/repo'

/** La chiave con cui main.ts (e i test) forniscono il repository all'app. */
export const RepoKey: InjectionKey<Repo> = Symbol('repo')

/** Il repository fornito all'app. Se manca è un errore di montaggio, e si ferma subito con un messaggio chiaro. */
export function useRepo(): Repo {
  const repo = inject(RepoKey)
  if (!repo) throw new Error('Repository non fornito: usa app.provide(RepoKey, repo)')
  return repo
}

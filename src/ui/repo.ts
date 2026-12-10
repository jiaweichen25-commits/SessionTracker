import { inject, type InjectionKey } from 'vue'
import type { Repo } from '../db/repo'

export const RepoKey: InjectionKey<Repo> = Symbol('repo')

export function useRepo(): Repo {
  const repo = inject(RepoKey)
  if (!repo) throw new Error('Repository non fornito: usa app.provide(RepoKey, repo)')
  return repo
}

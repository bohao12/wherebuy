import { getDb } from './db';
import { createRepo, type Repo } from './repo';

// The database connection is shared across hot reloads (see getDb); the repo is per module
// instance so code changes to repo.ts take effect without restarting the dev server.
let repo: Repo | undefined;

/** Server-side data access. Call only from server components, server actions or route handlers. */
export function getRepo(): Repo {
  repo ??= createRepo(getDb());
  return repo;
}

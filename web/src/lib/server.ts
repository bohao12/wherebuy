import { getDb } from './db';
import { createRepo, type Repo } from './repo';

const g = globalThis as unknown as { __wherebuyRepo?: Repo };

/** Server-side data access. Call only from server components, server actions or route handlers. */
export function getRepo(): Repo {
  g.__wherebuyRepo ??= createRepo(getDb());
  return g.__wherebuyRepo;
}

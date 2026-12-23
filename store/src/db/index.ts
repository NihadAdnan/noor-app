import "server-only";
import { open, type Db } from "./open";
import * as schema from "./schema";

/*
 * Postgres.
 * - Production: Supabase (DATABASE_URL=postgresql://…pooler.supabase.com:5432/postgres).
 * - Local: an embedded Postgres (PGlite) kept in ./data/pglite, created by `npm run db:setup`.
 */

// Reuse one client across hot reloads in development.
const g = globalThis as unknown as { __db?: Db };
export const db = g.__db ?? (g.__db = open());
export { schema };

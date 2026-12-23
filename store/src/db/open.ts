import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;

/** Local embedded database folder, used when DATABASE_URL is not a postgres:// URL. */
export const LOCAL_DB_DIR = "./data/pglite";

export function isRemote(url = process.env.DATABASE_URL) {
  return !!url && /^postgres(ql)?:\/\//.test(url);
}

/** Opens the store database (shared by the app and the seed script). */
export function open(): Db {
  const url = process.env.DATABASE_URL;
  if (isRemote(url)) {
    // prepare:false keeps it working behind Supabase's connection pooler.
    const client = postgres(url!, { max: 5, prepare: false, idle_timeout: 30, connect_timeout: 15 });
    return drizzlePostgres(client, { schema });
  }
  // Both drivers expose the same query builder; type it as one so callers need no branches.
  return drizzlePglite(new PGlite(LOCAL_DB_DIR), { schema }) as unknown as Db;
}

import "server-only";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

/*
 * libSQL / SQLite.
 * - Production: a Turso database (DATABASE_URL=libsql://…, DATABASE_AUTH_TOKEN=…), which
 *   survives restarts of the free Render instance.
 * - Local: a plain file (DATABASE_URL=file:./data/store.db), created by `npm run db:setup`.
 */
const url = process.env.DATABASE_URL ?? "file:./data/store.db";

function open() {
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  if (url.startsWith("file:")) {
    void client.execute("PRAGMA foreign_keys = ON").catch(() => undefined);
  }
  return drizzle(client, { schema });
}

// Reuse one client across hot reloads in development.
const g = globalThis as unknown as { __db?: ReturnType<typeof open> };
export const db = g.__db ?? (g.__db = open());
export { schema };

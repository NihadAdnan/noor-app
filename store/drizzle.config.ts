import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL;
const remote = !!url && /^postgres(ql)?:\/\//.test(url);

export default defineConfig({
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  // Supabase (or any Postgres) in production; embedded PGlite folder locally.
  ...(remote ? { dbCredentials: { url: url! } } : { driver: "pglite", dbCredentials: { url: "./data/pglite" } }),
});

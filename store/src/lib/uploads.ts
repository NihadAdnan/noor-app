import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { randomToken } from "./secret";

/*
 * Uploaded product photos are stored IN THE DATABASE (table "uploads"), because the
 * free hosting disk is wiped on every restart. They're served by /uploads/<name>
 * with a one-year cache, so each photo is read from the database rarely.
 */
const MAX_BYTES = 4 * 1024 * 1024;

export const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

function sniff(b: Buffer): keyof typeof MIME | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

/** Saves JPEG/PNG/WebP files up to 4 MB; returns their public URLs. Other files are skipped. */
export async function saveImages(files: File[]) {
  const urls: string[] = [];
  const skipped: string[] = [];
  for (const f of files) {
    if (!f || f.size === 0) continue;
    if (f.size > MAX_BYTES) {
      skipped.push(`${f.name} (over 4 MB)`);
      continue;
    }
    const buf = Buffer.from(await f.arrayBuffer());
    const ext = sniff(buf);
    if (!ext) {
      skipped.push(`${f.name} (not a JPEG, PNG or WebP image)`);
      continue;
    }
    const name = `${randomToken(12)}.${ext}`;
    await db.insert(schema.uploads).values({ name, mime: MIME[ext], data: buf });
    urls.push(`/uploads/${name}`);
  }
  return { urls, skipped };
}

export async function readImage(name: string) {
  return (await db.select().from(schema.uploads).where(eq(schema.uploads.name, name)).then((r) => r[0])) ?? null;
}

import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomToken } from "./secret";

/** Product photos live next to the database so they survive rebuilds. Back this folder up. */
export const UPLOAD_DIR = path.resolve(path.dirname(process.env.DATABASE_PATH ?? "./data/store.db"), "uploads");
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
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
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
    await fs.writeFile(path.join(UPLOAD_DIR, name), buf);
    urls.push(`/uploads/${name}`);
  }
  return { urls, skipped };
}

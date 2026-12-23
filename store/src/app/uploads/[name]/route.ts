import fs from "node:fs/promises";
import path from "node:path";
import { MIME, UPLOAD_DIR } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** Serves uploaded product photos: /uploads/<random>.<jpg|png|webp> */
export async function GET(_req: Request, ctx: RouteContext<"/uploads/[name]">) {
  const { name } = await ctx.params;
  const m = /^([A-Za-z0-9_-]+)\.(jpg|png|webp)$/.exec(name);
  if (!m) return new Response("Not found", { status: 404 });
  try {
    const data = await fs.readFile(path.join(UPLOAD_DIR, name));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": MIME[m[2]],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

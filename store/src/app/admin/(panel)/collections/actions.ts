"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { slugify } from "@/lib/format";
import { saveImages } from "@/lib/uploads";

const { collections, collectionProducts } = schema;

function date(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const d = new Date(`${s}T00:00:00+06:00`); // dates are entered in Bangladesh time
  return Number.isNaN(+d) ? null : d;
}

export async function saveCollection(id: number | null, formData: FormData) {
  await requireAdmin();
  const back = id ? `/admin/collections/${id}` : "/admin/collections/new";
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) redirect(`${back}?e=${encodeURIComponent("Title is required.")}`);
  const slug = slugify(String(formData.get("slug") ?? "").trim() || title);
  const clash = await db.select({ id: collections.id }).from(collections).where(eq(collections.slug, slug)).then((r) => r[0]);
  if (clash && clash.id !== id) redirect(`${back}?e=${encodeURIComponent(`Another campaign already uses /collection/${slug}.`)}`);

  const upload = formData.get("imageFile");
  let image = String(formData.get("image") ?? "").trim();
  if (upload instanceof File && upload.size > 0) {
    const { urls } = await saveImages([upload]);
    if (urls[0]) image = urls[0];
  }
  const isHero = formData.get("isHero") === "on";
  const values = {
    title,
    slug,
    eyebrow: String(formData.get("eyebrow") ?? "").trim().slice(0, 40),
    subtitle: String(formData.get("subtitle") ?? "").trim().slice(0, 200),
    image,
    isHero,
    active: formData.get("active") === "on",
    startsAt: date(formData.get("startsAt")),
    endsAt: date(formData.get("endsAt")),
  };
  const productIds = formData
    .getAll("products")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);

  const savedId = await db.transaction(async (tx) => {
    // Only one hero at a time.
    if (isHero) await tx.update(collections).set({ isHero: false });
    const cid = id
      ? (await tx.update(collections).set(values).where(eq(collections.id, id)), id)
      : (await tx.insert(collections).values(values).returning({ id: collections.id }).then((r) => r[0])).id;
    await tx.delete(collectionProducts).where(eq(collectionProducts.collectionId, cid));
    for (const pid of new Set(productIds)) await tx.insert(collectionProducts).values({ collectionId: cid, productId: pid });
    return cid;
  });
  redirect(`/admin/collections/${savedId}?saved=1`);
}

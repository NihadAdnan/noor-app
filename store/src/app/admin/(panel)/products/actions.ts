"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { ColorOption, SizeOption } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { slugify } from "@/lib/format";
import { saveImages } from "@/lib/uploads";

const { products } = schema;

class FormError extends Error {}

function int(v: FormDataEntryValue | null, label: string, opts: { optional?: boolean; min?: number } = {}) {
  const s = String(v ?? "").trim();
  if (!s) {
    if (opts.optional) return null;
    throw new FormError(`${label} is required.`);
  }
  const n = Number(s.replace(/[,৳\s]/g, ""));
  if (!Number.isInteger(n) || n < (opts.min ?? 0)) throw new FormError(`${label} must be a whole number.`);
  return n;
}

/** Lines like "Standard | 70 × 115 cm | 1450 | 1700" */
function parseSizes(text: string): SizeOption[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, i) => {
      const [name, label = "", price, compareAt] = l.split("|").map((x) => x.trim());
      const p = Number(price);
      if (!name || !Number.isInteger(p) || p <= 0) throw new FormError(`Size line ${i + 1}: use "Name | description | price".`);
      const c = compareAt ? Number(compareAt) : null;
      return { name, label, price: p, compareAt: c && Number.isInteger(c) ? c : null };
    });
}

/** Lines like "Emerald | #0E5A43" */
function parseColors(text: string): ColorOption[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, i) => {
      const [name, hex = ""] = l.split("|").map((x) => x.trim());
      if (!name || !/^#[0-9a-f]{6}$/i.test(hex)) throw new FormError(`Colour line ${i + 1}: use "Name | #RRGGBB".`);
      return { name, hex };
    });
}

export async function saveProduct(id: number | null, formData: FormData) {
  await requireAdmin();
  const back = id ? `/admin/products/${id}` : "/admin/products/new";
  let savedId = id;
  let note = "";
  try {
    const title = String(formData.get("title") ?? "").trim();
    if (title.length < 3) throw new FormError("Title is required.");
    const slug = slugify(String(formData.get("slug") ?? "").trim() || title);
    if (!slug) throw new FormError("Slug could not be made from the title; please type one.");
    const clash = await db.select({ id: products.id }).from(products).where(eq(products.slug, slug)).then((r) => r[0]);
    if (clash && clash.id !== id) throw new FormError(`Another product already uses the link /p/${slug}.`);

    const sizes = parseSizes(String(formData.get("sizes") ?? ""));
    const colors = parseColors(String(formData.get("colors") ?? ""));
    let price = int(formData.get("price"), "Price", { min: 1 })!;
    let compareAt = int(formData.get("compareAt"), "Compare-at price", { optional: true });
    if (sizes.length) {
      price = sizes[0].price;
      compareAt = sizes[0].compareAt ?? compareAt;
    }
    if (compareAt !== null && compareAt <= price) compareAt = null;

    const kept = String(formData.get("images") ?? "")
      .split("\n")
      .map((s) => s.trim())
      // Uploaded photos, the built-in sample pictures, or full https links.
      .filter((s) => /^\/(uploads|products)\/[\w.-]+$/.test(s) || /^https:\/\//.test(s));
    const { urls, skipped } = await saveImages(formData.getAll("files").filter((f): f is File => f instanceof File));
    if (skipped.length) note = `Skipped: ${skipped.join(", ")}`;

    const values = {
      title,
      slug,
      categoryId: int(formData.get("categoryId"), "Category", { min: 1 })!,
      price,
      compareAt,
      stock: int(formData.get("stock"), "Stock")!,
      summary: String(formData.get("summary") ?? "").trim().slice(0, 200),
      description: String(formData.get("description") ?? "").trim(),
      details: String(formData.get("details") ?? "").trim(),
      images: [...kept, ...urls].slice(0, 12),
      sizes,
      colors,
      featured: formData.get("featured") === "on",
      isNew: formData.get("isNew") === "on",
      active: formData.get("active") === "on",
    };
    if (id) await db.update(products).set(values).where(eq(products.id, id));
    else savedId = (await db.insert(products).values(values).returning({ id: products.id }).then((r) => r[0])).id;
  } catch (e) {
    if (e instanceof FormError) redirect(`${back}?e=${encodeURIComponent(e.message)}`);
    throw e;
  }
  redirect(`/admin/products/${savedId}?saved=1${note ? `&e=${encodeURIComponent(note)}` : ""}`);
}

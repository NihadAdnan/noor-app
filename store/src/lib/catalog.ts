import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { BN } from "./bn";

const { products, categories, collections, collectionProducts } = schema;

export type SortKey = "popular" | "new" | "price-asc" | "price-desc";

export async function getCategories() {
  return await db.select().from(categories).orderBy(asc(categories.sort));
}

export async function getCategory(slug: string) {
  return await db.select().from(categories).where(eq(categories.slug, slug)).then((r) => r[0]);
}

function order(sort: SortKey) {
  switch (sort) {
    case "new":
      return [desc(products.createdAt), desc(products.id)];
    case "price-asc":
      return [asc(products.price)];
    case "price-desc":
      return [desc(products.price)];
    default:
      return [desc(products.soldCount)];
  }
}

export async function listProducts(opts: {
  categoryId?: number;
  sort?: SortKey;
  inStock?: boolean;
  featured?: boolean;
  isNew?: boolean;
  limit?: number;
  maxPrice?: number;
}) {
  const where: SQL[] = [eq(products.active, true)];
  if (opts.categoryId) where.push(eq(products.categoryId, opts.categoryId));
  if (opts.inStock) where.push(gt(products.stock, 0));
  if (opts.featured) where.push(eq(products.featured, true));
  if (opts.isNew) where.push(eq(products.isNew, true));
  if (opts.maxPrice) where.push(lte(products.price, opts.maxPrice));
  return await db
    .select()
    .from(products)
    .where(and(...where))
    .orderBy(...order(opts.sort ?? "popular"))
    .limit(opts.limit ?? 200);
}

/** Titles are kept in English, so a Bangla search looks at the Bangla that visitors see. */
async function searchInBangla(terms: string[], limit: number) {
  const bangla = (text: string) => `${text} ${(BN as Record<string, string>)[text] ?? ""}`.normalize("NFC");
  const rows = await db
    .select({ product: products, category: categories.name })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.active, true))
    .orderBy(desc(products.soldCount))
    .limit(1000);
  return rows
    .filter(({ product: p, category }) => {
      const text = [p.title, p.description, category].map(bangla).join(" ");
      return terms.every((term) => text.includes(term.normalize("NFC")));
    })
    .slice(0, limit)
    .map((r) => r.product);
}

export async function searchProducts(q: string, limit = 40) {
  const terms = q.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!terms.length) return [];
  if (/[\u0980-\u09FF]/.test(q)) return searchInBangla(terms, limit);
  const conds = terms.map((t) => {
    const pat = `%${t.replace(/[%_]/g, "")}%`;
    return or(ilike(products.title, pat), ilike(products.summary, pat), ilike(categories.name, pat));
  });
  const rows = await db
    .select({ product: products })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.active, true), ...conds))
    .orderBy(desc(products.soldCount))
    .limit(limit);
  return rows.map((r) => r.product);
}

export async function getProduct(slug: string) {
  const row = await db
    .select({ product: products, category: categories })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.slug, slug), eq(products.active, true)))
    .then((r) => r[0]);
  return row ?? null;
}

export async function getRelated(productId: number, categoryId: number, limit = 4) {
  return await db
    .select()
    .from(products)
    .where(and(eq(products.active, true), eq(products.categoryId, categoryId), sql`${products.id} != ${productId}`))
    .orderBy(desc(products.soldCount))
    .limit(limit);
}

function liveCollectionWhere() {
  const now = new Date();
  return and(
    eq(collections.active, true),
    or(isNull(collections.startsAt), lte(collections.startsAt, now)),
    or(isNull(collections.endsAt), gt(collections.endsAt, now)),
  );
}

export async function getHeroCollection() {
  return await db
    .select()
    .from(collections)
    .where(and(liveCollectionWhere(), eq(collections.isHero, true)))
    .orderBy(desc(collections.createdAt))
    .then((r) => r[0]);
}

export async function getLiveCollections() {
  return await db.select().from(collections).where(liveCollectionWhere()).orderBy(desc(collections.createdAt));
}

export async function getCollection(slug: string) {
  const c = await db
    .select()
    .from(collections)
    .where(and(eq(collections.slug, slug), liveCollectionWhere()))
    .then((r) => r[0]);
  if (!c) return null;
  const ids = (
    await db
      .select({ id: collectionProducts.productId })
      .from(collectionProducts)
      .where(eq(collectionProducts.collectionId, c.id))
  ).map((r) => r.id);
  const items = ids.length
    ? await db
        .select()
        .from(products)
        .where(and(eq(products.active, true), inArray(products.id, ids)))
        .orderBy(desc(products.soldCount))
    : [];
  return { collection: c, products: items };
}

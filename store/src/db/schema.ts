import { sql } from "drizzle-orm";
import { blob, integer, primaryKey, real, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

const createdAt = () =>
  integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`);

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("star"),
  sort: integer("sort").notNull().default(0),
});

/** Size options: price per size. Colour options: name + swatch. Stored as JSON text. */
export type SizeOption = { name: string; label: string; price: number; compareAt?: number | null };
export type ColorOption = { name: string; hex: string };

export const products = sqliteTable(
  "products",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    price: integer("price").notNull(), // whole Taka
    compareAt: integer("compare_at"),
    stock: integer("stock").notNull().default(0),
    summary: text("summary").notNull().default(""),
    description: text("description").notNull().default(""),
    details: text("details").notNull().default(""), // material, care, edition…
    images: text("images", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    sizes: text("sizes", { mode: "json" }).$type<SizeOption[]>().notNull().default(sql`'[]'`),
    colors: text("colors", { mode: "json" }).$type<ColorOption[]>().notNull().default(sql`'[]'`),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    isNew: integer("is_new", { mode: "boolean" }).notNull().default(false),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    rating: real("rating").notNull().default(0),
    reviewCount: integer("review_count").notNull().default(0),
    soldCount: integer("sold_count").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("products_category_idx").on(t.categoryId)],
);

/** A campaign or curated collection (Ramadan, Eid, Hajj…). One can be the home-page hero. */
export const collections = sqliteTable("collections", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  eyebrow: text("eyebrow").notNull().default(""),
  subtitle: text("subtitle").notNull().default(""),
  image: text("image").notNull().default(""),
  isHero: integer("is_hero", { mode: "boolean" }).notNull().default(false),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  startsAt: integer("starts_at", { mode: "timestamp" }),
  endsAt: integer("ends_at", { mode: "timestamp" }),
  createdAt: createdAt(),
});

export const collectionProducts = sqliteTable(
  "collection_products",
  {
    collectionId: integer("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.collectionId, t.productId] })],
);

export const coupons = sqliteTable("coupons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(), // stored upper-case
  kind: text("kind", { enum: ["percent", "flat"] }).notNull(),
  value: integer("value").notNull(),
  minSubtotal: integer("min_subtotal").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  usedCount: integer("used_count").notNull().default(0),
  createdAt: createdAt(),
});

/** Shopper accounts: phone (verified by SMS code at sign-up) + password. */
export const customers = sqliteTable("customers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(), // normalised 01XXXXXXXXX
  email: text("email"),
  passwordHash: text("password_hash").notNull(),
  district: text("district").notNull().default(""),
  area: text("area").notNull().default(""),
  address: text("address").notNull().default(""),
  // Bumped on password change / "log out everywhere" to invalidate old session cookies.
  sessionVersion: integer("session_version").notNull().default(1),
  createdAt: createdAt(),
});

/** Uploaded product photos, kept in the database so they survive restarts of a free host. */
export const uploads = sqliteTable("uploads", {
  name: text("name").primaryKey(), // <random>.<jpg|png|webp>
  mime: text("mime").notNull(),
  data: blob("data", { mode: "buffer" }).notNull(),
  createdAt: createdAt(),
});

export const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["cod", "bkash", "nagad", "card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const orders = sqliteTable(
  "orders",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    number: text("number").notNull().unique(), // shown to customers, e.g. BK-20431
    token: text("token").notNull().unique(), // secret used in the tracking link
    customerId: integer("customer_id").references(() => customers.id),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    district: text("district").notNull(),
    area: text("area").notNull(),
    address: text("address").notNull(),
    zone: text("zone", { enum: ["inside", "outside"] }).notNull(),
    note: text("note").notNull().default(""),
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").notNull().default(0),
    deliveryFee: integer("delivery_fee").notNull(),
    total: integer("total").notNull(),
    couponCode: text("coupon_code"),
    paymentMethod: text("payment_method", { enum: PAYMENT_METHODS }).notNull(),
    paymentStatus: text("payment_status", { enum: ["unpaid", "paid", "failed", "refunded"] })
      .notNull()
      .default("unpaid"),
    paymentRef: text("payment_ref"),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("placed"),
    returnReason: text("return_reason"),
    adminNote: text("admin_note").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("orders_phone_idx").on(t.phone),
    index("orders_status_idx").on(t.status),
    index("orders_customer_idx").on(t.customerId),
  ],
);

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id),
  title: text("title").notNull(),
  variant: text("variant").notNull().default(""),
  price: integer("price").notNull(),
  qty: integer("qty").notNull(),
});

export const orderEvents = sqliteTable("order_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  status: text("status").notNull(),
  message: text("message").notNull().default(""),
  createdAt: createdAt(),
});

export const otps = sqliteTable(
  "otps",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    verified: integer("verified", { mode: "boolean" }).notNull().default(false),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("otps_phone_idx").on(t.phone)],
);

export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Collection = typeof collections.$inferSelect;
export type Coupon = typeof coupons.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderEvent = typeof orderEvents.$inferSelect;
export type Customer = typeof customers.$inferSelect;

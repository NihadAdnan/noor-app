import { sql } from "drizzle-orm";
import { boolean, customType, index, integer, jsonb, pgTable, primaryKey, real, serial, text, timestamp } from "drizzle-orm/pg-core";

/** Binary column (Postgres bytea) read and written as a Node Buffer. */
const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (v) => (Buffer.isBuffer(v) ? v : Buffer.from(v)),
});
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

const createdAt = () =>
  ts("created_at").notNull().defaultNow();

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("star"),
  sort: integer("sort").notNull().default(0),
});

/** Size options: price per size. Colour options: name + swatch. Stored as JSON. */
export type SizeOption = { name: string; label: string; price: number; compareAt?: number | null };
export type ColorOption = { name: string; hex: string };

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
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
    images: jsonb("images").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    sizes: jsonb("sizes").$type<SizeOption[]>().notNull().default(sql`'[]'::jsonb`),
    colors: jsonb("colors").$type<ColorOption[]>().notNull().default(sql`'[]'::jsonb`),
    featured: boolean("featured").notNull().default(false),
    isNew: boolean("is_new").notNull().default(false),
    active: boolean("active").notNull().default(true),
    rating: real("rating").notNull().default(0),
    reviewCount: integer("review_count").notNull().default(0),
    soldCount: integer("sold_count").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("products_category_idx").on(t.categoryId)],
);

/** A campaign or curated collection (Ramadan, Eid, Hajj…). One can be the home-page hero. */
export const collections = pgTable("collections", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  eyebrow: text("eyebrow").notNull().default(""),
  subtitle: text("subtitle").notNull().default(""),
  image: text("image").notNull().default(""),
  isHero: boolean("is_hero").notNull().default(false),
  active: boolean("active").notNull().default(true),
  startsAt: ts("starts_at"),
  endsAt: ts("ends_at"),
  createdAt: createdAt(),
});

export const collectionProducts = pgTable(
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

export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // stored upper-case
  kind: text("kind", { enum: ["percent", "flat"] }).notNull(),
  value: integer("value").notNull(),
  minSubtotal: integer("min_subtotal").notNull().default(0),
  active: boolean("active").notNull().default(true),
  usedCount: integer("used_count").notNull().default(0),
  createdAt: createdAt(),
});

/** Shopper accounts: phone (verified by SMS code at sign-up) + password. */
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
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
export const uploads = pgTable("uploads", {
  name: text("name").primaryKey(), // <random>.<jpg|png|webp>
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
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

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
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
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("orders_phone_idx").on(t.phone),
    index("orders_status_idx").on(t.status),
    index("orders_customer_idx").on(t.customerId),
  ],
);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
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

export const orderEvents = pgTable("order_events", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  status: text("status").notNull(),
  message: text("message").notNull().default(""),
  createdAt: createdAt(),
});

export const otps = pgTable(
  "otps",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    verified: boolean("verified").notNull().default(false),
    expiresAt: ts("expires_at").notNull(),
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

/* ------------------------------------------------------------------ Noor app
 * Accounts for the Noor app's tracker (src/lib/app-auth.ts). They are separate from shop customers.
 */

/** What the person tracks and their goals: chosen in the app, stored as it is. */
export type TrackerPrefs = { value: unknown; at: number };
/** Tracker entry: [value, when it was set in ms]. The newest one wins when two phones differ. */
export type TrackerEntries = Record<string, [number, number]>;

export const appUsers = pgTable("app_users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().default(""),
  email: text("email"),
  prefs: jsonb("prefs").$type<TrackerPrefs>(),
  createdAt: createdAt(),
});

const appUserId = () =>
  integer("user_id")
    .notNull()
    .references(() => appUsers.id, { onDelete: "cascade" });

/** Ways to log in to one account: google/apple/facebook id, verified email or verified phone. */
export const appIdentities = pgTable(
  "app_identities",
  { provider: text("provider").notNull(), subject: text("subject").notNull(), userId: appUserId(), createdAt: createdAt() },
  (t) => [primaryKey({ columns: [t.provider, t.subject] }), index("app_identities_user_idx").on(t.userId)],
);

export const appPasskeys = pgTable(
  "app_passkeys",
  {
    id: text("id").primaryKey(), // credential id
    userId: appUserId(),
    publicKey: bytea("public_key").notNull(),
    counter: integer("counter").notNull().default(0),
    transports: jsonb("transports").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    createdAt: createdAt(),
  },
  (t) => [index("app_passkeys_user_idx").on(t.userId)],
);

/** Logged-in phones. Only a hash of the token is kept. */
export const appSessions = pgTable(
  "app_sessions",
  { tokenHash: text("token_hash").primaryKey(), userId: appUserId(), expiresAt: ts("expires_at").notNull(), createdAt: createdAt() },
  (t) => [index("app_sessions_user_idx").on(t.userId)],
);

/** Short-lived, single-use values: passkey challenges, and the code that hands a browser login to the app. */
export const appCodes = pgTable("app_codes", {
  codeHash: text("code_hash").primaryKey(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  expiresAt: ts("expires_at").notNull(),
});

export const trackerDays = pgTable(
  "tracker_days",
  { userId: appUserId(), day: text("day").notNull(), entries: jsonb("entries").$type<TrackerEntries>().notNull() },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export type AppUser = typeof appUsers.$inferSelect;

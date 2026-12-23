/**
 * Fills an empty database with categories, sample products, a campaign and a coupon.
 * Run: npm run db:seed   (safe to re-run: it does nothing if products already exist)
 * The products and prices are SAMPLES — replace them from the admin panel.
 */
import { eq } from "drizzle-orm";
import * as schema from "../src/db/schema";
import type { ColorOption, SizeOption } from "../src/db/schema";
import { PRODUCT_IMAGES, HERO_IMAGE } from "./product-images";

import { open } from "../src/db/open";

const db = open();

const cats = [
  { slug: "prayer-essentials", name: "Prayer essentials", icon: "mat", description: "Prayer mats, caps and Qibla compasses." },
  { slug: "quran-books", name: "Quran & books", icon: "book", description: "Mushaf, tafsir, hadith and children's books." },
  { slug: "tasbih", name: "Tasbih & dhikr", icon: "beads", description: "Wooden, stone and digital tasbih." },
  { slug: "attar", name: "Attar & fragrance", icon: "drop", description: "Alcohol-free attar, oud and bakhoor." },
  { slug: "modest-wear", name: "Modest wear", icon: "shirt", description: "Abaya, hijab, panjabi and thobe." },
  { slug: "home-decor", name: "Home & decor", icon: "home", description: "Calligraphy, rehal and prayer-time clocks." },
  { slug: "hajj-umrah", name: "Hajj & Umrah", icon: "kaaba", description: "Ihram, travel kits and guide books." },
  { slug: "gifts", name: "Gifts & bundles", icon: "gift", description: "Eid boxes, Ramadan boxes and gift sets." },
];

type Seed = {
  cat: string;
  title: string;
  price: number;
  compareAt?: number;
  stock?: number;
  summary: string;
  description: string;
  details?: string;
  sizes?: SizeOption[];
  colors?: ColorOption[];
  featured?: boolean;
  isNew?: boolean;
  rating?: number;
  reviews?: number;
  sold?: number;
};

const items: Seed[] = [
  {
    cat: "prayer-essentials", title: "Turkish velvet prayer mat with padded foam", price: 1450, compareAt: 1700, stock: 60,
    summary: "Soft velvet over 1 cm foam, kind on the knees.",
    description: "Soft velvet top over 1 cm foam, kind on the knees for long nights of Taraweeh. Non-slip back, folds flat for travel.",
    details: "Velvet top, foam core, non-slip latex back. Spot clean or gentle hand wash; dry flat.",
    sizes: [
      { name: "Standard", label: "70 × 115 cm", price: 1450, compareAt: 1700 },
      { name: "Travel", label: "60 × 100 cm, folds small", price: 1150, compareAt: 1350 },
      { name: "Kids", label: "45 × 75 cm", price: 750, compareAt: 880 },
    ],
    colors: [
      { name: "Emerald", hex: "#0E5A43" }, { name: "Burgundy", hex: "#7A1F2B" },
      { name: "Navy", hex: "#1F2F5A" }, { name: "Sand", hex: "#CDBB94" },
    ],
    featured: true, rating: 4.8, reviews: 212, sold: 1320,
  },
  {
    cat: "prayer-essentials", title: "Pocket travel prayer mat with compass", price: 690, stock: 80,
    summary: "Water-resistant mat that folds into a pouch, with Qibla compass.",
    description: "Light, water-resistant prayer mat that folds into its own pouch. Includes a small Qibla compass card.",
    colors: [{ name: "Black", hex: "#1B2420" }, { name: "Green", hex: "#0E5A43" }],
    isNew: true, rating: 4.6, reviews: 74, sold: 410,
  },
  {
    cat: "prayer-essentials", title: "Knitted white prayer cap", price: 250, stock: 150,
    summary: "Breathable cotton knit, one size.",
    description: "Breathable cotton knit cap that keeps its shape after washing. One size fits most adults.",
    rating: 4.5, reviews: 51, sold: 600,
  },
  {
    cat: "quran-books", title: "Al-Quran with Bangla translation", price: 980, stock: 45,
    summary: "Arabic text with word-by-word Bangla meaning.",
    description: "Clear Arabic script with Bangla translation beside each verse. Hard cover with ribbon marker.",
    details: "Script: Indo-Pak. Hard cover. Approx. 900 pages.",
    featured: true, rating: 4.9, reviews: 540, sold: 2100,
  },
  {
    cat: "quran-books", title: "Madani Mushaf, Uthmani script", price: 850, stock: 30,
    summary: "15-line Uthmani script, colour-coded tajweed.",
    description: "Uthmani script Mushaf with colour-coded tajweed rules. A good size for daily recitation.",
    sizes: [
      { name: "Medium", label: "17 × 24 cm", price: 850 },
      { name: "Large", label: "20 × 28 cm", price: 1150 },
    ],
    rating: 4.8, reviews: 188, sold: 760,
  },
  {
    cat: "quran-books", title: "Stories of the Prophets for kids", price: 420, stock: 40,
    summary: "Illustrated with patterns, no faces. Ages 5–10.",
    description: "Short, gentle stories of the Prophets for young readers, illustrated with patterns and landscapes.",
    isNew: true, rating: 4.7, reviews: 39, sold: 150,
  },
  {
    cat: "tasbih", title: "Olive wood tasbih, 99 beads", price: 450, stock: 90,
    summary: "Hand-turned olive wood beads with tassel.",
    description: "Hand-turned olive wood beads on strong nylon thread, finished with a tassel.",
    featured: true, rating: 4.7, reviews: 96, sold: 820,
  },
  {
    cat: "tasbih", title: "Digital tasbih counter ring", price: 320, stock: 120,
    summary: "Wear it on a finger; counts to 99,999.",
    description: "Finger-ring counter with a backlit display and reset button. Battery included.",
    rating: 4.4, reviews: 140, sold: 950,
  },
  {
    cat: "tasbih", title: "Crystal tasbih, 33 beads", price: 380, stock: 50,
    summary: "Clear crystal beads, gift box included.",
    description: "Faceted crystal beads with a silver-tone divider, packed in a small gift box.",
    colors: [{ name: "Clear", hex: "#E8EEF0" }, { name: "Green", hex: "#2E7D5B" }, { name: "Blue", hex: "#2F5C9A" }],
    rating: 4.6, reviews: 33, sold: 210,
  },
  {
    cat: "attar", title: "Alcohol-free oud attar, 6 ml", price: 650, stock: 70,
    summary: "Warm oud with a soft rose finish.",
    description: "Alcohol-free attar with warm oud and a soft rose finish. Long-lasting; a little goes a long way.",
    sizes: [
      { name: "6 ml", label: "roll-on", price: 650 },
      { name: "12 ml", label: "roll-on", price: 1150 },
    ],
    featured: true, isNew: true, rating: 4.6, reviews: 58, sold: 340,
  },
  {
    cat: "attar", title: "White musk attar, 6 ml", price: 550, stock: 65,
    summary: "Clean, light musk for every day.",
    description: "A clean, light musk attar, alcohol-free, suitable for daily wear and for the masjid.",
    rating: 4.7, reviews: 77, sold: 520,
  },
  {
    cat: "attar", title: "Bakhoor burner with 40 g bakhoor", price: 1250, compareAt: 1450, stock: 25,
    summary: "Electric burner plus Arabian bakhoor.",
    description: "Compact electric burner with a 40 g pack of Arabian bakhoor. Fills a room in minutes.",
    rating: 4.5, reviews: 21, sold: 90,
  },
  {
    cat: "modest-wear", title: "Jersey hijab, everyday", price: 390, stock: 200,
    summary: "Soft stretch jersey, no pins needed.",
    description: "Soft stretch jersey hijab that stays in place without pins. 180 × 75 cm.",
    colors: [
      { name: "Black", hex: "#1B2420" }, { name: "Navy", hex: "#1F2F5A" },
      { name: "Olive", hex: "#5B6B3A" }, { name: "Taupe", hex: "#A08F7A" },
    ],
    featured: true, rating: 4.6, reviews: 310, sold: 1800,
  },
  {
    cat: "modest-wear", title: "Cotton panjabi, classic cut", price: 1650, compareAt: 1900, stock: 40,
    summary: "Breathable cotton, mandarin collar.",
    description: "Breathable cotton panjabi with a mandarin collar, ideal for Jumu'ah and Eid.",
    sizes: [
      { name: "38", label: "chest 38\"", price: 1650, compareAt: 1900 },
      { name: "40", label: "chest 40\"", price: 1650, compareAt: 1900 },
      { name: "42", label: "chest 42\"", price: 1650, compareAt: 1900 },
      { name: "44", label: "chest 44\"", price: 1650, compareAt: 1900 },
    ],
    colors: [{ name: "White", hex: "#F4F1EA" }, { name: "Sky", hex: "#A9C6DE" }, { name: "Mint", hex: "#BFDCCB" }],
    rating: 4.5, reviews: 64, sold: 280,
  },
  {
    cat: "modest-wear", title: "Everyday abaya, crepe", price: 2450, stock: 30,
    summary: "Flowing crepe abaya with side pockets.",
    description: "Flowing crepe abaya with side pockets and a matching belt. Easy care, no ironing needed.",
    sizes: [
      { name: "52", label: "length 52\"", price: 2450 },
      { name: "54", label: "length 54\"", price: 2450 },
      { name: "56", label: "length 56\"", price: 2450 },
    ],
    colors: [{ name: "Black", hex: "#1B2420" }, { name: "Dusty rose", hex: "#B98A86" }],
    isNew: true, rating: 4.7, reviews: 45, sold: 160,
  },
  {
    cat: "home-decor", title: "Wooden Quran stand (rehal)", price: 780, stock: 35,
    summary: "Folding hand-carved stand.",
    description: "Hand-carved folding wooden stand that holds the Mushaf at a comfortable angle.",
    sizes: [
      { name: "Medium", label: "30 cm", price: 780 },
      { name: "Large", label: "40 cm", price: 980 },
    ],
    rating: 4.8, reviews: 52, sold: 230,
  },
  {
    cat: "home-decor", title: "Ayatul Kursi calligraphy frame", price: 1850, stock: 15,
    summary: "Gold-foil calligraphy on black, 40 × 50 cm.",
    description: "Ayatul Kursi in gold-foil calligraphy on a black background, framed and ready to hang.",
    rating: 4.9, reviews: 27, sold: 95,
  },
  {
    cat: "home-decor", title: "Prayer-time wall clock", price: 3200, compareAt: 3600, stock: 12,
    summary: "Shows the five prayer times and plays a gentle reminder.",
    description: "LED wall clock that shows today's prayer times for your city and plays a gentle reminder.",
    rating: 4.4, reviews: 18, sold: 60,
  },
  {
    cat: "hajj-umrah", title: "Ihram set, 2 pieces", price: 1500, stock: 30,
    summary: "Soft towel cotton, absorbent and light.",
    description: "Two-piece ihram in soft towel cotton. Absorbent and light for the heat of Makkah.",
    sizes: [
      { name: "Regular", label: "115 × 230 cm", price: 1500 },
      { name: "Large", label: "125 × 250 cm", price: 1700 },
    ],
    rating: 4.7, reviews: 40, sold: 140,
  },
  {
    cat: "hajj-umrah", title: "Umrah travel kit", price: 2200, stock: 20,
    summary: "Waist pouch, travel mat, unscented soap and a dua booklet.",
    description: "Everything for the journey: waist pouch, travel prayer mat, unscented soap, pebble bag and a dua booklet.",
    rating: 4.6, reviews: 22, sold: 70,
  },
  {
    cat: "gifts", title: "Ramadan gift box", price: 2950, compareAt: 3400, stock: 40,
    summary: "Dates, attar, tasbih and a dua card in a keepsake box.",
    description: "Premium dates, a 6 ml attar, an olive wood tasbih and a dua card, packed in a keepsake box.",
    featured: true, rating: 4.8, reviews: 66, sold: 300,
  },
  {
    cat: "gifts", title: "Eid gift set for him", price: 2450, stock: 25,
    summary: "Prayer cap, attar and tasbih.",
    description: "A knitted prayer cap, musk attar and crystal tasbih in a gift box with a greeting card.",
    rating: 4.7, reviews: 19, sold: 80,
  },
  {
    cat: "gifts", title: "New baby gift set", price: 1950, stock: 15,
    summary: "Kids' prayer mat, storybook and a dua frame.",
    description: "A small prayer mat, a storybook and a framed dua for the baby's room.",
    isNew: true, rating: 4.9, reviews: 12, sold: 35,
  },
];

function slugify(s: string) {
  return s.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");
}

function imagesFor(title: string) {
  return (PRODUCT_IMAGES[title] ?? []).map((f) => `/products/${f}`);
}

async function main() {
  const existing = await db.select().from(schema.products);
  if (existing.length) {
    // Already seeded: only fill in sample photos for products that have none yet.
    let filled = 0;
    for (const p of existing) {
      const imgs = imagesFor(p.title);
      if (p.images.length === 0 && imgs.length) {
        await db.update(schema.products).set({ images: imgs }).where(eq(schema.products.id, p.id));
        filled++;
      }
    }
    await db
      .update(schema.collections)
      .set({ image: HERO_IMAGE })
      .where(eq(schema.collections.slug, "ramadan"));
    console.log(`Database already has products; added photos to ${filled}.`);
    return;
  }

  await db.transaction(async (tx) => {
    const catIds = new Map<string, number>();
    for (const [i, c] of cats.entries()) {
      const row = await tx.insert(schema.categories).values({ ...c, sort: i }).returning().then((r) => r[0]);
      catIds.set(c.slug, row.id);
    }

    const ids = new Map<string, number>();
    for (const p of items) {
      const row = await tx
        .insert(schema.products)
        .values({
          slug: slugify(p.title),
          title: p.title,
          categoryId: catIds.get(p.cat)!,
          price: p.price,
          compareAt: p.compareAt ?? null,
          stock: p.stock ?? 20,
          summary: p.summary,
          description: p.description,
          details: p.details ?? "",
          images: imagesFor(p.title),
          sizes: p.sizes ?? [],
          colors: p.colors ?? [],
          featured: p.featured ?? false,
          isNew: p.isNew ?? false,
          rating: p.rating ?? 0,
          reviewCount: p.reviews ?? 0,
          soldCount: p.sold ?? 0,
        })
        .returning()
        .then((r) => r[0]);
      ids.set(p.title, row.id);
    }

    const ramadan = await tx
      .insert(schema.collections)
      .values({
        slug: "ramadan",
        title: "Ramadan essentials, delivered before the 1st fast",
        eyebrow: "RAMADAN 1448",
        subtitle: "Prayer mats, Qurans, attar and gift boxes for the blessed month.",
        image: HERO_IMAGE,
        isHero: true,
      })
      .returning()
      .then((r) => r[0]);
    for (const t of [
      "Ramadan gift box",
      "Turkish velvet prayer mat with padded foam",
      "Al-Quran with Bangla translation",
      "Alcohol-free oud attar, 6 ml",
      "Olive wood tasbih, 99 beads",
      "Digital tasbih counter ring",
    ]) {
      await tx.insert(schema.collectionProducts).values({ collectionId: ramadan.id, productId: ids.get(t)! });
    }

    await tx.insert(schema.coupons).values({ code: "WELCOME10", kind: "percent", value: 10, minSubtotal: 1000 });
  });

  console.log(`Seeded ${cats.length} categories, ${items.length} products, 1 collection, 1 coupon.`);
}

main()
  .then(() => closeDb(), async (e) => {
    console.error(e);
    await closeDb();
    process.exit(1);
  });

async function closeDb() {
  const client = (db as unknown as { $client: { end?: () => Promise<void>; close?: () => Promise<void> } }).$client;
  await (client.end?.() ?? client.close?.());
}

import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { getLang, num } from './i18n';

/**
 * The Barakah online store (the Next.js site in /store of this repo).
 * The app shows a light, native preview from the store's public feed and opens the
 * store's own pages (in a Chrome Custom Tab on Android) for browsing, cart and checkout.
 */
export const STORE_URL = (import.meta.env.VITE_STORE_URL as string | undefined)?.replace(/\/$/, '') || 'https://noor-store.onrender.com';

export interface ShopProduct {
  id: number;
  title: string;
  category: string;
  price: number;
  fromPrice: boolean;
  compareAt: number | null;
  discountPct: number;
  rating: number;
  image: string | null;
  url: string;
}

export interface ShopCategory {
  slug: string;
  name: string;
  icon: string;
  url: string;
}

export interface ShopFeed {
  store: { name: string; url: string; tagline: string; freeDeliveryFrom: number };
  hero: { title: string; eyebrow: string; subtitle: string; image: string | null; url: string } | null;
  categories: ShopCategory[];
  products: ShopProduct[];
  updatedAt: string;
}

const CACHE_KEY = 'noor_shop_feed_v1';
const FRESH_MS = 30 * 60 * 1000;

let memory: { ts: number; feed: ShopFeed } | null = null;
let inFlight: Promise<ShopFeed> | null = null;

function readCache(): { ts: number; feed: ShopFeed } | null {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; feed: ShopFeed };
    if (parsed?.feed?.products) {
      memory = parsed;
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

/** Last saved copy, for an instant first paint (and offline). */
export function cachedShopFeed(): ShopFeed | null {
  return readCache()?.feed ?? null;
}

async function fetchFeed(): Promise<ShopFeed> {
  const controller = new AbortController();
  // A free server that was asleep can take a while to wake up.
  const timer = window.setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${STORE_URL}/api/app/feed`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const feed = (await res.json()) as ShopFeed;
    memory = { ts: Date.now(), feed };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(memory));
    } catch {
      // ignore quota errors
    }
    return feed;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Fresh feed (shared between screens); falls back to the saved copy when offline. */
export async function loadShopFeed(options: { force?: boolean } = {}): Promise<{ feed: ShopFeed; offline: boolean }> {
  const cached = readCache();
  if (!options.force && cached && Date.now() - cached.ts < FRESH_MS) return { feed: cached.feed, offline: false };
  if (!inFlight) inFlight = fetchFeed().finally(() => (inFlight = null));
  try {
    return { feed: await inFlight, offline: false };
  } catch (err) {
    if (cached) return { feed: cached.feed, offline: true };
    throw err;
  }
}

export type ShopPlacement =
  | 'today-strip'
  | 'shop-screen'
  | 'quran-reader'
  | 'tasbih'
  | 'qibla'
  | 'more'
  | 'header';

/** Adds app attribution so the store can see which part of the app sent the visit. */
export function withAppTracking(url: string, placement: ShopPlacement): string {
  try {
    const u = new URL(url, STORE_URL);
    u.searchParams.set('utm_source', 'noor-app');
    u.searchParams.set('utm_medium', 'app');
    u.searchParams.set('utm_campaign', placement);
    // The shop opens in the app's language and theme
    u.searchParams.set('lang', getLang());
    u.searchParams.set('theme', document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    return u.toString();
  } catch {
    return url;
  }
}

/** Opens a store page: Chrome Custom Tab in the Android app, a new tab on the web. */
export async function openInStore(pathOrUrl: string, placement: ShopPlacement) {
  const url = withAppTracking(pathOrUrl.startsWith('http') ? pathOrUrl : `${STORE_URL}${pathOrUrl}`, placement);
  if (Capacitor.isNativePlatform()) {
    await Browser.open({ url, toolbarColor: '#262F6B', presentationStyle: 'popover' });
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

export function formatTaka(n: number): string {
  return `৳${num(Math.round(n))}`;
}

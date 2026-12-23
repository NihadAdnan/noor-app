import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  CircleDot,
  Droplets,
  ExternalLink,
  Gift,
  Home,
  Landmark,
  Layers,
  RefreshCw,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  UserRound
} from 'lucide-react';
import {
  cachedShopFeed,
  formatTaka,
  loadShopFeed,
  openInStore,
  type ShopFeed,
  type ShopPlacement,
  type ShopProduct
} from '../lib/shopApi';

const CATEGORY_ICONS: Record<string, typeof BookOpen> = {
  mat: Layers,
  book: BookOpen,
  beads: CircleDot,
  drop: Droplets,
  shirt: Shirt,
  home: Home,
  kaaba: Landmark,
  gift: Gift,
  star: Sparkles
};

/** Shared feed state for every shop surface in the app. */
function useShopFeed() {
  const [feed, setFeed] = useState<ShopFeed | null>(() => cachedShopFeed());
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline' | 'error'>(() =>
    cachedShopFeed() ? 'ready' : 'loading'
  );

  const load = (force = false) => {
    if (force) setStatus(s => (s === 'ready' || s === 'offline' ? s : 'loading'));
    loadShopFeed({ force })
      .then(({ feed: f, offline }) => {
        setFeed(f);
        setStatus(offline ? 'offline' : 'ready');
      })
      .catch(() => setStatus(s => (s === 'ready' || s === 'offline' ? 'offline' : 'error')));
  };

  useEffect(() => {
    let active = true;
    loadShopFeed()
      .then(({ feed: f, offline }) => {
        if (!active) return;
        setFeed(f);
        setStatus(offline ? 'offline' : 'ready');
      })
      .catch(() => {
        if (active) setStatus(cachedShopFeed() ? 'offline' : 'error');
      });
    return () => {
      active = false;
    };
  }, []);

  return { feed, status, reload: () => load(true) };
}

function ProductTile({ p, placement, compact = false }: { p: ShopProduct; placement: ShopPlacement; compact?: boolean }) {
  return (
    <button
      type="button"
      className={`shop-tile ${compact ? 'shop-tile-compact' : ''}`}
      onClick={() => openInStore(p.url, placement)}
      aria-label={`${p.title}, ${p.fromPrice ? 'from ' : ''}${formatTaka(p.price)}. Opens in the store.`}
    >
      <span className="shop-tile-img">
        {p.image ? <img src={p.image} alt="" loading="lazy" /> : <ShoppingBag size={28} />}
        {p.discountPct > 0 && <span className="shop-badge">−{p.discountPct}%</span>}
      </span>
      <span className="shop-tile-title">{p.title}</span>
      <span className="shop-tile-price">
        <strong>
          {p.fromPrice ? 'from ' : ''}
          {formatTaka(p.price)}
        </strong>
        {p.compareAt && p.compareAt > p.price && <s>{formatTaka(p.compareAt)}</s>}
      </span>
      {!compact && p.rating > 0 && (
        <span className="shop-tile-rating">
          <Star size={12} fill="currentColor" /> {p.rating.toFixed(1)}
        </span>
      )}
    </button>
  );
}

/** Horizontal product strip for the Today screen. */
export function ShopStrip({ onOpenShop }: { onOpenShop: () => void }) {
  const { feed, status } = useShopFeed();
  if (status === 'error' || (!feed && status !== 'loading')) return null;
  return (
    <section className="card" style={{ padding: '16px 0 14px' }} aria-label="From the shop">
      <div className="row-between" style={{ padding: '0 18px', marginBottom: 10 }}>
        <div className="row" style={{ gap: 8 }}>
          <ShoppingBag size={16} color="var(--primary)" />
          <span className="fw-700" style={{ fontSize: 15 }}>From the {feed?.store.name ?? 'Barakah'} shop</span>
        </div>
        <button className="btn btn-soft" style={{ padding: '6px 12px', fontSize: 12 }} onClick={onOpenShop}>
          See all →
        </button>
      </div>
      {!feed ? (
        <div className="text-sm muted" style={{ padding: '6px 18px' }}>Loading products…</div>
      ) : (
        <div className="h-scroll" style={{ padding: '2px 18px 4px', gap: 10 }}>
          {feed.products.slice(0, 8).map(p => (
            <ProductTile key={p.id} p={p} placement="today-strip" compact />
          ))}
        </div>
      )}
    </section>
  );
}

/** A small, contextual card pointing at one store category (e.g. tasbih on the Tasbih screen). */
export function ShopPromo({
  category,
  title,
  subtitle,
  placement
}: {
  category: string;
  title: string;
  subtitle: string;
  placement: ShopPlacement;
}) {
  const { feed } = useShopFeed();
  const cat = feed?.categories.find(c => c.slug === category);
  const pick = feed?.products.find(p => p.category === category);
  const Icon = CATEGORY_ICONS[cat?.icon ?? 'star'] ?? ShoppingBag;
  return (
    <button
      type="button"
      className="card shop-promo"
      onClick={() => openInStore(cat?.url ?? `/c/${category}`, placement)}
    >
      <span className="shop-promo-img">
        {pick?.image ? <img src={pick.image} alt="" loading="lazy" /> : <Icon size={22} />}
      </span>
      <span style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
        <span className="fw-700 text-sm" style={{ display: 'block' }}>{title}</span>
        <span className="text-xs muted" style={{ display: 'block' }}>
          {subtitle}
          {pick ? ` • from ${formatTaka(pick.price)}` : ''}
        </span>
      </span>
      <ChevronRight size={18} color="var(--text-muted)" />
    </button>
  );
}

/** Full shop preview screen. */
export function ShopScreen({ onBack }: { onBack: () => void }) {
  const { feed, status, reload } = useShopFeed();

  return (
    <div className="stack-md">
      <div className="row-between">
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn-outline" style={{ padding: '7px 11px' }} onClick={onBack} aria-label="Go back">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="page-title" style={{ fontSize: 22 }}>{feed?.store.name ?? 'Barakah'} Shop</h1>
            <p className="page-subtitle">{feed?.store.tagline ?? 'Islamic essentials, delivered across Bangladesh'}</p>
          </div>
        </div>
        <button
          className="btn-icon"
          onClick={reload}
          aria-label="Refresh products"
          style={{ border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--primary)', width: 38, height: 38 }}
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {status === 'offline' && (
        <div className="pill pill-gold" style={{ alignSelf: 'flex-start' }}>
          Offline • showing saved products
        </div>
      )}

      {status === 'error' && !feed && (
        <div className="card" style={{ padding: 24, textAlign: 'center' }}>
          <p className="fw-700" style={{ margin: 0 }}>Couldn't reach the shop</p>
          <p className="text-sm muted" style={{ margin: '4px 0 14px' }}>Check your internet connection and try again.</p>
          <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={reload}>Try again</button>
            <button className="btn btn-outline" onClick={() => openInStore('/', 'shop-screen')}>
              Open website <ExternalLink size={14} />
            </button>
          </div>
        </div>
      )}

      {status === 'loading' && !feed && (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <div className="muted text-sm">Loading the shop…</div>
        </div>
      )}

      {feed && (
        <>
          {feed.hero && (
            <button type="button" className="hero-card shop-hero" onClick={() => openInStore(feed.hero!.url, 'shop-screen')}>
              {feed.hero.image && <img src={feed.hero.image} alt="" className="shop-hero-img" />}
              <span className="hero-content" style={{ display: 'block', textAlign: 'left' }}>
                {feed.hero.eyebrow && (
                  <span style={{ display: 'block', fontSize: 11, letterSpacing: '0.08em', opacity: 0.85, fontWeight: 700 }}>
                    {feed.hero.eyebrow}
                  </span>
                )}
                <span style={{ display: 'block', fontSize: 19, fontWeight: 700, lineHeight: 1.25, marginTop: 4 }}>{feed.hero.title}</span>
                {feed.hero.subtitle && (
                  <span style={{ display: 'block', fontSize: 13, opacity: 0.9, marginTop: 6 }}>{feed.hero.subtitle}</span>
                )}
                <span className="shop-hero-cta">
                  Shop the collection <ChevronRight size={15} />
                </span>
              </span>
            </button>
          )}

          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="pill"><Truck size={13} /> Free delivery over {formatTaka(feed.store.freeDeliveryFrom)}</span>
            <span className="pill">Cash on delivery • bKash • Nagad</span>
          </div>

          <section>
            <div className="section-heading">
              <h2>Categories</h2>
            </div>
            <div className="shop-cats">
              {feed.categories.map(c => {
                const Icon = CATEGORY_ICONS[c.icon] ?? ShoppingBag;
                return (
                  <button key={c.slug} type="button" className="shop-cat" onClick={() => openInStore(c.url, 'shop-screen')}>
                    <span className="quick-action-icon"><Icon size={19} /></span>
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <div className="section-heading">
              <h2>Popular now</h2>
            </div>
            <div className="shop-grid">
              {feed.products.map(p => (
                <ProductTile key={p.id} p={p} placement="shop-screen" />
              ))}
            </div>
          </section>

          <div className="card stack-sm" style={{ padding: 16 }}>
            <button type="button" className="shop-row" onClick={() => openInStore('/account', 'shop-screen')}>
              <UserRound size={18} color="var(--primary)" />
              <span style={{ flex: 1, textAlign: 'left' }}>
                <span className="fw-700 text-sm" style={{ display: 'block' }}>My account & orders</span>
                <span className="text-xs muted">Log in or create an account to track orders</span>
              </span>
              <ChevronRight size={18} color="var(--text-muted)" />
            </button>
            <button type="button" className="shop-row" onClick={() => openInStore('/', 'shop-screen')}>
              <ShoppingBag size={18} color="var(--primary)" />
              <span style={{ flex: 1, textAlign: 'left' }}>
                <span className="fw-700 text-sm" style={{ display: 'block' }}>Open the full store</span>
                <span className="text-xs muted">Search, cart and checkout</span>
              </span>
              <ExternalLink size={16} color="var(--text-muted)" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

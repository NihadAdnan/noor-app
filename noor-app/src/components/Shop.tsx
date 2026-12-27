import { useEffect, useState } from 'react';
import {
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
import { digits, t, tr } from '../lib/i18n';
import { PageTop } from './PageTop';
import { Skeleton } from './ui';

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
      aria-label={p.fromPrice ? t('{title}, from {price}. Opens in the store.', { title: tr(p.title), price: formatTaka(p.price) }) : t('{title}, {price}. Opens in the store.', { title: tr(p.title), price: formatTaka(p.price) })}
    >
      <span className="shop-tile-img">
        {p.image ? <img src={p.image} alt="" loading="lazy" /> : <ShoppingBag size={28} />}
        {p.discountPct > 0 && <span className="shop-badge">−{digits(p.discountPct)}%</span>}
      </span>
      <span className="shop-tile-title">{tr(p.title)}</span>
      <span className="shop-tile-price">
        <strong>
          {p.fromPrice ? t('from {price}', { price: formatTaka(p.price) }) : formatTaka(p.price)}
        </strong>
        {p.compareAt && p.compareAt > p.price && <s>{formatTaka(p.compareAt)}</s>}
      </span>
      {!compact && p.rating > 0 && (
        <span className="shop-tile-rating">
          <Star size={12} fill="currentColor" /> {digits(p.rating.toFixed(1))}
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
    <section className="shop-strip" aria-labelledby="shop-strip-title">
      <div className="today-head">
        <h2 id="shop-strip-title" className="today-title">{t('From the {name} shop', { name: tr(feed?.store.name ?? 'Barakah') })}</h2>
        <button type="button" className="today-link" onClick={onOpenShop}>
          {t('See all')} <ChevronRight size={16} />
        </button>
      </div>
      {!feed ? (
        <Skeleton rows={4} height={196} className="h-scroll skeleton-strip" />
      ) : (
        <div className="h-scroll shop-strip-row">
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
        <span className="text-xs muted" style={{ display: 'block' }}>{t('From our shop')}</span>
        <span className="fw-700 text-sm" style={{ display: 'block' }}>{title}</span>
        <span className="text-xs muted" style={{ display: 'block' }}>
          {subtitle}
          {pick ? ` • ${t('from {price}', { price: formatTaka(pick.price) })}` : ''}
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
      <PageTop
        art="shop"
        title={t('{name} Shop', { name: tr(feed?.store.name ?? 'Barakah') })}
        sub={tr(feed?.store.tagline ?? 'Islamic essentials, delivered across Bangladesh')}
        onBack={onBack}
        action={
          <button type="button" className="btn btn-outline btn-back" onClick={reload} aria-label={t('Refresh products')}>
            <RefreshCw size={18} />
          </button>
        }
      />

      {status === 'offline' && (
        <p className="notice">{t('Offline • showing saved products')}</p>
      )}

      {status === 'error' && !feed && (
        <div className="card" style={{ padding: 24, textAlign: 'center' }}>
          <p className="fw-700" style={{ margin: 0 }}>{t("Couldn't reach the shop")}</p>
          <p className="text-sm muted" style={{ margin: '4px 0 14px' }}>{t('Check your internet connection and try again.')}</p>
          <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={reload}>{t('Try again')}</button>
            <button className="btn btn-outline" onClick={() => openInStore('/', 'shop-screen')}>
              {t('Open website')} <ExternalLink size={14} />
            </button>
          </div>
        </div>
      )}

      {status === 'loading' && !feed && (
        <Skeleton rows={6} height={200} className="shop-grid" />
      )}

      {feed && (
        <>
          {feed.hero && (
            <button type="button" className="hero-card shop-hero" onClick={() => openInStore(feed.hero!.url, 'shop-screen')}>
              {feed.hero.image && <img src={feed.hero.image} alt="" className="shop-hero-img" />}
              <span className="hero-content" style={{ display: 'block', textAlign: 'left' }}>
                {feed.hero.eyebrow && (
                  <span style={{ display: 'block', fontSize: 13, opacity: 0.9, fontWeight: 600 }}>
                    {tr(feed.hero.eyebrow)}
                  </span>
                )}
                <span style={{ display: 'block', fontSize: 19, fontWeight: 700, lineHeight: 1.25, marginTop: 4 }}>{tr(feed.hero.title)}</span>
                {feed.hero.subtitle && (
                  <span style={{ display: 'block', fontSize: 13, opacity: 0.9, marginTop: 6 }}>{tr(feed.hero.subtitle)}</span>
                )}
                <span className="shop-hero-cta">
                  {t('Shop the collection')} <ChevronRight size={15} />
                </span>
              </span>
            </button>
          )}

          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="pill"><Truck size={13} /> {t('Free delivery over {amount}', { amount: formatTaka(feed.store.freeDeliveryFrom) })}</span>
            <span className="pill">{t('Cash on delivery • bKash • Nagad')}</span>
          </div>

          <section>
            <div className="section-heading">
              <h2>{t('Categories')}</h2>
            </div>
            <div className="shop-cats">
              {feed.categories.map(c => {
                const Icon = CATEGORY_ICONS[c.icon] ?? ShoppingBag;
                return (
                  <button key={c.slug} type="button" className="shop-cat" onClick={() => openInStore(c.url, 'shop-screen')}>
                    <span className="quick-action-icon"><Icon size={19} /></span>
                    <span>{tr(c.name)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <div className="section-heading">
              <h2>{t('Popular now')}</h2>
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
                <span className="fw-700 text-sm" style={{ display: 'block' }}>{t('My account & orders')}</span>
                <span className="text-xs muted">{t('Log in or create an account to track orders')}</span>
              </span>
              <ChevronRight size={18} color="var(--text-muted)" />
            </button>
            <button type="button" className="shop-row" onClick={() => openInStore('/', 'shop-screen')}>
              <ShoppingBag size={18} color="var(--primary)" />
              <span style={{ flex: 1, textAlign: 'left' }}>
                <span className="fw-700 text-sm" style={{ display: 'block' }}>{t('Open the full store')}</span>
                <span className="text-xs muted">{t('Search, cart and checkout')}</span>
              </span>
              <ExternalLink size={16} color="var(--text-muted)" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

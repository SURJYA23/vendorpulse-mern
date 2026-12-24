import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  BadgePercent,
  Clock,
  Crosshair,
  Flame,
  IndianRupee,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  X,
  Zap,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { getCategoryMeta } from '../utils/categoryIcons';
import { CardSkeletonGrid, EmptyState, ErrorBanner } from '../components/Feedback';
import { StockBadge } from '../components/StatusBadge';
import TiltCard3D from '../components/TiltCard3D';
import ProductImage from '../components/ProductImage';

const BASE_CATEGORIES = [
  'All',
  'Groceries',
  'Grocery',
  'Dairy',
  'Bakery',
  'Pharmacy',
  'Household',
  'Vegetables',
  'Fruits',
];

const QUICK_SEARCH_CHIPS = ['Milk', 'Bread', 'Rice', 'Croissant', 'Paracetamol'];

const ETA_OPTIONS = ['15–20 mins', '18–22 mins', '20–25 mins', '12–18 mins'];

const getEtaForVendor = (vendorId = '') => {
  let sum = 0;
  for (let i = 0; i < vendorId.length; i += 1) {
    sum += vendorId.charCodeAt(i);
  }
  return ETA_OPTIONS[sum % ETA_OPTIONS.length];
};

const HERO_FLOATING_TILES = [
  {
    src: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&q=80',
    label: 'Tomatoes',
    rot: '-6deg',
    delay: '0s',
    pos: 'top-2 left-2',
  },
  {
    src: 'https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=500&q=80',
    label: 'Sourdough',
    rot: '5deg',
    delay: '0.8s',
    pos: 'top-0 right-2',
  },
  {
    src: 'https://images.unsplash.com/photo-1528750997573-59b89d56f4f7?w=500&q=80',
    label: 'A2 Milk',
    rot: '4deg',
    delay: '1.4s',
    pos: 'bottom-2 left-6',
  },
  {
    src: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=500&q=80',
    label: 'Croissant',
    rot: '-4deg',
    delay: '0.4s',
    pos: 'bottom-0 right-4',
  },
];

const TRUST_PILLARS = [
  {
    title: '15–25 Min Direct Delivery',
    description:
      'Orders are fulfilled directly by trusted shops in your neighborhood—no far-away warehouses.',
    icon: Zap,
  },
  {
    title: 'Live Store Inventory',
    description:
      'Stock counts update atomically on every order so what you see on the shelf is what you get.',
    icon: ShieldCheck,
  },
  {
    title: 'Zero Dark-Store Markup',
    description:
      'Transparent prices set directly by local merchants and verified server-side at checkout.',
    icon: BadgePercent,
  },
];

export default function HomePage() {
  const [vendors, setVendors] = useState([]);
  const [matchedItems, setMatchedItems] = useState([]);
  const [productsByVendor, setProductsByVendor] = useState({});
  const [categories, setCategories] = useState(BASE_CATEGORIES);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showBackToTop, setShowBackToTop] = useState(false);

  const requestIdRef = useRef(0);

  const fetchResults = useCallback(async ({ query, category, signal }) => {
    const reqId = ++requestIdRef.current;
    const trimmedQuery = query.trim();
    const isSearching = Boolean(trimmedQuery);
    setLoading(true);
    setError('');

    try {
      const vendorParams = {};
      if (trimmedQuery) vendorParams.search = trimmedQuery;
      if (category && category !== 'All') vendorParams.category = category;

      const requests = [api.get('/vendors', { params: vendorParams, signal })];
      if (isSearching) {
        const prodParams = { q: trimmedQuery };
        if (category && category !== 'All') prodParams.category = category;
        requests.push(api.get('/products/search', { params: prodParams, signal }));
      }

      const [vendorRes, productSearchRes] = await Promise.all(requests);
      if (reqId !== requestIdRef.current) return;

      const vendorList = vendorRes.data;
      setVendors(vendorList);
      setMatchedItems(isSearching && productSearchRes ? productSearchRes.data : []);

      if (!trimmedQuery && category === 'All') {
        const discovered = Array.from(
          new Set(vendorList.map((v) => v.category).filter(Boolean))
        );
        setCategories(['All', ...new Set([...BASE_CATEGORIES.slice(1), ...discovered])]);

        const entries = await Promise.all(
          vendorList.slice(0, 8).map(async (v) => {
            try {
              const pRes = await api.get(`/products/vendor/${v._id}`, { signal });
              return [v._id, pRes.data];
            } catch {
              return [v._id, []];
            }
          })
        );
        if (reqId === requestIdRef.current) {
          setProductsByVendor(Object.fromEntries(entries));
        }
      }
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || reqId !== requestIdRef.current) return;
      setError(getErrorMessage(err, 'Failed to load vendors.'));
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // 300ms debounced search & dynamic filter re-query with AbortController
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchResults({
        query: search,
        category: selectedCategory,
        signal: controller.signal,
      });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, selectedCategory, fetchResults]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 280);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const bestsellerCollages = useMemo(() => {
    return vendors
      .map((vendor) => ({
        vendor,
        items: productsByVendor[vendor._id] || [],
      }))
      .filter((entry) => entry.items.length > 0)
      .slice(0, 4);
  }, [vendors, productsByVendor]);

  const featuredPicks = useMemo(() => {
    return vendors
      .map((vendor) => {
        const items = productsByVendor[vendor._id] || [];
        const pick = items.find((p) => p.imageUrl && p.stock > 0) || items[0];
        return pick ? { vendor, product: pick } : null;
      })
      .filter(Boolean)
      .slice(0, 6);
  }, [vendors, productsByVendor]);

  const handleClearFilters = () => {
    setSearch('');
    setSelectedCategory('All');
  };

  const isSearching = Boolean(search.trim());

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 pb-16 sm:px-6 sm:py-8">
      {/* Interactive 3D Hero Showcase */}
      <section className="perspective-1000 relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
              <Zap className="h-3.5 w-3.5 text-emerald-600" />
              Hyperlocal delivery in 15–25 mins
            </span>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Fresh local stores at your doorstep.
            </h1>

            <p className="mt-2 max-w-xl text-sm text-slate-600 sm:text-base">
              Search any item, category, or shop name—even with minor typos—across live
              neighborhood inventory.
            </p>

            {/* Debounced Search Bar */}
            <div className="relative mt-6">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search milk, bread, rice, croisant, shops..."
                aria-label="Search vendors and products"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-10 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Quick-Search Suggestion Chips */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">Try:</span>
              {QUICK_SEARCH_CHIPS.map((chip) => {
                const active = search.trim().toLowerCase() === chip.toLowerCase();
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setSearch(chip)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            {/* Demo-safe Location Pill */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled
                title="GPS location filtering is disabled in demo mode so all seeded vendors stay visible from any location."
                className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Use My Location (Disabled)
              </button>
              <span className="text-[11px] text-slate-500">
                Demo mode: showing all seeded vendors from any city.
              </span>
            </div>
          </div>

          {/* Floating 3D Product Preview Cluster (Desktop) */}
          <div className="relative hidden h-64 lg:col-span-5 lg:block">
            <div className="absolute inset-4 rounded-full bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent blur-2xl" />
            {HERO_FLOATING_TILES.map((tile) => (
              <div
                key={tile.label}
                style={{
                  '--float-rot': tile.rot,
                  animationDelay: tile.delay,
                }}
                className={`animate-float-slow absolute ${tile.pos} w-32 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10`}
              >
                <img
                  src={tile.src}
                  alt={tile.label}
                  className="h-20 w-full rounded-xl object-cover"
                />
                <p className="mt-1.5 text-center text-[11px] font-bold text-slate-800">
                  {tile.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Scrollable Category Icon Tiles */}
      <section className="mt-6">
        <div className="no-scrollbar flex items-stretch gap-3 overflow-x-auto pb-2 pt-0.5">
          {categories.map((cat, idx) => {
            const active = selectedCategory === cat;
            const { icon: Icon, boxClass } = getCategoryMeta(cat);

            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{ animationDelay: `${idx * 30}ms` }}
                className={`animate-card-enter group flex min-w-[5.25rem] shrink-0 flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all duration-150 ${
                  active
                    ? 'border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 shadow-xs hover:-translate-y-1 hover:border-slate-300 hover:shadow-md'
                }`}
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110 ${
                    active ? 'bg-white/20 text-white' : boxClass
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className={`max-w-[5rem] truncate text-[11px] leading-tight ${
                    active ? 'font-bold text-white' : 'font-semibold text-slate-700'
                  }`}
                >
                  {cat}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Matching Items Strip (shown while searching) */}
      {!loading && isSearching && matchedItems.length > 0 && (
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
                Matching Items ({matchedItems.length})
              </h2>
              <p className="text-xs text-slate-600">
                Direct product matches for &ldquo;{search.trim()}&rdquo; across nearby shops
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matchedItems.map((item, idx) => (
              <Link
                key={item._id}
                to={`/vendor/${item.vendor._id}`}
                className="block"
              >
                <TiltCard3D
                  maxTilt={5}
                  scale={1.015}
                  style={{ animationDelay: `${idx * 40}ms` }}
                  className="animate-card-enter group flex h-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition-shadow hover:border-slate-300 hover:shadow-lg"
                >
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    category={item.category || item.vendor.category}
                    className="h-20 w-20 shrink-0 rounded-xl border border-slate-200"
                    iconClassName="h-7 w-7"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      <Store className="h-2.5 w-2.5 text-slate-500" />
                      {item.vendor.shopName}
                    </p>
                    <h3 className="mt-1 truncate text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                      {item.name}
                    </h3>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center text-sm font-extrabold text-slate-900">
                        <IndianRupee className="h-3.5 w-3.5" strokeWidth={2.5} />
                        {Number(item.price).toFixed(0)}
                      </span>
                      <StockBadge stock={item.stock} />
                    </div>
                  </div>
                </TiltCard3D>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Blinkit-style Bestsellers 2×2 Photo Collage Section */}
      {!loading && !isSearching && selectedCategory === 'All' && bestsellerCollages.length > 0 && (
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
              <Flame className="h-5 w-5 text-emerald-600" />
              Bestsellers by Store
            </h2>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-slate-400" />
              Hover cards for 3D tilt
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {bestsellerCollages.map(({ vendor, items }, idx) => (
              <Link key={vendor._id} to={`/vendor/${vendor._id}`} className="block">
                <TiltCard3D
                  maxTilt={8}
                  scale={1.03}
                  style={{ animationDelay: `${idx * 70}ms` }}
                  className="animate-card-enter flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition-shadow hover:border-slate-300 hover:shadow-xl hover:shadow-slate-900/10"
                >
                  <div className="relative">
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-50 p-1.5">
                      {items.slice(0, 4).map((prod) => (
                        <ProductImage
                          key={prod._id}
                          src={prod.imageUrl}
                          alt={prod.name}
                          category={prod.category || vendor.category}
                          className="aspect-square w-full rounded-lg border border-slate-200/60"
                          iconClassName="h-5 w-5"
                        />
                      ))}
                    </div>
                    <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-700 shadow-xs">
                      {items.length} {items.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>

                  <div className="mt-5 text-center">
                    <h3 className="truncate text-sm font-bold text-slate-900">
                      {vendor.shopName}
                    </h3>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {vendor.category}
                    </p>
                  </div>
                </TiltCard3D>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Stores in Spotlight — 3D Tilt Vendor Cards */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
              {isSearching
                ? `Matching Vendors (${vendors.length})`
                : selectedCategory === 'All'
                  ? 'Stores in Spotlight'
                  : `${selectedCategory} Stores`}
            </h2>
            {!loading && (
              <p className="text-xs text-slate-600">
                {vendors.length} {vendors.length === 1 ? 'store' : 'stores'} available now
              </p>
            )}
          </div>
          {(search || selectedCategory !== 'All') && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-semibold text-slate-600 underline underline-offset-2 transition hover:text-slate-900"
            >
              Reset all filters
            </button>
          )}
        </div>

        <ErrorBanner message={error} onDismiss={() => setError('')} />

        {loading ? (
          <CardSkeletonGrid count={3} />
        ) : vendors.length === 0 && matchedItems.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No matches found"
            description="Even with typo-tolerant search, nothing matched your query. Try a popular category below or clear your search."
            action={
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-sm font-semibold text-white transition hover:from-emerald-700 hover:to-teal-700"
                >
                  Clear Search
                </button>
                <div className="flex flex-wrap justify-center gap-2">
                  {['Groceries', 'Dairy', 'Bakery', 'Pharmacy', 'Household'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setSelectedCategory(cat);
                      }}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {vendors.map((vendor, idx) => {
              const { icon: Icon, boxClass } = getCategoryMeta(vendor.category || '');
              const eta = getEtaForVendor(vendor._id);
              const previewMatches = isSearching ? vendor.matchedProducts || [] : [];

              return (
                <TiltCard3D
                  key={vendor._id}
                  maxTilt={6}
                  scale={1.02}
                  style={{ animationDelay: `${idx * 60}ms` }}
                  className="animate-card-enter group flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:border-slate-300 hover:shadow-xl hover:shadow-slate-900/10"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        <Icon className="h-3.5 w-3.5" />
                        {vendor.category}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        <Clock className="h-3 w-3 text-slate-500" />
                        {eta}
                      </span>
                    </div>

                    <div className="mt-4 flex items-start gap-3">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-xs transition-transform duration-200 group-hover:scale-110 ${boxClass}`}
                      >
                        <Icon className="h-6 w-6" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-lg font-bold tracking-tight text-slate-900">
                          {vendor.shopName}
                        </h3>
                        <p className="mt-1 flex items-start gap-1 text-sm text-slate-600">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>{vendor.address}</span>
                        </p>
                      </div>
                    </div>

                    {/* Show why this shop matched the search query */}
                    {previewMatches.length > 0 && (
                      <div className="mt-4 border-t border-slate-100 pt-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Matching in this shop
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {previewMatches.map((mp) => (
                            <span
                              key={mp._id}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700"
                            >
                              {mp.name} · ₹{Number(mp.price).toFixed(0)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 border-t border-slate-200 pt-4">
                    <Link
                      to={`/vendor/${vendor._id}`}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:from-emerald-700 hover:to-teal-700"
                    >
                      Explore Shop
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                </TiltCard3D>
              );
            })}
          </div>
        )}
      </section>

      {/* Featured Neighborhood Picks */}
      {!loading && !isSearching && selectedCategory === 'All' && featuredPicks.length > 0 && (
        <section className="mt-12">
          <div className="mb-4">
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
              Featured Neighborhood Picks
            </h2>
            <p className="text-xs text-slate-600">
              Popular essentials hand-picked across your local stores
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredPicks.map(({ vendor, product }, idx) => (
              <TiltCard3D
                key={product._id}
                maxTilt={5}
                scale={1.015}
                style={{ animationDelay: `${idx * 55}ms` }}
                className="animate-card-enter group flex h-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition-shadow hover:border-slate-300 hover:shadow-lg"
              >
                <ProductImage
                  src={product.imageUrl}
                  alt={product.name}
                  category={product.category || vendor.category}
                  className="h-24 w-24 shrink-0 rounded-xl border border-slate-200"
                  iconClassName="h-8 w-8"
                />

                <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      <Store className="h-2.5 w-2.5 text-slate-500" />
                      {vendor.shopName}
                    </span>
                    <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900">
                      {product.name}
                    </h3>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="inline-flex items-center text-sm font-extrabold text-slate-900">
                        <IndianRupee className="h-3.5 w-3.5" strokeWidth={2.5} />
                        {Number(product.price).toFixed(0)}
                      </span>
                      <StockBadge stock={product.stock} />
                    </div>
                  </div>

                  <Link
                    to={`/vendor/${vendor._id}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-slate-900 transition hover:text-emerald-700"
                  >
                    View Shop
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </TiltCard3D>
            ))}
          </div>
        </section>
      )}

      {/* Why Shop Local on VendorPulse? — 3-Column Trust Strip */}
      <section className="mt-12">
        <div className="mb-5 text-center">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
            Why Shop Local on VendorPulse?
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Fast neighborhood fulfillment backed by real-time store inventory.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TRUST_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-md"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900">{pillar.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Floating "Back to top" Pill */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="animate-slide-up fixed bottom-6 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xl shadow-slate-900/25 transition hover:bg-slate-800"
        >
          <ArrowUp className="h-3.5 w-3.5" />
          Back to top
        </button>
      )}
    </main>
  );
}

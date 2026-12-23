import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  MapPin,
  Search,
  Store,
  X,
  Zap,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { getCategoryMeta } from '../utils/categoryIcons';
import { CardSkeletonGrid, EmptyState, ErrorBanner } from '../components/Feedback';

const BASE_CATEGORIES = [
  'All',
  'Groceries',
  'Dairy',
  'Vegetables',
  'Fruits',
  'Snacks',
  'Beverages',
  'Bakery',
  'Pharmacy',
  'Electronics',
];

const ETA_OPTIONS = ['15–20 mins', '18–22 mins', '20–25 mins', '12–18 mins'];

const getEtaForVendor = (vendorId = '') => {
  let sum = 0;
  for (let i = 0; i < vendorId.length; i += 1) {
    sum += vendorId.charCodeAt(i);
  }
  return ETA_OPTIONS[sum % ETA_OPTIONS.length];
};

export default function HomePage() {
  const [vendors, setVendors] = useState([]);
  const [categories, setCategories] = useState(BASE_CATEGORIES);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchVendors = useCallback(async (query, category) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (query.trim()) params.search = query.trim();
      if (category && category !== 'All') params.category = category;

      const { data } = await api.get('/vendors', { params });
      setVendors(data);

      if (!query.trim() && category === 'All') {
        const discovered = Array.from(new Set(data.map((v) => v.category).filter(Boolean)));
        setCategories(['All', ...new Set([...BASE_CATEGORIES.slice(1), ...discovered])]);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load vendors.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchVendors(search, selectedCategory);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, selectedCategory, fetchVendors]);

  const handleClearFilters = () => {
    setSearch('');
    setSelectedCategory('All');
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 p-6 text-white shadow-sm sm:p-10">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-emerald-400/20 blur-2xl" />

        <div className="relative max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
            <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
            Hyperlocal delivery in 15–25 mins
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Fresh local stores at your doorstep.
          </h1>
          <p className="mt-2 text-sm text-emerald-50/90 sm:text-base">
            Discover neighborhood groceries, dairy, bakeries, and pharmacies with live inventory.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shops, categories, or streets..."
            aria-label="Search vendors"
            className="w-full rounded-2xl bg-white py-3.5 pl-11 pr-10 text-sm font-medium text-slate-900 shadow-lg shadow-emerald-950/10 outline-none ring-2 ring-transparent transition placeholder:text-slate-400 focus:ring-emerald-300"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Flipkart / Blinkit-style Category Icon Tiles */}
      <section className="mt-6">
        <div className="no-scrollbar flex items-stretch gap-3 overflow-x-auto pb-2 pt-0.5">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            const { icon: Icon, boxClass } = getCategoryMeta(cat);

            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`group flex min-w-[5.25rem] shrink-0 flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all duration-150 ${
                  active
                    ? 'border-emerald-500 bg-emerald-50/80 shadow-sm ring-2 ring-emerald-500/20'
                    : 'border-slate-100 bg-white shadow-xs hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-sm'
                }`}
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105 ${
                    active ? 'bg-emerald-600 text-white shadow-xs' : boxClass
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className={`max-w-[5rem] truncate text-[11px] leading-tight ${
                    active ? 'font-bold text-emerald-800' : 'font-semibold text-slate-700'
                  }`}
                >
                  {cat}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Vendor Grid */}
      <section className="mt-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {selectedCategory === 'All' ? 'Nearby Vendors' : `${selectedCategory} Stores`}
            </h2>
            {!loading && (
              <p className="text-xs text-slate-500">
                {vendors.length} {vendors.length === 1 ? 'store' : 'stores'} available now
              </p>
            )}
          </div>
          {(search || selectedCategory !== 'All') && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <ErrorBanner message={error} onDismiss={() => setError('')} />

        {loading ? (
          <CardSkeletonGrid count={3} />
        ) : vendors.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No vendors match your filters"
            description="Try searching for a different neighborhood shop or switch back to All categories."
            action={
              <button
                type="button"
                onClick={handleClearFilters}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {vendors.map((vendor) => {
              const { icon: Icon, boxClass, badgeClass } = getCategoryMeta(vendor.category || '');
              const eta = getEtaForVendor(vendor._id);
              return (
                <article
                  key={vendor._id}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200/80 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${badgeClass}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {vendor.category}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        <Clock className="h-3 w-3 text-emerald-600" />
                        {eta}
                      </span>
                    </div>

                    <div className="mt-4 flex items-start gap-3">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${boxClass}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-lg font-bold tracking-tight text-slate-900 transition-colors group-hover:text-emerald-700">
                          {vendor.shopName}
                        </h3>
                        <p className="mt-1 flex items-start gap-1 text-sm text-slate-500">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>{vendor.address}</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <Link
                      to={`/vendor/${vendor._id}`}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition-all duration-150 group-hover:bg-emerald-600 group-hover:text-white group-hover:shadow-sm"
                    >
                      Explore Shop
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

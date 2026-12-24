import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  IndianRupee,
  Loader2,
  MapPin,
  Package,
  PackageCheck,
  Pencil,
  PlusCircle,
  RefreshCw,
  ShoppingBag,
  Store,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CardSkeletonGrid, EmptyState, ErrorBanner, LoadingState } from '../components/Feedback';
import { OrderStatusBadge, StockBadge } from '../components/StatusBadge';
import ProductImage from '../components/ProductImage';

const EMPTY_PRODUCT_FORM = { name: '', category: '', price: '', stock: '', imageUrl: '' };
const EMPTY_SHOP_FORM = {
  shopName: '',
  category: '',
  address: '',
  lat: '',
  lng: '',
};

const SHOP_CATEGORIES = [
  'Groceries',
  'Grocery',
  'Dairy',
  'Bakery',
  'Pharmacy',
  'Household',
  'Vegetables',
  'Fruits',
  'Snacks',
  'Beverages',
  'Cafe',
  'Electronics',
];

const PRODUCT_SUGGESTIONS = [
  'Organic Tomatoes (1 kg)',
  'Fresh Coriander (100 g)',
  'Whole Milk (1 L)',
  'Greek Yogurt (400 g)',
  'Brown Eggs (6 pcs)',
  'Sourdough Bread Loaf',
  'Multigrain Croissant',
  'Salted Potato Chips',
  'Cold-Pressed Orange Juice',
  'Paracetamol 500mg (10 tabs)',
  'Vitamin C Chewables',
  'Instant Oats (500 g)',
];

const isSameDay = (dateStr) => {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
};

export default function VendorDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [shops, setShops] = useState([]);
  const [selectedShopId, setSelectedShopId] = useState('');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('inventory'); // 'inventory' | 'orders' | 'profile'

  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(false);
  const [error, setError] = useState('');

  // Create shop state
  const [shopForm, setShopForm] = useState(EMPTY_SHOP_FORM);
  const [savingShop, setSavingShop] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [showCategoryList, setShowCategoryList] = useState(false);

  // Add / edit product state
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [editingProductId, setEditingProductId] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState(null);

  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const productsRequestIdRef = useRef(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vendorsRes, ordersRes] = await Promise.all([
        api.get('/vendors'),
        api.get('/orders/my'),
      ]);

      const myShops = vendorsRes.data.filter((v) => {
        const owner = typeof v.ownerId === 'object' ? v.ownerId?._id : v.ownerId;
        return owner === user.id;
      });

      setShops(myShops);
      setOrders(ordersRes.data);
      setSelectedShopId((prev) =>
        myShops.some((s) => s._id === prev) ? prev : myShops[0]?._id || ''
      );
      if (myShops.length === 0) {
        setActiveTab('profile');
      }
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to load dashboard data.');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [user.id, toast]);

  const loadProducts = useCallback(async (vendorId, signal) => {
    const reqId = ++productsRequestIdRef.current;
    if (!vendorId) {
      setProducts([]);
      setProductsLoading(false);
      return;
    }
    setProductsLoading(true);
    try {
      const { data } = await api.get(`/products/vendor/${vendorId}`, { signal });
      if (reqId !== productsRequestIdRef.current) return;
      setProducts(data);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || reqId !== productsRequestIdRef.current) return;
      setError(getErrorMessage(err, 'Failed to load products for selected shop.'));
    } finally {
      if (reqId === productsRequestIdRef.current) {
        setProductsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const controller = new AbortController();
    loadProducts(selectedShopId, controller.signal);
    return () => controller.abort();
  }, [selectedShopId, loadProducts]);

  const selectedShop = useMemo(
    () => shops.find((s) => s._id === selectedShopId) || null,
    [shops, selectedShopId]
  );

  // Dynamically recomputed KPI metrics whenever products, shops, or orders change
  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= 5).length,
    [products]
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'order_received' || o.status === 'packing').length,
    [orders]
  );

  const todaysRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'cancelled' && isSameDay(o.createdAt))
        .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0),
    [orders]
  );

  const filteredSuggestions = useMemo(() => {
    const q = productForm.name.trim().toLowerCase();
    if (!q) return PRODUCT_SUGGESTIONS.slice(0, 6);
    return PRODUCT_SUGGESTIONS.filter(
      (item) => item.toLowerCase().includes(q) && item.toLowerCase() !== q
    ).slice(0, 6);
  }, [productForm.name]);

  const filteredShopCategories = useMemo(() => {
    const q = shopForm.category.trim().toLowerCase();
    if (!q) return SHOP_CATEGORIES;
    return SHOP_CATEGORIES.filter((cat) => cat.toLowerCase().includes(q));
  }, [shopForm.category]);

  const handleAutoFillLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser. Please enter coordinates manually.');
      return;
    }

    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        setShopForm((prev) => ({ ...prev, lat, lng }));

        // Reverse-geocode lat/lng into a readable street address using OpenStreetMap Nominatim
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
            { headers: { Accept: 'application/json' } }
          );
          if (res.ok) {
            const data = await res.json();
            if (data?.display_name) {
              setShopForm((prev) => ({ ...prev, lat, lng, address: data.display_name }));
              toast.success('Address, latitude, and longitude filled automatically.');
              setDetectingLocation(false);
              return;
            }
          }
          toast.success(`Coordinates filled (${lat}, ${lng}). Please type the address.`);
        } catch {
          toast.success(`Coordinates filled (${lat}, ${lng}). Address lookup unavailable.`);
        } finally {
          setDetectingLocation(false);
        }
      },
      (geoErr) => {
        setDetectingLocation(false);
        const msg =
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission denied. You can still enter address and coordinates manually.'
            : 'Unable to detect your location right now. Please enter details manually.';
        toast.error(msg);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCreateShop = async (e) => {
    e.preventDefault();
    setError('');
    setSavingShop(true);
    try {
      const { data } = await api.post('/vendors', {
        shopName: shopForm.shopName.trim(),
        category: shopForm.category.trim(),
        address: shopForm.address.trim(),
        location: {
          type: 'Point',
          coordinates: [Number(shopForm.lng), Number(shopForm.lat)],
        },
      });
      setShops((prev) => [data, ...prev]);
      setSelectedShopId(data._id);
      setShopForm(EMPTY_SHOP_FORM);
      setActiveTab('inventory');
      toast.success(`Shop "${data.shopName}" created!`);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to create shop.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSavingShop(false);
    }
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    if (!selectedShopId) return;
    setError('');
    setSavingProduct(true);

    const payload = {
      vendorId: selectedShopId,
      name: productForm.name.trim(),
      category: productForm.category.trim() || undefined,
      price: Number(productForm.price),
      stock: Number(productForm.stock),
      imageUrl: productForm.imageUrl.trim(),
    };

    try {
      if (editingProductId) {
        const { data } = await api.put(`/products/${editingProductId}`, payload);
        setProducts((prev) => prev.map((p) => (p._id === editingProductId ? data : p)));
        toast.success(`Updated "${data.name}".`);
      } else {
        const { data } = await api.post('/products', payload);
        setProducts((prev) => [data, ...prev]);
        toast.success(`Added "${data.name}" to inventory.`);
      }
      setProductForm(EMPTY_PRODUCT_FORM);
      setEditingProductId(null);
      setShowSuggestions(false);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to save product.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSavingProduct(false);
    }
  };

  const startEditProduct = (product) => {
    setActiveTab('inventory');
    setEditingProductId(product._id);
    setProductForm({
      name: product.name,
      category: product.category || '',
      price: String(product.price),
      stock: String(product.stock),
      imageUrl: product.imageUrl || '',
    });
    setShowSuggestions(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditProduct = () => {
    setEditingProductId(null);
    setProductForm(EMPTY_PRODUCT_FORM);
    setShowSuggestions(false);
  };

  const handleDeleteProduct = async (product) => {
    if (deletingProductId === product._id) return;
    const confirmed = window.confirm(`Delete "${product.name}"? This cannot be undone.`);
    if (!confirmed) return;

    setError('');
    setDeletingProductId(product._id);
    try {
      await api.delete(`/products/${product._id}`);
      if (editingProductId === product._id) {
        cancelEditProduct();
      }
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
      toast.success(`Deleted "${product.name}".`);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to delete product.');
      setError(msg);
      toast.error(msg);
    } finally {
      setDeletingProductId(null);
    }
  };

  // Optimistic UI update backed by persisted DB fields + clean rollback on error
  const handleOrderStatus = async (orderId, nextStatus, fulfillmentStep, toastLabel) => {
    if (updatingOrderId === orderId) return;

    const previousOrders = orders;

    setError('');
    setUpdatingOrderId(orderId);

    // Apply optimistic update immediately
    setOrders((prev) =>
      prev.map((o) =>
        o._id === orderId
          ? {
              ...o,
              ...(nextStatus !== undefined ? { status: nextStatus } : {}),
              ...(typeof fulfillmentStep === 'number' ? { fulfillmentStep } : {}),
            }
          : o
      )
    );

    const payload = {};
    if (nextStatus !== undefined) payload.status = nextStatus;
    if (typeof fulfillmentStep === 'number') payload.fulfillmentStep = fulfillmentStep;

    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, payload);
      setOrders((prev) =>
        prev.map((o) =>
          o._id === orderId
            ? { ...o, status: data.status, fulfillmentStep: data.fulfillmentStep }
            : o
        )
      );
      if (nextStatus === 'cancelled') {
        await loadProducts(selectedShopId);
      }
      toast.success(`Order updated to "${toastLabel || data.status}".`);
    } catch (err) {
      // Roll back optimistic state cleanly if API rejects the transition
      setOrders(previousOrders);
      const msg = getErrorMessage(err, 'Failed to update order status.');
      setError(msg);
      toast.error(msg);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const advanceFulfillmentSubStep = (orderId, step, label) => {
    handleOrderStatus(orderId, undefined, step, label);
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <CardSkeletonGrid count={5} cols="sm:grid-cols-2 lg:grid-cols-5" />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Vendor Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage live inventory, fulfill orders, and track daily revenue in real time.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          Sync Data
        </button>
      </div>

      <div className="mt-5">
        <ErrorBanner message={error} onDismiss={() => setError('')} />
      </div>

      {/* 5 Dynamic KPI Stat Cards */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            label: 'Total Shops',
            value: shops.length,
            sub: 'Active storefronts',
            icon: Store,
          },
          {
            label: 'Live Products',
            value: products.length,
            sub: selectedShop ? selectedShop.shopName : 'No shop selected',
            icon: Package,
          },
          {
            label: 'Low Stock',
            value: lowStockCount,
            sub: '5 units or fewer',
            icon: AlertTriangle,
          },
          {
            label: 'Pending Orders',
            value: pendingOrdersCount,
            sub: 'Awaiting picker',
            icon: ShoppingBag,
          },
          {
            label: "Today's Revenue",
            value: `₹${todaysRevenue.toFixed(0)}`,
            sub: 'Non-cancelled orders',
            icon: IndianRupee,
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {stat.label}
                </p>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
                {stat.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{stat.sub}</p>
            </div>
          );
        })}
      </section>

      {/* Tab Bar + Shop Switcher */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {[
            { id: 'inventory', label: 'Inventory', icon: Boxes, badge: products.length },
            {
              id: 'orders',
              label: 'Incoming Orders',
              icon: ClipboardList,
              badge: pendingOrdersCount > 0 ? pendingOrdersCount : orders.length,
              highlight: pendingOrdersCount > 0,
            },
            { id: 'profile', label: 'Shop Profile', icon: Store },
          ].map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      tab.highlight
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                        : active
                          ? 'bg-slate-100 text-slate-900'
                          : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {shops.length > 0 && (
          <div className="no-scrollbar flex max-w-full items-center gap-2 overflow-x-auto">
            {shops.map((shop) => (
              <button
                key={shop._id}
                type="button"
                onClick={() => {
                  setSelectedShopId(shop._id);
                  cancelEditProduct();
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedShopId === shop._id
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                {shop.shopName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: INVENTORY */}
      {activeTab === 'inventory' && (
        <div className="mt-6 space-y-6">
          {!selectedShop ? (
            <EmptyState
              icon={Store}
              title="Create your shop first"
              description="Add a shop in the Shop Profile tab before adding products."
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white hover:from-emerald-700 hover:to-teal-700"
                >
                  Go to Shop Profile
                </button>
              }
            />
          ) : (
            <>
              {/* Add / Edit Product Form */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <PlusCircle className="h-5 w-5 text-slate-700" />
                    {editingProductId ? 'Edit Product' : `Add Product to ${selectedShop.shopName}`}
                  </h2>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={cancelEditProduct}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel edit
                    </button>
                  )}
                </div>

                <form onSubmit={handleProductSubmit} className="mt-4 grid gap-4 sm:grid-cols-4">
                  <div className="relative sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600">
                      Product Name
                    </label>
                    <input
                      type="text"
                      required
                      value={productForm.name}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                      onChange={(e) => {
                        setProductForm((p) => ({ ...p, name: e.target.value }));
                        setShowSuggestions(true);
                      }}
                      placeholder="Start typing e.g. Organic Tomatoes..."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />

                    {showSuggestions && filteredSuggestions.length > 0 && (
                      <ul className="absolute z-20 mt-1.5 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                        <li className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Suggestions
                        </li>
                        {filteredSuggestions.map((suggestion) => (
                          <li key={suggestion}>
                            <button
                              type="button"
                              onMouseDown={() => {
                                setProductForm((p) => ({ ...p, name: suggestion }));
                                setShowSuggestions(false);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
                            >
                              <ShoppingBag className="h-3.5 w-3.5 text-slate-400" />
                              {suggestion}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600">Category</label>
                    <input
                      type="text"
                      value={productForm.category}
                      onChange={(e) => setProductForm((p) => ({ ...p, category: e.target.value }))}
                      placeholder="Vegetables, Dairy..."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Price (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={productForm.price}
                        onChange={(e) => setProductForm((p) => ({ ...p, price: e.target.value }))}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">Stock</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        value={productForm.stock}
                        onChange={(e) => setProductForm((p) => ({ ...p, stock: e.target.value }))}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                      />
                    </div>
                  </div>

                  {/* Image URL Input + Live Thumbnail Preview */}
                  <div className="flex items-end gap-3 sm:col-span-4">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-slate-600">
                        Product Image URL{' '}
                        <span className="font-normal text-slate-400">(optional)</span>
                      </label>
                      <input
                        type="url"
                        value={productForm.imageUrl}
                        onChange={(e) =>
                          setProductForm((p) => ({ ...p, imageUrl: e.target.value }))
                        }
                        placeholder="https://images.unsplash.com/photo-...?w=500&q=80"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                      />
                    </div>
                    <div className="shrink-0">
                      <ProductImage
                        src={productForm.imageUrl}
                        alt="Preview"
                        category={productForm.category || selectedShop.category}
                        className="h-12 w-12 rounded-xl border border-slate-200"
                        iconClassName="h-5 w-5"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-4">
                    <button
                      type="submit"
                      disabled={savingProduct}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60"
                    >
                      <PlusCircle className="h-4 w-4" />
                      {savingProduct
                        ? 'Saving...'
                        : editingProductId
                          ? 'Update Product'
                          : 'Add Product'}
                    </button>
                  </div>
                </form>
              </section>

              {/* Inventory Table */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                {productsLoading ? (
                  <LoadingState message="Loading products..." />
                ) : products.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={Boxes}
                      title="No products in this shop"
                      description="Use the form above to add your first inventory item."
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-5 py-3.5">Product</th>
                          <th className="px-5 py-3.5">Category</th>
                          <th className="px-5 py-3.5">Price</th>
                          <th className="px-5 py-3.5">Stock Status</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {products.map((product) => (
                          <tr key={product._id} className="transition hover:bg-slate-50">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <ProductImage
                                  src={product.imageUrl}
                                  alt={product.name}
                                  category={product.category || selectedShop.category}
                                  className="h-10 w-10 shrink-0 rounded-lg border border-slate-200"
                                  iconClassName="h-4 w-4"
                                />
                                <span className="font-semibold text-slate-900">
                                  {product.name}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-slate-600">
                              {product.category || '—'}
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="inline-flex items-center font-bold text-slate-900">
                                <IndianRupee className="h-3.5 w-3.5" />
                                {Number(product.price).toFixed(2)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <StockBadge stock={product.stock} />
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingProductId === product._id}
                                  onClick={() => startEditProduct(product)}
                                  title="Edit product"
                                  aria-label={`Edit ${product.name}`}
                                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingProductId === product._id}
                                  onClick={() => handleDeleteProduct(product)}
                                  title={
                                    deletingProductId === product._id
                                      ? 'Deleting...'
                                      : 'Delete product'
                                  }
                                  aria-label={`Delete ${product.name}`}
                                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* TAB 2: INCOMING ORDERS */}
      {activeTab === 'orders' && (
        <section className="mt-6 space-y-4">
          {orders.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No incoming orders yet"
              description="Customer orders for your shops will appear here in real time."
            />
          ) : (
            orders.map((order) => (
                <article
                  key={order._id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-200 hover:border-slate-300 hover:shadow-md"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <p className="text-base font-bold text-slate-900">
                        {order.vendorId?.shopName || 'Shop'} • Order #
                        {order._id.slice(-6).toUpperCase()}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Customer:{' '}
                        <span className="font-semibold text-slate-900">
                          {order.customerId?.name || 'Customer'}
                        </span>{' '}
                        ({order.customerId?.email || '—'})
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {new Date(order.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <ul className="space-y-1.5 text-sm">
                      {order.items.map((item) => (
                        <li
                          key={`${order._id}-${item.productId}`}
                          className="flex justify-between text-slate-700"
                        >
                          <span>
                            {item.name} <span className="text-slate-500">× {item.quantity}</span>
                          </span>
                          <span className="inline-flex items-center font-semibold text-slate-900">
                            <IndianRupee className="h-3.5 w-3.5" />
                            {(item.price * item.quantity).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="inline-flex items-center text-base font-extrabold text-slate-900">
                      Total: <IndianRupee className="ml-1 h-4 w-4" strokeWidth={2.5} />
                      {Number(order.totalAmount).toFixed(2)}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {order.status === 'order_received' && (
                        <>
                          <button
                            type="button"
                            disabled={updatingOrderId === order._id}
                            onClick={() =>
                              handleOrderStatus(order._id, 'packing', 1, 'Packing Your Order')
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Start Packing
                          </button>
                          <button
                            type="button"
                            disabled={updatingOrderId === order._id}
                            onClick={() =>
                              handleOrderStatus(order._id, 'cancelled', undefined, 'Cancelled')
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        </>
                      )}

                      {order.status === 'packing' && (
                        <>
                          <button
                            type="button"
                            disabled={updatingOrderId === order._id}
                            onClick={() =>
                              handleOrderStatus(
                                order._id,
                                'ready_for_pickup',
                                2,
                                'Packed & Ready'
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            Mark Packed &amp; Ready
                          </button>
                          <button
                            type="button"
                            disabled={updatingOrderId === order._id}
                            onClick={() =>
                              handleOrderStatus(order._id, 'cancelled', undefined, 'Cancelled')
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        </>
                      )}

                      {order.status === 'ready_for_pickup' && (
                        <button
                          type="button"
                          disabled={updatingOrderId === order._id}
                          onClick={() =>
                            handleOrderStatus(
                              order._id,
                              'out_for_delivery',
                              3,
                              'Out for Delivery'
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
                        >
                          <Bike className="h-3.5 w-3.5" />
                          Dispatch Order
                        </button>
                      )}

                      {order.status === 'out_for_delivery' && (
                        <button
                          type="button"
                          disabled={updatingOrderId === order._id}
                          onClick={() =>
                            handleOrderStatus(order._id, 'delivered', 4, 'Delivered')
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Delivered
                        </button>
                      )}
                    </div>
                  </div>
                </article>
            ))
          )}
        </section>
      )}

      {/* TAB 3: SHOP PROFILE */}
      {activeTab === 'profile' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {selectedShop && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Store className="h-5 w-5 text-slate-700" />
                Active Shop Details
              </h2>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-slate-600">Shop Name</span>
                  <span className="font-semibold text-slate-900">{selectedShop.shopName}</span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-slate-600">Category</span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {selectedShop.category}
                  </span>
                </div>
                <div className="border-b border-slate-200 pb-2.5">
                  <span className="block text-slate-600">Address</span>
                  <span className="mt-1 flex items-center gap-1.5 font-medium text-slate-900">
                    <MapPin className="h-4 w-4 text-slate-500" />
                    {selectedShop.address}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Coordinates (lng, lat)</span>
                  <span className="font-mono text-xs text-slate-700">
                    {selectedShop.location?.coordinates?.join(', ') || '—'}
                  </span>
                </div>
              </div>
            </section>
          )}

          <section
            className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-xs ${
              selectedShop ? '' : 'lg:col-span-2'
            }`}
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <PlusCircle className="h-5 w-5 text-slate-700" />
              {shops.length === 0 ? 'Create your first shop' : 'Register another shop'}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Add your shop location so nearby customers can discover it via geospatial search.
            </p>

            <form onSubmit={handleCreateShop} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600">Shop Name</label>
                <input
                  type="text"
                  required
                  value={shopForm.shopName}
                  onChange={(e) => setShopForm((p) => ({ ...p, shopName: e.target.value }))}
                  placeholder="FreshLeaf Greens"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div className="relative">
                <label className="block text-xs font-semibold text-slate-600">Category</label>
                <input
                  type="text"
                  required
                  value={shopForm.category}
                  onFocus={() => setShowCategoryList(true)}
                  onBlur={() => setTimeout(() => setShowCategoryList(false), 150)}
                  onChange={(e) => {
                    setShopForm((p) => ({ ...p, category: e.target.value }));
                    setShowCategoryList(true);
                  }}
                  placeholder="Select or type a category"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />

                {showCategoryList && (
                  <div className="absolute z-20 mt-1.5 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                    <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Pick or type your own
                    </p>
                    <div className="flex flex-wrap gap-1.5 p-1">
                      {filteredShopCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onMouseDown={() => {
                            setShopForm((p) => ({ ...p, category: cat }));
                            setShowCategoryList(false);
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                            shopForm.category.toLowerCase() === cat.toLowerCase()
                              ? 'border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                      {filteredShopCategories.length === 0 && (
                        <span className="px-2 py-1 text-xs text-slate-500">
                          Press Create Shop to use custom category &ldquo;{shopForm.category}&rdquo;
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                <div>
                  <p className="text-xs font-semibold text-slate-700">Shop Location</p>
                  <p className="text-[11px] text-slate-500">
                    Click Auto-Fill Location to detect latitude, longitude &amp; street address automatically.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={detectingLocation}
                  onClick={handleAutoFillLocation}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-100 disabled:opacity-60"
                >
                  {detectingLocation ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  ) : (
                    <Crosshair className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  {detectingLocation ? 'Detecting location...' : 'Auto-Fill Location'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">Latitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={shopForm.lat}
                  onChange={(e) => setShopForm((p) => ({ ...p, lat: e.target.value }))}
                  placeholder="Enter latitude"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">Longitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={shopForm.lng}
                  onChange={(e) => setShopForm((p) => ({ ...p, lng: e.target.value }))}
                  placeholder="Enter longitude"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600">Address</label>
                <input
                  type="text"
                  required
                  value={shopForm.address}
                  onChange={(e) => setShopForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Auto-filled from GPS or enter street address"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={savingShop}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60"
                >
                  <PlusCircle className="h-4 w-4" />
                  {savingShop ? 'Creating shop...' : 'Create Shop'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

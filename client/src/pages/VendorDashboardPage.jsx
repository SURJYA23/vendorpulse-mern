import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Boxes,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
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
import {
  readOrderMetaMap,
  saveOrderMeta,
} from '../utils/categoryIcons';
import { CardSkeletonGrid, EmptyState, ErrorBanner, LoadingState } from '../components/Feedback';
import { OrderStatusBadge, StockBadge } from '../components/StatusBadge';
import ProductImage from '../components/ProductImage';

const EMPTY_PRODUCT_FORM = { name: '', category: '', price: '', stock: '', imageUrl: '' };
const EMPTY_SHOP_FORM = {
  shopName: '',
  category: 'Groceries',
  address: '',
  lat: '12.9719',
  lng: '77.6408',
};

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

export default function VendorDashboardPage() {
  const { user } = useAuth();

  const [shops, setShops] = useState([]);
  const [selectedShopId, setSelectedShopId] = useState('');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderMetaMap, setOrderMetaMap] = useState({});
  const [activeTab, setActiveTab] = useState('inventory'); // 'inventory' | 'orders' | 'profile'

  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Create shop state
  const [shopForm, setShopForm] = useState(EMPTY_SHOP_FORM);
  const [savingShop, setSavingShop] = useState(false);

  // Add / edit product state
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [editingProductId, setEditingProductId] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const [updatingOrderId, setUpdatingOrderId] = useState(null);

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
      setOrderMetaMap(readOrderMetaMap());
      setSelectedShopId((prev) =>
        myShops.some((s) => s._id === prev) ? prev : myShops[0]?._id || ''
      );
      if (myShops.length === 0) {
        setActiveTab('profile');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  const loadProducts = useCallback(async (vendorId) => {
    if (!vendorId) {
      setProducts([]);
      return;
    }
    setProductsLoading(true);
    try {
      const { data } = await api.get(`/products/vendor/${vendorId}`);
      setProducts(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load products for selected shop.'));
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadProducts(selectedShopId);
  }, [selectedShopId, loadProducts]);

  const showSuccess = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const selectedShop = useMemo(
    () => shops.find((s) => s._id === selectedShopId) || null,
    [shops, selectedShopId]
  );

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= 5).length,
    [products]
  );

  const activeOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pending' || o.status === 'accepted').length,
    [orders]
  );

  const completedOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'completed').length,
    [orders]
  );

  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === 'pending').length,
    [orders]
  );

  const filteredSuggestions = useMemo(() => {
    const q = productForm.name.trim().toLowerCase();
    if (!q) return PRODUCT_SUGGESTIONS.slice(0, 6);
    return PRODUCT_SUGGESTIONS.filter(
      (item) => item.toLowerCase().includes(q) && item.toLowerCase() !== q
    ).slice(0, 6);
  }, [productForm.name]);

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
      showSuccess(`Shop "${data.shopName}" created!`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create shop.'));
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
        await api.put(`/products/${editingProductId}`, payload);
        showSuccess('Product updated successfully.');
      } else {
        await api.post('/products', payload);
        showSuccess('Product added successfully.');
      }
      setProductForm(EMPTY_PRODUCT_FORM);
      setEditingProductId(null);
      setShowSuggestions(false);
      await loadProducts(selectedShopId);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save product.'));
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
    const confirmed = window.confirm(`Delete "${product.name}"? This cannot be undone.`);
    if (!confirmed) return;

    setError('');
    try {
      await api.delete(`/products/${product._id}`);
      if (editingProductId === product._id) {
        cancelEditProduct();
      }
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
      showSuccess(`Deleted "${product.name}".`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete product.'));
    }
  };

  const handleOrderStatus = async (orderId, nextStatus, fulfillmentStep) => {
    setError('');
    setUpdatingOrderId(orderId);
    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, status: data.status } : o))
      );
      if (typeof fulfillmentStep === 'number') {
        saveOrderMeta(orderId, { fulfillmentStep });
        setOrderMetaMap(readOrderMetaMap());
      }
      if (nextStatus === 'cancelled') {
        await loadProducts(selectedShopId);
      }
      showSuccess(`Order updated to "${nextStatus}".`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update order status.'));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Tracks intermediate quick-commerce fulfillment steps (Packed / Out for Delivery)
  // while keeping the backend status enum cleanly at `accepted` until Delivered
  const advanceFulfillmentSubStep = (orderId, step, label) => {
    saveOrderMeta(orderId, { fulfillmentStep: step });
    setOrderMetaMap(readOrderMetaMap());
    showSuccess(`Order marked as "${label}".`);
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <CardSkeletonGrid count={4} cols="sm:grid-cols-2 lg:grid-cols-4" />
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
          <p className="mt-1 text-sm text-slate-500">
            Manage live inventory, fulfill orders, and update your shop profile.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-emerald-200 hover:bg-emerald-50/50 hover:text-emerald-700"
        >
          <RefreshCw className="h-4 w-4" />
          Sync Data
        </button>
      </div>

      {/* Feedback banners */}
      <div className="mt-5 space-y-3">
        <ErrorBanner message={error} onDismiss={() => setError('')} />
        {feedback && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {feedback}
          </div>
        )}
      </div>

      {/* 4 Summary Stat Cards with Colored Icon Squares */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Total Products',
            value: products.length,
            sub: selectedShop ? selectedShop.shopName : 'No shop selected',
            icon: Package,
            tone: 'bg-indigo-50 text-indigo-600',
          },
          {
            label: 'Low Stock',
            value: lowStockCount,
            sub: '5 units or fewer',
            icon: AlertTriangle,
            tone: 'bg-amber-50 text-amber-600',
          },
          {
            label: 'Active Orders',
            value: activeOrdersCount,
            sub: `${pendingCount} awaiting picker`,
            icon: ShoppingBag,
            tone: 'bg-sky-50 text-sky-600',
          },
          {
            label: 'Completed',
            value: completedOrdersCount,
            sub: 'Successfully delivered',
            icon: CheckCircle2,
            tone: 'bg-emerald-50 text-emerald-600',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-xs transition hover:shadow-sm"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {stat.label}
                </p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
                  {stat.value}
                </p>
                <p className="mt-1 truncate text-xs text-slate-500">{stat.sub}</p>
              </div>
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${stat.tone}`}
              >
                <Icon className="h-6 w-6" />
              </span>
            </div>
          );
        })}
      </section>

      {/* Tab Bar + Shop Switcher */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex gap-1.5 rounded-xl bg-slate-100/90 p-1">
          {[
            { id: 'inventory', label: 'Inventory', icon: Boxes, badge: products.length },
            {
              id: 'orders',
              label: 'Incoming Orders',
              icon: ClipboardList,
              badge: pendingCount > 0 ? pendingCount : orders.length,
              highlight: pendingCount > 0,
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
                        ? 'bg-amber-400 text-slate-900'
                        : active
                          ? 'bg-emerald-50 text-emerald-700'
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
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Go to Shop Profile
                </button>
              }
            />
          ) : (
            <>
              {/* Add / Edit Product Form */}
              <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <PlusCircle className="h-5 w-5 text-emerald-600" />
                    {editingProductId ? 'Edit Product' : `Add Product to ${selectedShop.shopName}`}
                  </h2>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={cancelEditProduct}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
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
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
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
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700"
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
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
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
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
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
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                      />
                    </div>
                  </div>

                  {/* Image URL Input + Live Thumbnail Preview */}
                  <div className="flex items-end gap-3 sm:col-span-4">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-slate-600">
                        Product Image URL <span className="font-normal text-slate-400">(optional)</span>
                      </label>
                      <input
                        type="url"
                        value={productForm.imageUrl}
                        onChange={(e) =>
                          setProductForm((p) => ({ ...p, imageUrl: e.target.value }))
                        }
                        placeholder="https://images.unsplash.com/photo-...?w=500&q=80"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                      />
                    </div>
                    <div className="shrink-0 text-center">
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60"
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
              <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xs">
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
                      <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-5 py-3.5">Product</th>
                          <th className="px-5 py-3.5">Category</th>
                          <th className="px-5 py-3.5">Price</th>
                          <th className="px-5 py-3.5">Stock Status</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {products.map((product) => (
                          <tr key={product._id} className="transition hover:bg-emerald-50/30">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <ProductImage
                                  src={product.imageUrl}
                                  alt={product.name}
                                  category={product.category || selectedShop.category}
                                  className="h-10 w-10 shrink-0 rounded-lg border border-slate-200/70"
                                  iconClassName="h-4 w-4"
                                />
                                <span className="font-semibold text-slate-900">
                                  {product.name}
                                </span>
                              </div>
                            </td>
                              <td className="px-5 py-3.5 text-slate-500">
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
                                    onClick={() => startEditProduct(product)}
                                    title="Edit product"
                                    aria-label={`Edit ${product.name}`}
                                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(product)}
                                    title="Delete product"
                                    aria-label={`Delete ${product.name}`}
                                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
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
            orders.map((order) => {
              const meta = orderMetaMap[order._id] || {};
              const step = typeof meta.fulfillmentStep === 'number' ? meta.fulfillmentStep : 1;

              return (
                <article
                  key={order._id}
                  className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs transition hover:shadow-md"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-base font-bold text-slate-900">
                        {order.vendorId?.shopName || 'Shop'} • Order #
                        {order._id.slice(-6).toUpperCase()}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Customer:{' '}
                        <span className="font-semibold text-slate-700">
                          {order.customerId?.name || 'Customer'}
                        </span>{' '}
                        ({order.customerId?.email || '—'})
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {new Date(order.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50/80 p-4">
                    <ul className="space-y-1.5 text-sm">
                      {order.items.map((item) => (
                        <li
                          key={`${order._id}-${item.productId}`}
                          className="flex justify-between text-slate-700"
                        >
                          <span>
                            {item.name} <span className="text-slate-400">× {item.quantity}</span>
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
                      {order.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={updatingOrderId === order._id}
                            onClick={() => handleOrderStatus(order._id, 'accepted', 1)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Assign Picker
                          </button>
                          <button
                            type="button"
                            disabled={updatingOrderId === order._id}
                            onClick={() => handleOrderStatus(order._id, 'cancelled')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        </>
                      )}

                      {order.status === 'accepted' && (
                        <>
                          {step < 2 && (
                            <button
                              type="button"
                              onClick={() => advanceFulfillmentSubStep(order._id, 2, 'Packed')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700"
                            >
                              <PackageCheck className="h-3.5 w-3.5" />
                              Mark Packed
                            </button>
                          )}
                          {step < 3 && (
                            <button
                              type="button"
                              onClick={() =>
                                advanceFulfillmentSubStep(order._id, 3, 'Out for Delivery')
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-600"
                            >
                              <Bike className="h-3.5 w-3.5" />
                              Dispatch
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={updatingOrderId === order._id}
                            onClick={() => handleOrderStatus(order._id, 'completed', 4)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Delivered
                          </button>
                          <button
                            type="button"
                            disabled={updatingOrderId === order._id}
                            onClick={() => handleOrderStatus(order._id, 'cancelled')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 3: SHOP PROFILE */}
      {activeTab === 'profile' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {selectedShop && (
            <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Store className="h-5 w-5 text-emerald-600" />
                Active Shop Details
              </h2>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-500">Shop Name</span>
                  <span className="font-semibold text-slate-900">{selectedShop.shopName}</span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-500">Category</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {selectedShop.category}
                  </span>
                </div>
                <div className="border-b border-slate-100 pb-2.5">
                  <span className="block text-slate-500">Address</span>
                  <span className="mt-1 flex items-center gap-1.5 font-medium text-slate-900">
                    <MapPin className="h-4 w-4 text-emerald-600" />
                    {selectedShop.address}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Coordinates (lng, lat)</span>
                  <span className="font-mono text-xs text-slate-700">
                    {selectedShop.location?.coordinates?.join(', ') || '—'}
                  </span>
                </div>
              </div>
            </section>
          )}

          <section
            className={`rounded-2xl border border-slate-100 bg-white p-6 shadow-xs ${
              selectedShop ? '' : 'lg:col-span-2'
            }`}
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <PlusCircle className="h-5 w-5 text-emerald-600" />
              {shops.length === 0 ? 'Create your first shop' : 'Register another shop'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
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
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">Category</label>
                <input
                  type="text"
                  required
                  value={shopForm.category}
                  onChange={(e) => setShopForm((p) => ({ ...p, category: e.target.value }))}
                  placeholder="Groceries, Bakery..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600">Address</label>
                <input
                  type="text"
                  required
                  value={shopForm.address}
                  onChange={(e) => setShopForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="12th Main Rd, Indiranagar, Bengaluru"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">Latitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={shopForm.lat}
                  onChange={(e) => setShopForm((p) => ({ ...p, lat: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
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
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={savingShop}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60"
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

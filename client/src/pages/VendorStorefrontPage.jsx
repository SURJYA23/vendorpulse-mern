import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Home,
  IndianRupee,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { getCategoryMeta } from '../utils/categoryIcons';
import { CardSkeletonGrid, EmptyState, ErrorBanner } from '../components/Feedback';
import { StockBadge } from '../components/StatusBadge';
import ProductImage from '../components/ProductImage';
import TiltCard3D from '../components/TiltCard3D';

const PAYMENT_OPTIONS = [
  {
    id: 'UPI',
    label: 'UPI',
    desc: 'GPay / PhonePe / Paytm',
    icon: QrCode,
    badgeClass: 'bg-slate-100 text-slate-700',
    activeBadgeClass: 'bg-slate-900 text-white',
  },
  {
    id: 'Card',
    label: 'Credit / Debit Card',
    desc: 'Visa, Mastercard, RuPay',
    icon: CreditCard,
    badgeClass: 'bg-slate-100 text-slate-700',
    activeBadgeClass: 'bg-slate-900 text-white',
  },
  {
    id: 'COD',
    label: 'Cash on Delivery',
    desc: 'Pay when delivered',
    icon: Banknote,
    badgeClass: 'bg-slate-100 text-slate-700',
    activeBadgeClass: 'bg-slate-900 text-white',
  },
];

export default function VendorStorefrontPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const { getVendorCart, setItemQuantity, clearVendorCart, setActiveVendorId } = useCart();
  const toast = useToast();

  const [vendor, setVendor] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Checkout drawer/modal state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('12th Main Rd, Indiranagar, Bengaluru');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [orderError, setOrderError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  const cart = getVendorCart(id);

  useEffect(() => {
    setActiveVendorId(id);
  }, [id, setActiveVendorId]);

  const loadStorefront = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vendorRes, productsRes] = await Promise.all([
        api.get(`/vendors/${id}`),
        api.get(`/products/vendor/${id}`),
      ]);
      setVendor(vendorRes.data);
      setProducts(productsRes.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load vendor storefront.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  const updateCartQty = (product, nextQty) => {
    setOrderError('');
    setOrderSuccess(null);

    if (nextQty > product.stock) {
      toast.info(`Max stock reached for ${product.name} (${product.stock}).`);
      return;
    }

    const prevQty = cart[product._id] || 0;
    const clamped = setItemQuantity(id, product._id, nextQty, product.stock);

    if (prevQty === 0 && clamped === 1) {
      toast.success(`Added ${product.name} to cart.`);
    } else if (prevQty === 1 && clamped === 0) {
      toast.info(`Removed ${product.name} from cart.`);
    }
  };

  const cartItems = useMemo(
    () =>
      Object.entries(cart)
        .map(([productId, quantity]) => {
          const product = products.find((p) => p._id === productId);
          return product ? { product, quantity } : null;
        })
        .filter(Boolean),
    [cart, products]
  );

  const totalItemCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const estimatedTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cartItems]
  );

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cartItems.length === 0) return;

    setOrderError('');
    setOrderSuccess(null);
    setPlacingOrder(true);

    try {
      const payload = {
        vendorId: vendor._id,
        paymentMethod,
        deliveryAddress: deliveryAddress.trim(),
        items: cartItems.map(({ product, quantity }) => ({
          productId: product._id,
          quantity,
        })),
      };
      const { data } = await api.post('/orders', payload);
      setOrderSuccess(data);
      clearVendorCart(id);
      setCheckoutOpen(false);
      toast.success('Order placed successfully!');
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to place order.');
      setOrderError(msg);
      toast.error(msg);
      setPlacingOrder(false);
      return;
    }

    // Refresh inventory separately so a refresh error never masks a successful order
    try {
      const { data: refreshedProducts } = await api.get(`/products/vendor/${id}`);
      setProducts(refreshedProducts);
    } catch (refreshErr) {
      console.warn('Order succeeded, but product stock refresh failed:', refreshErr);
    } finally {
      setPlacingOrder(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8 h-32 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        <CardSkeletonGrid count={8} cols="grid-cols-2 md:grid-cols-3 lg:grid-cols-4" />
      </main>
    );
  }

  if (error || !vendor) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ErrorBanner message={error || 'Vendor not found.'} />
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to all vendors
        </Link>
      </main>
    );
  }

  const canOrder = isAuthenticated && user?.role === 'customer';
  const { icon: VendorIcon, boxClass: vendorBoxClass } = getCategoryMeta(vendor.category || '');

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 pb-12 sm:px-6 sm:py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to vendors
      </Link>

      {/* Shop Header Banner */}
      <section className="mt-4 flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-start gap-4">
          <span
            className={`hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl sm:flex ${vendorBoxClass}`}
          >
            <VendorIcon className="h-7 w-7" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                <Store className="h-3.5 w-3.5" />
                {vendor.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                15–20 mins
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {vendor.shopName}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
              {vendor.address}
            </p>
          </div>
        </div>

        {!isAuthenticated ? (
          <Link
            to="/login"
            state={{ from: `/vendor/${id}` }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:from-emerald-700 hover:to-teal-700"
          >
            Sign in to Order
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : user.role !== 'customer' ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700">
            Viewing as Vendor — switch to a customer account to order.
          </div>
        ) : totalItemCount > 0 ? (
          <button
            type="button"
            onClick={() => {
              setOrderError('');
              setCheckoutOpen(true);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-700"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>
              Checkout ({totalItemCount} · ₹{estimatedTotal.toFixed(0)})
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : null}
      </section>

      {/* Order Confirmation Banner */}
      {orderSuccess && (
        <div className="animate-fade-in mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">Order placed successfully!</p>
              <p className="inline-flex items-center gap-1 text-xs text-slate-600">
                Total: <IndianRupee className="h-3 w-3" />
                {Number(orderSuccess.totalAmount).toFixed(2)} • Payment:{' '}
                <span className="font-semibold text-slate-900">
                  {orderSuccess.paymentMethod === 'COD'
                    ? 'Cash on Delivery'
                    : orderSuccess.paymentMethod}
                </span>
              </p>
            </div>
          </div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-semibold text-white transition hover:from-emerald-700 hover:to-teal-700"
          >
            Track Order
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Picture-Format Products Grid */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Available Products ({products.length})
          </h2>
        </div>

        {products.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No products added yet — check back soon"
            description="This vendor hasn't published any items to their storefront yet."
            action={
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:from-emerald-700 hover:to-teal-700"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Vendors
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product, idx) => {
              const qty = cart[product._id] || 0;
              const outOfStock = product.stock <= 0;
              const atMaxStock = qty > 0 && qty >= product.stock;

              return (
                <TiltCard3D
                  key={product._id}
                  maxTilt={7}
                  scale={1.02}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className="animate-card-enter group flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-xs transition-shadow hover:border-slate-300 hover:shadow-xl hover:shadow-slate-900/10"
                >
                  <div>
                    <div className="relative">
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        category={product.category || vendor.category}
                        className="aspect-square w-full rounded-xl"
                        iconClassName="h-12 w-12"
                      />
                      <div className="absolute left-2 top-2">
                        <StockBadge stock={product.stock} />
                      </div>
                    </div>

                    <div className="mt-3 px-0.5">
                      {product.category && (
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {product.category}
                        </p>
                      )}
                      <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-slate-900">
                        {product.name}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-slate-200 px-0.5 pt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="inline-flex items-center text-base font-extrabold text-slate-900">
                        <IndianRupee className="h-3.5 w-3.5 text-slate-700" strokeWidth={2.5} />
                        {Number(product.price).toFixed(0)}
                      </p>

                      {qty === 0 ? (
                        <button
                          type="button"
                          disabled={outOfStock || !canOrder}
                          onClick={() => updateCartQty(product, 1)}
                          className="inline-flex items-center gap-0.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-xs transition hover:from-emerald-700 hover:to-teal-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500"
                        >
                          <Plus className="h-3 w-3" strokeWidth={2.5} />
                          {outOfStock ? 'Out' : 'ADD'}
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 p-0.5 text-white shadow-xs">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product, qty - 1)}
                            className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15 transition hover:bg-white/25"
                            aria-label={`Decrease ${product.name}`}
                          >
                            <Minus className="h-3 w-3" strokeWidth={2.5} />
                          </button>
                          <span className="min-w-[1.25rem] text-center text-xs font-bold">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={atMaxStock}
                            onClick={() => updateCartQty(product, qty + 1)}
                            className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15 transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Increase ${product.name}`}
                          >
                            <Plus className="h-3 w-3" strokeWidth={2.5} />
                          </button>
                        </div>
                      )}
                    </div>

                    {atMaxStock && (
                      <p className="mt-1.5 text-right text-[10px] font-semibold text-amber-700">
                        Max stock reached
                      </p>
                    )}
                  </div>
                </TiltCard3D>
              );
            })}
          </div>
        )}
      </section>

      {/* Checkout Modal / Drawer */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="animate-slide-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-900">
                  <ShoppingBag className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Checkout</h2>
                  <p className="text-xs text-slate-600">{vendor.shopName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close checkout"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="mt-5 space-y-5">
              <ErrorBanner message={orderError} onDismiss={() => setOrderError('')} />

              {/* Order Items Summary with Thumbnails */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Order Summary ({totalItemCount})
                </p>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {cartItems.map(({ product, quantity }) => (
                    <li key={product._id} className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          category={product.category || vendor.category}
                          className="h-12 w-12 shrink-0 rounded-lg border border-slate-200"
                          iconClassName="h-5 w-5"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{product.name}</p>
                          <p className="text-xs text-slate-600">
                            Qty: {quantity} × ₹{Number(product.price).toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center font-bold text-slate-900">
                        <IndianRupee className="h-3.5 w-3.5" />
                        {(product.price * quantity).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-sm font-semibold text-slate-700">Estimated Total</span>
                  <span className="inline-flex items-center text-base font-extrabold text-slate-900">
                    <IndianRupee className="h-4 w-4" strokeWidth={2.5} />
                    {estimatedTotal.toFixed(2)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600">
                  Final price &amp; stock are verified on the server when placing the order.
                </p>
              </div>

              {/* Delivery Address */}
              <div>
                <label
                  htmlFor="delivery-address"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900"
                >
                  <Home className="h-4 w-4 text-slate-600" />
                  Delivery Address
                </label>
                <div className="relative mt-1.5">
                  <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <textarea
                    id="delivery-address"
                    rows={2}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Flat, building, street, landmark..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>
              </div>

              {/* Payment Method Cards */}
              <div>
                <span className="block text-sm font-semibold text-slate-900">
                  Payment Method
                </span>
                <div className="mt-2 space-y-2.5">
                  {PAYMENT_OPTIONS.map((option) => {
                    const active = paymentMethod === option.id;
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setPaymentMethod(option.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                              active ? option.activeBadgeClass : option.badgeClass
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                          </span>
                          <div>
                            <p className="text-sm font-bold text-slate-900">{option.label}</p>
                            <p className="text-xs text-slate-600">{option.desc}</p>
                          </div>
                        </div>

                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {active && <CheckCircle2 className="h-4 w-4" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={placingOrder}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {placingOrder ? (
                  'Placing order...'
                ) : (
                  <>
                    Place Order •
                    <span className="inline-flex items-center">
                      <IndianRupee className="h-3.5 w-3.5" strokeWidth={2.5} />
                      {estimatedTotal.toFixed(2)}
                    </span>
                  </>
                )}
                {!placingOrder && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

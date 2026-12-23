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
import { useCartBadge } from '../context/CartContext';
import { getCategoryMeta, saveOrderMeta } from '../utils/categoryIcons';
import { CardSkeletonGrid, EmptyState, ErrorBanner } from '../components/Feedback';
import { StockBadge } from '../components/StatusBadge';
import ProductImage from '../components/ProductImage';

const PAYMENT_OPTIONS = [
  {
    id: 'UPI',
    label: 'UPI',
    desc: 'GPay / PhonePe / Paytm',
    icon: QrCode,
    badgeClass: 'bg-purple-50 text-purple-600',
    activeBadgeClass: 'bg-purple-600 text-white',
  },
  {
    id: 'Card',
    label: 'Credit / Debit Card',
    desc: 'Visa, Mastercard, RuPay',
    icon: CreditCard,
    badgeClass: 'bg-blue-50 text-blue-600',
    activeBadgeClass: 'bg-blue-600 text-white',
  },
  {
    id: 'COD',
    label: 'Cash on Delivery',
    desc: 'Pay when delivered',
    icon: Banknote,
    badgeClass: 'bg-emerald-50 text-emerald-600',
    activeBadgeClass: 'bg-emerald-600 text-white',
  },
];

export default function VendorStorefrontPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const { syncCartBadge } = useCartBadge();

  const [vendor, setVendor] = useState(null);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({}); // { [productId]: quantity }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Checkout drawer/modal state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('12th Main Rd, Indiranagar, Bengaluru');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [orderError, setOrderError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [placingOrder, setPlacingOrder] = useState(false);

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
    const clamped = Math.max(0, Math.min(nextQty, product.stock));
    setCart((prev) => {
      if (clamped === 0) {
        const copy = { ...prev };
        delete copy[product._id];
        return copy;
      }
      return { ...prev, [product._id]: clamped };
    });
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

  useEffect(() => {
    syncCartBadge(totalItemCount, totalItemCount > 0 ? id : null);
  }, [totalItemCount, id, syncCartBadge]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cartItems.length === 0) return;

    setOrderError('');
    setOrderSuccess(null);
    setPlacingOrder(true);

    try {
      const payload = {
        vendorId: vendor._id,
        items: cartItems.map(({ product, quantity }) => ({
          productId: product._id,
          quantity,
        })),
      };
      const { data } = await api.post('/orders', payload);
      saveOrderMeta(data._id, {
        paymentMethod,
        deliveryAddress: deliveryAddress.trim(),
        fulfillmentStep: 0,
      });
      setOrderSuccess({ ...data, paymentMethod });
      setCart({});
      setCheckoutOpen(false);
      const { data: refreshedProducts } = await api.get(`/products/vendor/${id}`);
      setProducts(refreshedProducts);
    } catch (err) {
      setOrderError(getErrorMessage(err, 'Failed to place order.'));
    } finally {
      setPlacingOrder(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8 h-32 animate-pulse rounded-3xl border border-slate-100 bg-white" />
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
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to all vendors
        </Link>
      </main>
    );
  }

  const canOrder = isAuthenticated && user?.role === 'customer';
  const { icon: VendorIcon, boxClass: vendorBoxClass, badgeClass: vendorBadgeClass } =
    getCategoryMeta(vendor.category || '');

  return (
    <main
      className={`mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 ${
        totalItemCount > 0 ? 'pb-28' : ''
      }`}
    >
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-emerald-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to vendors
      </Link>

      {/* Shop Header Banner */}
      <section className="mt-4 flex flex-col justify-between gap-4 rounded-3xl border border-slate-100 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-start gap-4">
          <span
            className={`hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl sm:flex ${vendorBoxClass}`}
          >
            <VendorIcon className="h-7 w-7" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${vendorBadgeClass}`}
              >
                <Store className="h-3.5 w-3.5" />
                {vendor.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                15–20 mins
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {vendor.shopName}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
              {vendor.address}
            </p>
          </div>
        </div>

        {!isAuthenticated ? (
          <Link
            to="/login"
            state={{ from: `/vendor/${id}` }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
          >
            Sign in to Order
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : user.role !== 'customer' ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
            Viewing as Vendor — switch to a customer account to order.
          </div>
        ) : null}
      </section>

      {/* Order Confirmation Banner */}
      {orderSuccess && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-bold">Order placed successfully!</p>
              <p className="inline-flex items-center gap-1 text-xs text-emerald-800">
                Total: <IndianRupee className="h-3 w-3" />
                {Number(orderSuccess.totalAmount).toFixed(2)} • Payment:{' '}
                <span className="font-semibold">
                  {orderSuccess.paymentMethod === 'COD'
                    ? 'Cash on Delivery'
                    : orderSuccess.paymentMethod}
                </span>
              </p>
            </div>
          </div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            Track Order
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Flipkart / Blinkit Picture-Format Products Grid */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Available Products ({products.length})
          </h2>
        </div>

        {products.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No products listed yet"
            description="This shop hasn't added any inventory items yet. Check back soon!"
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => {
              const qty = cart[product._id] || 0;
              const outOfStock = product.stock <= 0;

              return (
                <article
                  key={product._id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200/80 hover:shadow-md"
                >
                  <div>
                    {/* Product photo with floating stock badge */}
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
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {product.category}
                        </p>
                      )}
                      <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-slate-900">
                        {product.name}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 px-0.5 pt-2 border-t border-slate-100">
                    <p className="inline-flex items-center text-base font-extrabold text-slate-900">
                      <IndianRupee className="h-3.5 w-3.5 text-slate-700" strokeWidth={2.5} />
                      {Number(product.price).toFixed(0)}
                    </p>

                    {qty === 0 ? (
                      <button
                        type="button"
                        disabled={outOfStock || !canOrder}
                        onClick={() => updateCartQty(product, 1)}
                        className="inline-flex items-center gap-0.5 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-emerald-700 transition hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                      >
                        <Plus className="h-3 w-3" strokeWidth={2.5} />
                        {outOfStock ? 'Out' : 'ADD'}
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 p-0.5 text-white shadow-xs shadow-emerald-600/20">
                        <button
                          type="button"
                          onClick={() => updateCartQty(product, qty - 1)}
                          className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15 transition hover:bg-white/25"
                          aria-label={`Decrease ${product.name}`}
                        >
                          <Minus className="h-3 w-3" strokeWidth={2.5} />
                        </button>
                        <span className="min-w-[1.25rem] text-center text-xs font-bold">{qty}</span>
                        <button
                          type="button"
                          disabled={qty >= product.stock}
                          onClick={() => updateCartQty(product, qty + 1)}
                          className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15 transition hover:bg-white/25 disabled:opacity-40"
                          aria-label={`Increase ${product.name}`}
                        >
                          <Plus className="h-3 w-3" strokeWidth={2.5} />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Blinkit-style Floating Sticky Bottom Cart Bar */}
      {canOrder && totalItemCount > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-40 px-4">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 rounded-2xl bg-emerald-600 px-5 py-3.5 text-white shadow-xl shadow-emerald-900/25 ring-1 ring-emerald-500">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                <ShoppingBag className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-emerald-100">
                  {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} added
                </p>
                <p className="inline-flex items-center text-base font-extrabold leading-tight">
                  <IndianRupee className="h-4 w-4" strokeWidth={2.5} />
                  {estimatedTotal.toFixed(2)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setOrderError('');
                setCheckoutOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-emerald-700 shadow-xs transition hover:bg-emerald-50"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Checkout Modal / Drawer */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ShoppingBag className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Checkout</h2>
                  <p className="text-xs text-slate-500">{vendor.shopName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close checkout"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="mt-5 space-y-5">
              <ErrorBanner message={orderError} onDismiss={() => setOrderError('')} />

              {/* Order Items Summary with Thumbnails */}
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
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
                          className="h-12 w-12 shrink-0 rounded-lg border border-slate-200/70"
                          iconClassName="h-5 w-5"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">{product.name}</p>
                          <p className="text-xs text-slate-500">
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
                <div className="mt-3 flex items-center justify-between border-t border-slate-200/80 pt-3">
                  <span className="text-sm font-semibold text-slate-700">Estimated Total</span>
                  <span className="inline-flex items-center text-base font-extrabold text-slate-900">
                    <IndianRupee className="h-4 w-4" strokeWidth={2.5} />
                    {estimatedTotal.toFixed(2)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Final price &amp; stock are verified on the server when placing the order.
                </p>
              </div>

              {/* Delivery Address */}
              <div>
                <label
                  htmlFor="delivery-address"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800"
                >
                  <Home className="h-4 w-4 text-emerald-600" />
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
                <span className="block text-sm font-semibold text-slate-800">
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
                            ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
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
                            <p className="text-xs text-slate-500">{option.desc}</p>
                          </div>
                        </div>

                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-600 text-white'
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm shadow-emerald-600/25 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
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

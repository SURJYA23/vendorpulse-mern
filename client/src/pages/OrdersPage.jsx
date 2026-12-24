import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  IndianRupee,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  ShoppingBag,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  ORDER_TIMELINE_STEPS,
  getOrderStepIndex,
  isOrderActive,
  isOrderCancellable,
} from '../utils/orderStatus';
import { EmptyState, ErrorBanner, OrderSkeletonList } from '../components/Feedback';
import { OrderStatusBadge, PaymentBadge } from '../components/StatusBadge';
import ProductImage from '../components/ProductImage';

const POLL_INTERVAL_MS = 15000;

function OrderProgressTimeline({ order }) {
  const { status } = order;

  if (status === 'cancelled') {
    return (
      <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs text-rose-800">
        <div className="flex items-center gap-2 font-bold">
          <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
          Order cancelled before dispatch — reserved stock has been restored.
        </div>
        {order.cancellationReason && (
          <p className="mt-1 pl-6 text-[11px] text-rose-700">
            Reason: {order.cancellationReason}
          </p>
        )}
        {order.cancelledAt && (
          <p className="mt-0.5 pl-6 text-[10px] text-rose-600">
            Cancelled at {new Date(order.cancelledAt).toLocaleString()}
          </p>
        )}
      </div>
    );
  }

  const activeIndex = getOrderStepIndex(status);
  const pct = (activeIndex / (ORDER_TIMELINE_STEPS.length - 1)) * 100;

  return (
    <div className="mt-5">
      {/* Desktop horizontal 5-step Blinkit-style timeline */}
      <div className="relative hidden sm:flex sm:items-start sm:justify-between">
        <div className="absolute left-5 right-5 top-4.5 h-1.5 rounded-full bg-slate-200" />
        <div
          className="absolute left-5 top-4.5 h-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-700 ease-out"
          style={{ width: `calc(${pct}% - ${activeIndex === 0 ? 0 : 20}px)` }}
        />

        {ORDER_TIMELINE_STEPS.map((step, idx) => {
          const Icon = step.icon;
          const completed = idx < activeIndex || status === 'delivered';
          const current = idx === activeIndex && status !== 'delivered';
          return (
            <div
              key={step.key}
              className="relative z-10 flex flex-1 flex-col items-center text-center"
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-500 ${
                  completed
                    ? 'border-emerald-500 bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                    : current
                      ? 'border-emerald-500 bg-white text-emerald-700 ring-4 ring-emerald-500/15'
                      : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span
                className={`mt-2 text-[11px] leading-tight transition-colors ${
                  completed || current ? 'font-bold text-slate-900' : 'font-medium text-slate-500'
                }`}
              >
                {step.label}
              </span>
              <span className="mt-0.5 hidden max-w-[110px] text-[10px] leading-tight text-slate-400 md:block">
                {step.description}
              </span>
            </div>
          );
        })}
      </div>

      {/* Mobile vertical 5-step timeline */}
      <div className="relative space-y-3 sm:hidden">
        {ORDER_TIMELINE_STEPS.map((step, idx) => {
          const Icon = step.icon;
          const completed = idx < activeIndex || status === 'delivered';
          const current = idx === activeIndex && status !== 'delivered';
          const isLast = idx === ORDER_TIMELINE_STEPS.length - 1;
          return (
            <div key={step.key} className="relative flex items-start gap-3">
              {!isLast && (
                <span
                  className={`absolute left-4 top-8 h-6 w-0.5 transition-colors duration-500 ${
                    idx < activeIndex
                      ? 'bg-gradient-to-b from-emerald-500 to-teal-400'
                      : 'bg-slate-200'
                  }`}
                />
              )}
              <span
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-500 ${
                  completed
                    ? 'border-emerald-500 bg-gradient-to-r from-emerald-500 to-teal-500 text-white'
                    : current
                      ? 'border-emerald-500 bg-white text-emerald-700 ring-4 ring-emerald-500/15'
                      : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div>
                <p
                  className={`text-xs ${
                    completed || current ? 'font-bold text-slate-900' : 'font-medium text-slate-500'
                  }`}
                >
                  {step.label}
                </p>
                <p className="text-[10px] text-slate-400">{step.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isTabVisible, setIsTabVisible] = useState(() => document.visibilityState === 'visible');

  // Cancel confirmation modal state
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const requestIdRef = useRef(0);

  const fetchOrders = useCallback(async ({ silent = false } = {}) => {
    const reqId = ++requestIdRef.current;
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const { data } = await api.get('/orders/my');
      if (reqId !== requestIdRef.current) return;
      setOrders(data);
      setLastUpdated(new Date());
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      if (!silent) {
        setError(getErrorMessage(err, 'Failed to load your orders.'));
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    const handleVisibility = () => {
      const visible = document.visibilityState === 'visible';
      setIsTabVisible(visible);
      if (visible) {
        fetchOrders({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchOrders]);

  const hasActiveOrders = useMemo(
    () => orders.some((o) => isOrderActive(o.status)),
    [orders]
  );

  useEffect(() => {
    if (!isTabVisible || !hasActiveOrders) return undefined;
    const interval = setInterval(() => {
      fetchOrders({ silent: true });
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isTabVisible, hasActiveOrders, fetchOrders]);

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget || cancelling) return;

    setCancelling(true);
    try {
      const { data } = await api.patch(`/orders/${cancelTarget._id}/cancel`, {
        cancellationReason: cancelReason.trim(),
      });
      setOrders((prev) =>
        prev.map((o) =>
          o._id === cancelTarget._id
            ? {
                ...o,
                status: data.status,
                cancelledAt: data.cancelledAt,
                cancellationReason: data.cancellationReason,
              }
            : o
        )
      );
      toast.success('Order cancelled and stock restored.');
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to cancel order.');
      toast.error(msg);
      setError(msg);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-900">
              <Package className="h-5 w-5" />
            </span>
            My Orders
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Track live delivery progress for your neighborhood orders.</span>
            {hasActiveOrders && isTabVisible && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Live · every 15s
              </span>
            )}
            {lastUpdated && (
              <span className="text-[11px] text-slate-400">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchOrders({ silent: orders.length > 0 })}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading || refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="mt-6">
        <ErrorBanner message={error} onDismiss={() => setError('')} />
      </div>

      {loading ? (
        <OrderSkeletonList count={3} />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders yet"
          description="Explore nearby vendors and get your essentials delivered in minutes."
          action={
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:from-emerald-700 hover:to-teal-700"
            >
              <ShoppingBag className="h-4 w-4" />
              Browse Vendors
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const paymentMethod = order.paymentMethod || 'UPI';
            const canCancel = isOrderCancellable(order.status);

            return (
              <article
                key={order._id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-200 hover:border-slate-300 hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                        <Store className="h-4 w-4" />
                      </span>
                      <h2 className="text-base font-bold text-slate-900">
                        {order.vendorId?.shopName || 'Vendor'}
                      </h2>
                      <PaymentBadge method={paymentMethod} />
                    </div>
                    {order.vendorId?.address && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {order.vendorId.address}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-500">
                      Order #{order._id.slice(-6).toUpperCase()} •{' '}
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <OrderStatusBadge status={order.status} />
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelTarget(order);
                          setCancelReason('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>

                {/* Animated 5-step Blinkit Timeline */}
                <OrderProgressTimeline order={order} />

                {/* Items summary with thumbnails */}
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <ul className="space-y-2.5 text-sm">
                    {order.items.map((item) => {
                      const prodRef =
                        item.productId && typeof item.productId === 'object'
                          ? item.productId
                          : null;
                      const key = prodRef?._id || item.productId || item.name;
                      return (
                        <li
                          key={`${order._id}-${key}`}
                          className="flex items-center justify-between gap-3 text-slate-700"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <ProductImage
                              src={prodRef?.imageUrl || ''}
                              alt={item.name}
                              category={prodRef?.category || order.vendorId?.category || ''}
                              className="h-11 w-11 shrink-0 rounded-lg border border-slate-200"
                              iconClassName="h-5 w-5"
                            />
                            <span className="truncate font-medium text-slate-900">
                              {item.name}{' '}
                              <span className="font-normal text-slate-500">× {item.quantity}</span>
                            </span>
                          </div>
                          <span className="inline-flex shrink-0 items-center font-semibold text-slate-900">
                            <IndianRupee className="h-3.5 w-3.5" />
                            {(item.price * item.quantity).toFixed(2)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Total Amount
                    </span>
                    <span className="inline-flex items-center text-base font-extrabold text-slate-900">
                      <IndianRupee className="h-4 w-4" strokeWidth={2.5} />
                      {Number(order.totalAmount).toFixed(2)}
                    </span>
                  </div>
                </div>

                {order.deliveryAddress && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-600">
                    <MapPin className="h-3.5 w-3.5 text-slate-500" />
                    <span>
                      Deliver to:{' '}
                      <span className="font-semibold text-slate-900">{order.deliveryAddress}</span>
                    </span>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Cancel Order Confirmation Dialog */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="animate-slide-up w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Cancel Order?</h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Order #{cancelTarget._id.slice(-6).toUpperCase()} from{' '}
                    <span className="font-semibold text-slate-900">
                      {cancelTarget.vendorId?.shopName || 'Vendor'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close cancel dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancel} className="mt-5 space-y-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Cancellation is allowed before packing is completed. Items will be automatically
                restored to the store&apos;s inventory.
              </p>

              <div>
                <label
                  htmlFor="cancel-reason"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Reason <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="cancel-reason"
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Changed my mind / ordered by mistake"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setCancelTarget(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {cancelling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

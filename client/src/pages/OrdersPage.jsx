import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike,
  CheckCircle2,
  ClipboardCheck,
  IndianRupee,
  MapPin,
  Package,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Store,
  UserCheck,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { readOrderMetaMap } from '../utils/categoryIcons';
import { EmptyState, ErrorBanner, OrderSkeletonList } from '../components/Feedback';
import { OrderStatusBadge, PaymentBadge } from '../components/StatusBadge';
import ProductImage from '../components/ProductImage';

const TIMELINE_STEPS = [
  { label: 'Order Placed', icon: ClipboardCheck },
  { label: 'Picker Assigned', icon: UserCheck },
  { label: 'Packed', icon: PackageCheck },
  { label: 'Out for Delivery', icon: Bike },
  { label: 'Delivered', icon: CheckCircle2 },
];

// Maps backend status + optional vendor fulfillment sub-step onto the 5-step icon timeline
const getCompletedStepIndex = (status, meta = {}) => {
  if (status === 'completed') return 4;
  if (status === 'accepted') {
    if (typeof meta.fulfillmentStep === 'number' && meta.fulfillmentStep >= 1 && meta.fulfillmentStep <= 3) {
      return meta.fulfillmentStep;
    }
    return 1; // Picker Assigned
  }
  return 0; // Order Placed
};

function OrderProgressTimeline({ status, meta }) {
  if (status === 'cancelled') {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
        <XCircle className="h-4 w-4 shrink-0" />
        This order was cancelled and reserved stock has been restored.
      </div>
    );
  }

  const activeIndex = getCompletedStepIndex(status, meta);
  const pct = (activeIndex / (TIMELINE_STEPS.length - 1)) * 100;

  return (
    <div className="mt-5">
      {/* Desktop horizontal 5-step timeline */}
      <div className="relative hidden sm:flex sm:items-start sm:justify-between">
        {/* Background track */}
        <div className="absolute left-5 right-5 top-4.5 h-1 rounded-full bg-slate-100" />
        {/* Glowing emerald progress track */}
        <div
          className="absolute left-5 top-4.5 h-1 rounded-full bg-emerald-500 shadow-xs shadow-emerald-500/40 transition-all duration-300"
          style={{ width: `calc(${pct}% - ${activeIndex === 0 ? 0 : 20}px)` }}
        />

        {TIMELINE_STEPS.map((step, idx) => {
          const Icon = step.icon;
          const completed = idx < activeIndex || status === 'completed';
          const current = idx === activeIndex && status !== 'completed';
          return (
            <div
              key={step.label}
              className="relative z-10 flex flex-1 flex-col items-center text-center"
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                  completed
                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                    : current
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-600 shadow-sm shadow-emerald-500/20 ring-4 ring-emerald-500/15'
                      : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span
                className={`mt-2 text-[11px] leading-tight ${
                  completed || current ? 'font-bold text-slate-900' : 'font-medium text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Mobile vertical 5-step timeline */}
      <div className="relative space-y-3 sm:hidden">
        {TIMELINE_STEPS.map((step, idx) => {
          const Icon = step.icon;
          const completed = idx < activeIndex || status === 'completed';
          const current = idx === activeIndex && status !== 'completed';
          const isLast = idx === TIMELINE_STEPS.length - 1;
          return (
            <div key={step.label} className="relative flex items-center gap-3">
              {!isLast && (
                <span
                  className={`absolute left-4 top-8 h-5 w-0.5 ${
                    idx < activeIndex ? 'bg-emerald-500' : 'bg-slate-200'
                  }`}
                />
              )}
              <span
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                  completed
                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                    : current
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-600 ring-4 ring-emerald-500/15'
                      : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span
                className={`text-xs ${
                  completed || current ? 'font-bold text-slate-900' : 'font-medium text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [metaMap, setMetaMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/orders/my');
      setOrders(data);
      setMetaMap(readOrderMetaMap());
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load your orders.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Package className="h-5 w-5" />
            </span>
            My Orders
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track live delivery progress for your neighborhood orders.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchOrders}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-emerald-200 hover:bg-emerald-50/50 hover:text-emerald-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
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
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <ShoppingBag className="h-4 w-4" />
              Browse Vendors
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const meta = metaMap[order._id] || {};
            const paymentMethod = meta.paymentMethod || 'UPI';

            return (
              <article
                key={order._id}
                className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs transition hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <Store className="h-4 w-4" />
                      </span>
                      <h2 className="text-base font-bold text-slate-900">
                        {order.vendorId?.shopName || 'Vendor'}
                      </h2>
                      <PaymentBadge method={paymentMethod} />
                    </div>
                    {order.vendorId?.address && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {order.vendorId.address}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-400">
                      Order #{order._id.slice(-6).toUpperCase()} •{' '}
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <OrderStatusBadge status={order.status} />
                </div>

                {/* 5-step Icon Timeline */}
                <OrderProgressTimeline status={order.status} meta={meta} />

                {/* Items summary with thumbnails */}
                <div className="mt-5 rounded-xl bg-slate-50/80 p-4">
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
                              className="h-11 w-11 shrink-0 rounded-lg border border-slate-200/70"
                              iconClassName="h-5 w-5"
                            />
                            <span className="truncate font-medium text-slate-800">
                              {item.name}{' '}
                              <span className="font-normal text-slate-400">× {item.quantity}</span>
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
                  <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Total Amount
                    </span>
                    <span className="inline-flex items-center text-base font-extrabold text-slate-900">
                      <IndianRupee className="h-4 w-4" strokeWidth={2.5} />
                      {Number(order.totalAmount).toFixed(2)}
                    </span>
                  </div>
                </div>

                {meta.deliveryAddress && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    <span>
                      Deliver to:{' '}
                      <span className="font-medium text-slate-700">{meta.deliveryAddress}</span>
                    </span>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

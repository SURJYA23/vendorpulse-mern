import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ORDER_STATUS_CONFIG } from '../utils/orderStatus';

export function OrderStatusBadge({ status }) {
  const cfg = ORDER_STATUS_CONFIG[status] || {
    label: status?.replace(/_/g, ' ') || 'Unknown',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200',
    icon: Clock,
  };
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${cfg.badgeClass}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {cfg.label}
    </span>
  );
}

export function StockBadge({ stock }) {
  if (stock <= 0) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200/80">
        <XCircle className="h-3 w-3" />
        Out of Stock
      </span>
    );
  }

  if (stock <= 5) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200/80">
        <AlertTriangle className="h-3 w-3" />
        Low Stock ({stock})
      </span>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200/80">
      <CheckCircle2 className="h-3 w-3" />
      In Stock ({stock})
    </span>
  );
}

export function PaymentBadge({ method }) {
  const isCod = method === 'COD';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide ring-1 ring-inset ${
        isCod
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200/80'
          : 'bg-indigo-50 text-indigo-700 ring-indigo-200/80'
      }`}
    >
      {isCod ? (
        <>
          <Banknote className="h-3.5 w-3.5" />
          COD
        </>
      ) : (
        <>
          <ShieldCheck className="h-3.5 w-3.5" />
          PAID
        </>
      )}
    </span>
  );
}

import { AlertCircle, Inbox, X } from 'lucide-react';

export function LoadingState({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
      <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-emerald-500" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

export function CardSkeletonGrid({ count = 6, cols = 'sm:grid-cols-2 lg:grid-cols-3' }) {
  return (
    <div className={`grid gap-5 ${cols}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-slate-100 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-20 rounded-full bg-slate-200/80" />
            <div className="h-5 w-16 rounded-full bg-slate-100" />
          </div>
          <div className="mt-4 h-5 w-3/4 rounded-md bg-slate-200/80" />
          <div className="mt-2.5 h-4 w-full rounded-md bg-slate-100" />
          <div className="mt-6 h-10 w-full rounded-xl bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function OrderSkeletonList({ count = 3 }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-slate-100 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="space-y-2">
              <div className="h-5 w-44 rounded bg-slate-200/80" />
              <div className="h-3.5 w-64 rounded bg-slate-100" />
            </div>
            <div className="h-6 w-20 rounded-full bg-slate-100" />
          </div>
          <div className="mt-4 h-12 w-full rounded-xl bg-slate-50" />
          <div className="mt-4 flex justify-between">
            <div className="h-4 w-28 rounded bg-slate-100" />
            <div className="h-5 w-20 rounded bg-slate-200/80" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-800"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <span className="font-medium">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md p-0.5 text-rose-600 transition hover:bg-rose-100 hover:text-rose-900"
          aria-label="Dismiss error"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

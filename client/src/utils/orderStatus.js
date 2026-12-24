import {
  Bike,
  Box,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  XCircle,
} from 'lucide-react';

export const ORDER_TIMELINE_STEPS = [
  {
    key: 'order_received',
    label: 'Order Received',
    description: 'Order sent to the shop',
    icon: ClipboardCheck,
  },
  {
    key: 'packing',
    label: 'Packing Your Order',
    description: 'Vendor is gathering & packing items',
    icon: Box,
  },
  {
    key: 'ready_for_pickup',
    label: 'Packed & Ready',
    description: 'Waiting for delivery partner',
    icon: PackageCheck,
  },
  {
    key: 'out_for_delivery',
    label: 'Out for Delivery',
    description: 'On the way to your doorstep',
    icon: Bike,
  },
  {
    key: 'delivered',
    label: 'Delivered',
    description: 'Handed over safely',
    icon: CheckCircle2,
  },
];

export const CANCELLABLE_STATUSES = ['order_received', 'packing'];
export const TERMINAL_STATUSES = ['delivered', 'cancelled'];

export const ORDER_STATUS_INDEX = {
  order_received: 0,
  packing: 1,
  ready_for_pickup: 2,
  out_for_delivery: 3,
  delivered: 4,
};

export const ORDER_STATUS_CONFIG = {
  order_received: {
    label: 'Order Received',
    description: 'Order sent to the shop',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200',
    icon: ClipboardCheck,
  },
  packing: {
    label: 'Packing Your Order',
    description: 'Vendor is gathering & packing items',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    icon: Box,
  },
  ready_for_pickup: {
    label: 'Packed & Ready',
    description: 'Waiting for delivery partner',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-200',
    icon: PackageCheck,
  },
  out_for_delivery: {
    label: 'Out for Delivery',
    description: 'On the way to your doorstep',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    icon: Bike,
  },
  delivered: {
    label: 'Delivered',
    description: 'Handed over safely',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelled',
    description: 'Order cancelled before dispatch; stock restored',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
    icon: XCircle,
  },
};

export const isOrderCancellable = (status) => CANCELLABLE_STATUSES.includes(status);
export const isOrderActive = (status) => !TERMINAL_STATUSES.includes(status);

export const getOrderStepIndex = (status) => {
  if (status in ORDER_STATUS_INDEX) return ORDER_STATUS_INDEX[status];
  return 0;
};

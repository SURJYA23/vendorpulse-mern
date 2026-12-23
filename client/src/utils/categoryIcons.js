import {
  Apple,
  Carrot,
  Coffee,
  Cookie,
  Croissant,
  LayoutGrid,
  Milk,
  Package,
  Pill,
  ShoppingBasket,
  Smartphone,
  Store,
} from 'lucide-react';

/**
 * Returns a consistent Lucide icon + soft tinted color classes
 * for any store or product category (Flipkart / Blinkit style).
 */
export const getCategoryMeta = (category = '') => {
  const key = category.toLowerCase().trim();

  if (key === 'all') {
    return {
      icon: LayoutGrid,
      boxClass: 'bg-slate-100 text-slate-700',
      badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200/80',
    };
  }
  if (key.includes('grocer') || key.includes('kirana')) {
    return {
      icon: ShoppingBasket,
      boxClass: 'bg-emerald-50 text-emerald-600',
      badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
    };
  }
  if (key.includes('dairy') || key.includes('milk') || key.includes('egg')) {
    return {
      icon: Milk,
      boxClass: 'bg-sky-50 text-sky-600',
      badgeClass: 'bg-sky-50 text-sky-700 ring-sky-200/80',
    };
  }
  if (key.includes('veg')) {
    return {
      icon: Carrot,
      boxClass: 'bg-orange-50 text-orange-600',
      badgeClass: 'bg-orange-50 text-orange-700 ring-orange-200/80',
    };
  }
  if (key.includes('fruit')) {
    return {
      icon: Apple,
      boxClass: 'bg-rose-50 text-rose-600',
      badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200/80',
    };
  }
  if (key.includes('snack') || key.includes('chip')) {
    return {
      icon: Cookie,
      boxClass: 'bg-amber-50 text-amber-600',
      badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200/80',
    };
  }
  if (key.includes('bev') || key.includes('coffee') || key.includes('cafe') || key.includes('tea')) {
    return {
      icon: Coffee,
      boxClass: 'bg-yellow-50 text-yellow-700',
      badgeClass: 'bg-yellow-50 text-yellow-800 ring-yellow-200/80',
    };
  }
  if (key.includes('baker') || key.includes('bread') || key.includes('pastry')) {
    return {
      icon: Croissant,
      boxClass: 'bg-amber-50 text-amber-700',
      badgeClass: 'bg-amber-50 text-amber-800 ring-amber-200/80',
    };
  }
  if (key.includes('pharm') || key.includes('health') || key.includes('med') || key.includes('well')) {
    return {
      icon: Pill,
      boxClass: 'bg-teal-50 text-teal-600',
      badgeClass: 'bg-teal-50 text-teal-700 ring-teal-200/80',
    };
  }
  if (key.includes('electr') || key.includes('tech') || key.includes('mobile')) {
    return {
      icon: Smartphone,
      boxClass: 'bg-indigo-50 text-indigo-600',
      badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
    };
  }

  return {
    icon: Store,
    boxClass: 'bg-emerald-50 text-emerald-600',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200/80',
  };
};

export const getProductIconMeta = (category = '') => {
  const key = category.toLowerCase().trim();
  if (!key) {
    return {
      icon: Package,
      boxClass: 'bg-slate-100 text-slate-500',
    };
  }
  return getCategoryMeta(category);
};

export const ORDER_META_KEY = 'vp_order_meta';

export const readOrderMetaMap = () => {
  try {
    return JSON.parse(localStorage.getItem(ORDER_META_KEY) || '{}');
  } catch {
    return {};
  }
};

export const saveOrderMeta = (orderId, partialMeta) => {
  try {
    const existing = readOrderMetaMap();
    existing[orderId] = { ...(existing[orderId] || {}), ...partialMeta };
    localStorage.setItem(ORDER_META_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage errors so checkout & fulfillment always succeed
  }
};

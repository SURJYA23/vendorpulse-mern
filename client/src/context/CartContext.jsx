import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  // Store cart items per vendor: { [vendorId]: { [productId]: quantity } }
  const [cartsByVendor, setCartsByVendor] = useState({});
  const [activeVendorId, setActiveVendorId] = useState(null);

  const getVendorCart = useCallback(
    (vendorId) => cartsByVendor[vendorId] || {},
    [cartsByVendor]
  );

  const setItemQuantity = useCallback((vendorId, productId, quantity, maxStock) => {
    const clamped = Math.max(0, Math.min(quantity, maxStock));
    setActiveVendorId(vendorId);
    setCartsByVendor((prev) => {
      const currentVendorCart = { ...(prev[vendorId] || {}) };
      if (clamped === 0) {
        delete currentVendorCart[productId];
      } else {
        currentVendorCart[productId] = clamped;
      }
      return {
        ...prev,
        [vendorId]: currentVendorCart,
      };
    });
    return clamped;
  }, []);

  const clearVendorCart = useCallback((vendorId) => {
    setCartsByVendor((prev) => {
      const copy = { ...prev };
      delete copy[vendorId];
      return copy;
    });
  }, []);

  const cartCount = useMemo(() => {
    if (activeVendorId && cartsByVendor[activeVendorId]) {
      return Object.values(cartsByVendor[activeVendorId]).reduce((sum, qty) => sum + qty, 0);
    }
    return Object.values(cartsByVendor).reduce(
      (total, vendorCart) => total + Object.values(vendorCart).reduce((s, q) => s + q, 0),
      0
    );
  }, [activeVendorId, cartsByVendor]);

  // Keep backwards compatibility with syncCartBadge if any component calls it
  const syncCartBadge = useCallback((_count, vendorId = null) => {
    if (vendorId) setActiveVendorId(vendorId);
  }, []);

  return (
    <CartContext.Provider
      value={{
        cartsByVendor,
        cartCount,
        activeVendorId,
        setActiveVendorId,
        getVendorCart,
        setItemQuantity,
        clearVendorCart,
        syncCartBadge,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside a CartProvider');
  }
  return ctx;
}

export const useCartBadge = useCart;

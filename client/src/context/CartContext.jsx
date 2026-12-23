import { createContext, useContext, useState } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cartCount, setCartCount] = useState(0);
  const [activeVendorId, setActiveVendorId] = useState(null);

  const syncCartBadge = (count, vendorId = null) => {
    setCartCount(count);
    setActiveVendorId(vendorId);
  };

  return (
    <CartContext.Provider value={{ cartCount, activeVendorId, syncCartBadge }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCartBadge() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCartBadge must be used inside a CartProvider');
  }
  return ctx;
}

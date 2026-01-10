import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { Product, CartItem } from '@/types/product';

const CART_STORAGE_KEY = 'tokenpro_cart';

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

// Helper to load cart from localStorage
const loadCartFromStorage = (): CartItem[] => {
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Error loading cart from storage:', e);
  }
  return [];
};

// Helper to save cart to localStorage
const saveCartToStorage = (items: CartItem[]) => {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    console.error('Error saving cart to storage:', e);
  }
};

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => loadCartFromStorage());

  // Persist cart whenever it changes
  useEffect(() => {
    saveCartToStorage(items);
  }, [items]);

  const addToCart = useCallback((product: Product, quantity = 1) => {
    setItems(prev => {
      // Use a unique key that includes the product id and name to differentiate offers
      const itemKey = `${product.id}-${product.name}`;
      const existing = prev.find(item => `${item.product.id}-${item.product.name}` === itemKey);
      if (existing) {
        return prev.map(item =>
          `${item.product.id}-${item.product.name}` === itemKey
            ? { ...item, quantity: Math.min(item.quantity + quantity, product.stock) }
            : item
        );
      }
      return [...prev, { product, quantity }];
    });
  }, []);

  const removeFromCart = useCallback((productKey: string) => {
    // productKey can be either just the id (legacy) or id-name (for offers)
    setItems(prev => prev.filter(item => {
      const itemKey = `${item.product.id}-${item.product.name}`;
      return item.product.id !== productKey && itemKey !== productKey;
    }));
  }, []);

  const updateQuantity = useCallback((productKey: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productKey);
      return;
    }
    setItems(prev =>
      prev.map(item => {
        const itemKey = `${item.product.id}-${item.product.name}`;
        if (item.product.id === productKey || itemKey === productKey) {
          return { ...item, quantity: Math.min(quantity, item.product.stock) };
        }
        return item;
      })
    );
  }, [removeFromCart]);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const totalPrice = items.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  return (
    <CartContext.Provider value={{
      items,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      totalItems,
      totalPrice
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

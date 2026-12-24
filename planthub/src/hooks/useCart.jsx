// PlantHub — Cart Hook (shared state via context)

import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { trackAddToCart, trackRemoveFromCart } from '../services/analytics';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [isGift, setIsGift] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');

  useEffect(() => {
    const fetchOrders = async () => {
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*, items:order_items(*)');

        if (!error && data) {
          const mappedOrders = data.map((order) => ({
            ...order,
            items: order.items || [],
          }));
          setOrders(mappedOrders);
        }
      } catch (err) {
        console.error('Error fetching orders:', err);
      }
    };
    fetchOrders();
  }, []);

  const addToCart = (product, customQty) => {
    const qtyToAdd = customQty || product.qty || 1;
    const size = product.selectedSize || 'Medium';
    const itemKey = `${product.id}-${size}`;

    setCart((prev) => {
      const existing = prev.find(
        (item) =>
          (item.cartKey || `${item.id}-${item.selectedSize || 'Medium'}`) === itemKey
      );
      if (existing) {
        return prev.map((item) =>
          (item.cartKey || `${item.id}-${item.selectedSize || 'Medium'}`) === itemKey
            ? { ...item, qty: item.qty + qtyToAdd }
            : item
        );
      }
      return [
        ...prev,
        {
          ...product,
          selectedSize: size,
          qty: qtyToAdd,
          cartKey: itemKey,
          cartId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        },
      ];
    });

    trackAddToCart(product, qtyToAdd, size);
  };

  const removeFromCart = (itemKeyOrId) => {
    setCart((prev) => {
      const itemToRemove = prev.find(
        (item) => item.cartKey === itemKeyOrId || item.id === itemKeyOrId
      );
      if (itemToRemove) {
        trackRemoveFromCart(itemToRemove);
      }
      return prev.filter(
        (item) => item.cartKey !== itemKeyOrId && item.id !== itemKeyOrId
      );
    });
  };

  const updateQuantity = (itemKeyOrId, qty) => {
    if (qty <= 0) {
      removeFromCart(itemKeyOrId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.cartKey === itemKeyOrId || item.id === itemKeyOrId
          ? { ...item, qty }
          : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
    setIsGift(false);
    setGiftMessage('');
  };

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  }, [cart]);

  const cartCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.qty, 0);
  }, [cart]);

  const addOrder = (order) => {
    setOrders((prev) => [order, ...prev]);
  };

  const updateOrderStatus = (orderId, newStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
  };

  const value = {
    cart,
    orders,
    cartTotal,
    cartCount,
    isGift,
    setIsGift,
    giftMessage,
    setGiftMessage,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    addOrder,
    updateOrderStatus,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export default CartContext;

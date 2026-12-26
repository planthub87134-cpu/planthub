// PlantHub — Cart Hook (Persistent cart + Coupons + Gift Wrap)

import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { trackAddToCart, trackRemoveFromCart } from '../services/analytics';

const CartContext = createContext(null);

const CART_STORAGE_KEY = 'planthub_cart_state';

export const AVAILABLE_COUPONS = {
  WINTER30: {
    code: 'WINTER30',
    percent: 30,
    minOrder: 499,
    maxDiscount: 1000,
    label: '30% off (min ₹499, up to ₹1,000)',
  },
  WELCOME15: {
    code: 'WELCOME15',
    percent: 15,
    minOrder: 0,
    maxDiscount: 500,
    label: '15% off welcome discount',
  },
  GREEN10: {
    code: 'GREEN10',
    percent: 10,
    minOrder: 0,
    maxDiscount: 300,
    label: '10% off on all plants',
  },
};

function readPersistedCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    try { localStorage.removeItem(CART_STORAGE_KEY); } catch {}
  }
  return null;
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const initialState = useMemo(() => readPersistedCart(), []);
  const [cart, setCart] = useState(() => (Array.isArray(initialState?.cart) ? initialState.cart : []));
  const [orders, setOrders] = useState([]);
  const [isGift, setIsGift] = useState(() => Boolean(initialState?.isGift));
  const [giftMessage, setGiftMessage] = useState(() => String(initialState?.giftMessage || ''));
  const [appliedCoupon, setAppliedCoupon] = useState(() => initialState?.appliedCoupon || null);

  useEffect(() => {
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ cart, isGift, giftMessage, appliedCoupon })
      );
    } catch {}
  }, [cart, isGift, giftMessage, appliedCoupon]);

  useEffect(() => {
    const fetchOrders = async () => {
      if (!supabase) return;
      try {
        let query = supabase
          .from('orders')
          .select('*, items:order_items(*)');

        // Under RLS, Supabase enforces row access server-side; also scope client query for customers
        if (user && !user.isAdmin) {
          query = query.eq('user_id', user.id);
        }

        const { data, error } = await query;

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
  }, [user?.id, user?.isAdmin]);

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
    setAppliedCoupon(null);
  };

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  }, [cart]);

  const cartCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.qty, 0);
  }, [cart]);

  const discountAmount = useMemo(() => {
    if (!appliedCoupon || cartTotal <= 0) return 0;
    const rule = AVAILABLE_COUPONS[appliedCoupon.code];
    if (!rule || cartTotal < rule.minOrder) return 0;
    const raw = Math.round((cartTotal * rule.percent) / 100);
    return Math.min(raw, rule.maxDiscount, cartTotal);
  }, [appliedCoupon, cartTotal]);

  const applyCoupon = (rawCode) => {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      return { ok: false, message: 'Please enter a coupon code.' };
    }
    const rule = AVAILABLE_COUPONS[code];
    if (!rule) {
      return { ok: false, message: 'Invalid coupon code. Try WINTER30, WELCOME15, or GREEN10.' };
    }
    if (cartTotal < rule.minOrder) {
      return {
        ok: false,
        message: `${code} requires a minimum cart value of ₹${rule.minOrder}.`,
      };
    }
    setAppliedCoupon(rule);
    return { ok: true, message: `${code} applied! ${rule.label}` };
  };

  const removeCoupon = () => setAppliedCoupon(null);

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
    appliedCoupon,
    discountAmount,
    applyCoupon,
    removeCoupon,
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

import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext();

const SUPABASE_URL = "https://zjwvqwjcmskbavphmvqh.supabase.co/rest/v1";
const SUPABASE_KEY = "sb_publishable_jJiN-s_KiE4k-AdHO03ZAw_smfxh7p1";
const CART_SESSION_KEY = "luna_viva_cart_session_v1";
const CART_SYNCED_KEY = "luna_viva_cart_synced_v1";

function getOrCreateCartSessionId() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      let existing = localStorage.getItem(CART_SESSION_KEY);
      if (!existing) {
        existing = `webcart_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
        localStorage.setItem(CART_SESSION_KEY, existing);
      }
      return existing;
    }
  } catch (e) {}
  return `webcart_${Date.now()}`;
}

export function CartProvider({ children }) {
  const { currentUser } = useAuth();
  const [cartItems, setCartItems] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [hasLoadedCart, setHasLoadedCart] = useState(false);

  const hasMutatedRef = useRef(false);
  const lastCustomerIdRef = useRef(null);
  const syncTimerRef = useRef(null);

  // Cargar carrito desde localStorage
  useEffect(() => {
    const savedCart = localStorage.getItem('luna_viva_cart');
    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) {
          setCartItems(parsed);
        }
      } catch (e) {
        console.error("Error al cargar el carrito", e);
      }
    }
    setHasLoadedCart(true);
  }, []);

  // Guardar carrito en localStorage
  useEffect(() => {
    if (!hasLoadedCart) return;
    try {
      localStorage.setItem('luna_viva_cart', JSON.stringify(cartItems));
    } catch (e) {}
  }, [cartItems, hasLoadedCart]);

  // Sincronización liviana y con debounce hacia Supabase (solo cuando cambia el carrito)
  useEffect(() => {
    if (!hasLoadedCart) return;
    if (currentUser?.role === 'admin') return;

    const currentCustomerId = currentUser?.role === 'customer' ? currentUser.id : null;
    const customerJustLoggedInWithItems = Boolean(
      currentCustomerId &&
      currentCustomerId !== lastCustomerIdRef.current &&
      cartItems.length > 0
    );
    lastCustomerIdRef.current = currentCustomerId;

    if (!hasMutatedRef.current && !customerJustLoggedInWithItems) return;

    try {
      if (localStorage.getItem('luna_viva_supabase_blocked_v2') === 'true') return;
    } catch (e) {}

    const cartId = getOrCreateCartSessionId();
    const wasSyncedBefore = (() => {
      try { return localStorage.getItem(CART_SYNCED_KEY) === 'true'; } catch (e) { return false; }
    })();

    if (cartItems.length === 0 && !wasSyncedBefore) return;

    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);

    syncTimerRef.current = setTimeout(async () => {
      try {
        if (cartItems.length === 0) {
          const delRes = await fetch(`${SUPABASE_URL}/accounts?id=eq.${encodeURIComponent(cartId)}`, {
            method: 'DELETE',
            keepalive: true,
            headers: {
              apikey: SUPABASE_KEY,
              Authorization: `Bearer ${SUPABASE_KEY}`
            }
          });
          if (delRes.status === 402) {
            try { localStorage.setItem('luna_viva_supabase_blocked_v2', 'true'); } catch (e) {}
            return;
          }
          if (delRes.ok) {
            try { localStorage.removeItem(CART_SYNCED_KEY); } catch (e) {}
          }
          return;
        }

        const compactItems = cartItems.map(item => ({
          id: item.id,
          name: item.name,
          qty: Number(item.quantity) || 1,
          price: Number(item.price) || 0,
          tone: item.tone || ''
        }));
        const total = compactItems.reduce((sum, i) => sum + (i.price * i.qty), 0);
        const totalUnits = compactItems.reduce((sum, i) => sum + i.qty, 0);

        const payload = {
          id: cartId,
          customerName: currentUser?.role === 'customer' ? (currentUser.name || 'Clienta Registrada') : 'Visitante Web',
          phone: currentUser?.role === 'customer' ? (currentUser.phone || '') : '',
          channel: 'web_cart',
          items: compactItems,
          notes: JSON.stringify({
            customerId: currentUser?.role === 'customer' ? currentUser.id : null,
            email: currentUser?.role === 'customer' ? (currentUser.email || '') : '',
            city: currentUser?.role === 'customer' ? (currentUser.city || '') : '',
            total,
            totalUnits
          }),
          updated_at: new Date().toISOString()
        };

        const upRes = await fetch(`${SUPABASE_URL}/accounts?on_conflict=id`, {
          method: 'POST',
          keepalive: true,
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates,return=minimal'
          },
          body: JSON.stringify(payload)
        });
        if (upRes.status === 402) {
          try { localStorage.setItem('luna_viva_supabase_blocked_v2', 'true'); } catch (e) {}
          return;
        }
        if (upRes.ok) {
          try { localStorage.setItem(CART_SYNCED_KEY, 'true'); } catch (e) {}
        }
      } catch (e) {
        // Silencioso para no afectar la experiencia de compra
      }
    }, 1800);

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [cartItems, hasLoadedCart, currentUser]);

  const addToCart = (product, quantity = 1) => {
    hasMutatedRef.current = true;
    setCartItems(prevItems => {
      const existingItem = prevItems.find(item => item.id === product.id);
      if (existingItem) {
        return prevItems.map(item =>
          item.id === product.id ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [...prevItems, { ...product, quantity }];
    });
    setIsCartOpen(true); // Abrir el carrito automáticamente al añadir
  };

  const removeFromCart = (productId) => {
    hasMutatedRef.current = true;
    setCartItems(prevItems => prevItems.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId, quantity) => {
    hasMutatedRef.current = true;
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCartItems(prevItems =>
      prevItems.map(item =>
        item.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const clearCart = () => {
    hasMutatedRef.current = true;
    setCartItems([]);
  };

  // Calcular totales (si hay precios numéricos)
  const cartTotal = cartItems.reduce((total, item) => {
    const price = item.price || 0;
    return total + (price * item.quantity);
  }, 0);

  const totalItems = cartItems.reduce((total, item) => total + item.quantity, 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      isCartOpen,
      setIsCartOpen,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      cartTotal,
      totalItems
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart debe ser usado dentro de un CartProvider');
  }
  return context;
}

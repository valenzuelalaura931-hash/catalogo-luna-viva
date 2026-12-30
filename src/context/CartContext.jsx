import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useProducts } from './ProductsContext';

const CartContext = createContext();

const SUPABASE_URL = "https://pflxpwdpbrkzffmzjvxu.supabase.co/rest/v1";
const SUPABASE_KEY = "sb_publishable_Lywvh935jLFkXbx1QGNSUw_du5ewL5k";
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
  const { products } = useProducts();
  const [cartItems, setCartItems] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [hasLoadedCart, setHasLoadedCart] = useState(false);
  const [cartStockNotice, setCartStockNotice] = useState('');

  const getLiveStock = (productOrId, fallbackStock = 0) => {
    const id = typeof productOrId === 'object' ? productOrId?.id : productOrId;
    const live = products?.find(p => p.id === id);
    if (live && live.stock !== undefined && live.stock !== null) {
      return Math.max(0, Number(live.stock) || 0);
    }
    return Math.max(0, Number(fallbackStock) || 0);
  };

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

  // Reconciliar carrito contra stock en vivo de Supabase (evita compras por encima del stock actual)
  useEffect(() => {
    if (!hasLoadedCart || !Array.isArray(products) || products.length === 0) return;
    setCartItems(prevItems => {
      let changed = false;
      let noticeMsg = '';
      const next = prevItems.map(item => {
        const live = products.find(p => p.id === item.id);
        if (!live) return item;
        const maxStock = Math.max(0, Number(live.stock) || 0);
        const qty = Number(item.quantity) || 1;
        if (maxStock > 0 && qty > maxStock) {
          changed = true;
          noticeMsg = maxStock === 1
            ? `Debido a la disponibilidad, ${item.name} se ajustó a 1 artículo en tu carrito.`
            : `Debido a la disponibilidad, ${item.name} se ajustó a ${maxStock} artículos en tu carrito.`;
          return { ...item, quantity: maxStock, stock: maxStock };
        }
        if (Number(item.stock) !== maxStock) {
          changed = true;
          return { ...item, stock: maxStock };
        }
        return item;
      });
      if (noticeMsg) setCartStockNotice(noticeMsg);
      return changed ? next : prevItems;
    });
  }, [products, hasLoadedCart]);

  const addToCart = (product, quantity = 1) => {
    const reqQty = Math.max(1, Number(quantity) || 1);
    const maxStock = getLiveStock(product, product?.stock);

    if (maxStock <= 0) {
      const msg = 'Este producto se encuentra agotado en este momento.';
      setCartStockNotice(msg);
      return { ok: false, added: 0, maxStock: 0, limited: true, message: msg };
    }

    const existingItem = cartItems.find(item => item.id === product.id);
    const currentQty = existingItem ? (Number(existingItem.quantity) || 0) : 0;
    const remaining = Math.max(0, maxStock - currentQty);

    if (remaining <= 0) {
      const msg = maxStock === 1
        ? 'Debido a la disponibilidad, solo hay 1 unidad disponible y ya la tienes en tu carrito.'
        : `Debido a la disponibilidad, solo hay ${maxStock} unidades disponibles y ya las tienes en tu carrito.`;
      setCartStockNotice(msg);
      return { ok: false, added: 0, maxStock, limited: true, message: msg };
    }

    const actualAdd = Math.min(reqQty, remaining);
    const limited = actualAdd < reqQty;
    const noticeMsg = limited
      ? (currentQty > 0
          ? (actualAdd === 1
              ? `Debido a la disponibilidad, se agregó 1 unidad más a tu carrito (máximo ${maxStock} disponibles).`
              : `Debido a la disponibilidad, se agregaron ${actualAdd} unidades más a tu carrito (máximo ${maxStock} disponibles).`)
          : (actualAdd === 1
              ? 'Debido a la disponibilidad, se agregó 1 unidad a tu carrito.'
              : `Debido a la disponibilidad, se agregaron ${actualAdd} unidades a tu carrito.`))
      : '';

    hasMutatedRef.current = true;
    setCartStockNotice(noticeMsg);
    setCartItems(prevItems => {
      const existing = prevItems.find(item => item.id === product.id);
      if (existing) {
        const cur = Number(existing.quantity) || 0;
        const nextQty = Math.min(maxStock, cur + actualAdd);
        return prevItems.map(item =>
          item.id === product.id ? { ...item, quantity: nextQty, stock: maxStock } : item
        );
      }
      return [...prevItems, { ...product, quantity: actualAdd, stock: maxStock }];
    });
    setIsCartOpen(true); // Abrir el carrito automáticamente al añadir

    return { ok: true, added: actualAdd, maxStock, limited, message: noticeMsg };
  };

  const removeFromCart = (productId) => {
    hasMutatedRef.current = true;
    setCartStockNotice('');
    setCartItems(prevItems => prevItems.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return { ok: true, quantity: 0, limited: false, message: '' };
    }

    const currentItem = cartItems.find(item => item.id === productId);
    const maxStock = getLiveStock(productId, currentItem?.stock);

    if (maxStock <= 0) {
      const msg = 'Este producto se encuentra agotado en este momento.';
      setCartStockNotice(msg);
      return { ok: false, quantity: currentItem?.quantity || 0, maxStock: 0, limited: true, message: msg };
    }

    if (quantity > maxStock) {
      const msg = maxStock === 1
        ? 'Debido a la disponibilidad, solo hay 1 artículo disponible.'
        : `Debido a la disponibilidad, solo hay ${maxStock} artículos disponibles.`;
      setCartStockNotice(msg);
      hasMutatedRef.current = true;
      setCartItems(prevItems =>
        prevItems.map(item =>
          item.id === productId ? { ...item, quantity: maxStock, stock: maxStock } : item
        )
      );
      return { ok: false, quantity: maxStock, maxStock, limited: true, message: msg };
    }

    hasMutatedRef.current = true;
    setCartStockNotice('');
    setCartItems(prevItems =>
      prevItems.map(item =>
        item.id === productId ? { ...item, quantity, stock: maxStock } : item
      )
    );
    return { ok: true, quantity, maxStock, limited: false, message: '' };
  };

  const clearCart = () => {
    hasMutatedRef.current = true;
    setCartStockNotice('');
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
      cartStockNotice,
      setCartStockNotice,
      getLiveStock,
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

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuthContext = createContext();

const SUPABASE_URL = "https://zjwvqwjcmskbavphmvqh.supabase.co/rest/v1";
const SUPABASE_KEY = "sb_publishable_jJiN-s_KiE4k-AdHO03ZAw_smfxh7p1";

const ADMIN_PIN = "5924";
const ADMIN_EMAIL = "lunaviva423@gmail.com";
const ADMIN_PASSWORD = "lqur@123";
const STORAGE_KEY_CUSTOMER = "luna_viva_customer_session_v1";
const STORAGE_KEY_ADMIN = "luna_viva_admin_session_v1";

function normalizePhoneDigits(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('57')) return digits.slice(2);
  return digits;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const adminSession = localStorage.getItem(STORAGE_KEY_ADMIN);
        if (adminSession) {
          const parsed = JSON.parse(adminSession);
          if (parsed && parsed.role === 'admin') return parsed;
        }
        const custSession = localStorage.getItem(STORAGE_KEY_CUSTOMER);
        if (custSession) {
          const parsed = JSON.parse(custSession);
          if (parsed && parsed.role === 'customer') return parsed;
        }
      }
    } catch (e) {}
    return null;
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('login'); // 'login' | 'register' | 'admin'
  const [loading, setLoading] = useState(false);

  const isAdmin = currentUser?.role === 'admin';

  // Abrir / Cerrar modal
  const openAuthModal = useCallback((tab = 'login') => {
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  // Registrar nuevo cliente en Supabase
  const registerCustomer = async ({ name, email, password, phone, address, city }) => {
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      
      if (cleanEmail === ADMIN_EMAIL) {
        throw new Error('Este correo corresponde a la cuenta de Administradora. Inicia sesión en la pestaña "Iniciar Sesión".');
      }
      
      // 1. Verificar si ya existe una cuenta o registro previo
      const cleanPhone = normalizePhoneDigits(phone);
      let existingAccounts = [];
      const checkRes = await fetch(`${SUPABASE_URL}/accounts?channel=eq.web_customer&select=id,phone,notes`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      });

      if (checkRes.ok) {
        existingAccounts = await checkRes.json();
        const emailExists = existingAccounts.some(acc => {
          try {
            const meta = JSON.parse(acc.notes || '{}');
            return (meta.email || '').toLowerCase() === cleanEmail && Boolean(meta.password);
          } catch (e) {
            return false;
          }
        });

        if (emailExists) {
          throw new Error('Ya existe una cuenta registrada con este correo electrónico.');
        }
      }

      // Si ya existía un registro automático desde checkout sin contraseña con ese celular o correo, actualizarlo en vez de duplicar
      const guestMatch = existingAccounts.find(acc => {
        try {
          const meta = JSON.parse(acc.notes || '{}');
          if (meta.password) return false;
          const accPhone = normalizePhoneDigits(acc.phone);
          const accEmail = (meta.email || '').toLowerCase();
          return (cleanPhone && accPhone === cleanPhone) || (accEmail && accEmail === cleanEmail);
        } catch (e) {
          return false;
        }
      });

      const guestMeta = guestMatch ? (() => {
        try { return JSON.parse(guestMatch.notes || '{}'); } catch (e) { return {}; }
      })() : {};

      // 2. Crear o actualizar registro de cliente en Supabase accounts
      const newAccountId = guestMatch?.id || `cust_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const accountPayload = {
        id: newAccountId,
        customerName: name.trim(),
        phone: (phone || '').trim(),
        channel: 'web_customer',
        notes: JSON.stringify({
          ...guestMeta,
          email: cleanEmail,
          password: password, // Almacenado para verificación de sesión
          address: (address || '').trim(),
          city: (city || 'Calarcá').trim(),
          source: 'web',
          createdAt: guestMeta.createdAt || new Date().toISOString()
        }),
        updated_at: new Date().toISOString()
      };

      const insertRes = await fetch(`${SUPABASE_URL}/accounts?on_conflict=id`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify(accountPayload)
      });

      if (!insertRes.ok) {
        throw new Error('No se pudo registrar la cuenta. Por favor intenta nuevamente.');
      }

      const userObj = {
        id: newAccountId,
        name: name.trim(),
        email: cleanEmail,
        phone: (phone || '').trim(),
        address: (address || '').trim(),
        city: (city || 'Calarcá').trim(),
        role: 'customer'
      };

      localStorage.setItem(STORAGE_KEY_CUSTOMER, JSON.stringify(userObj));
      localStorage.removeItem(STORAGE_KEY_ADMIN);
      setCurrentUser(userObj);
      closeAuthModal();
      return { success: true, user: userObj };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  };

  // Iniciar sesión cliente o Administradora
  const loginCustomer = async (email, password) => {
    setLoading(true);
    try {
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanPassword = (password || '').trim();

      // 1. Verificación directa de cuenta Administradora (Laura)
      if (cleanEmail === ADMIN_EMAIL) {
        if (cleanPassword === ADMIN_PASSWORD || cleanPassword === ADMIN_PIN) {
          const adminUser = {
            id: 'admin_laura',
            name: 'Laura Rosero',
            email: ADMIN_EMAIL,
            role: 'admin'
          };

          localStorage.setItem(STORAGE_KEY_ADMIN, JSON.stringify(adminUser));
          localStorage.removeItem(STORAGE_KEY_CUSTOMER);
          setCurrentUser(adminUser);
          closeAuthModal();
          return { success: true, user: adminUser };
        } else {
          throw new Error('Contraseña de Administradora incorrecta.');
        }
      }
      
      const res = await fetch(`${SUPABASE_URL}/accounts?channel=eq.web_customer&select=*`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      });

      if (!res.ok) {
        throw new Error('Error al conectar con el servidor.');
      }

      const accounts = await res.json();
      let matched = null;

      for (const acc of accounts) {
        try {
          const meta = JSON.parse(acc.notes || '{}');
          if ((meta.email || '').toLowerCase() === cleanEmail) {
            if (meta.password === cleanPassword) {
              matched = {
                id: acc.id,
                name: acc.customerName,
                email: meta.email,
                phone: acc.phone || '',
                address: meta.address || '',
                city: meta.city || 'Calarcá',
                role: 'customer'
              };
              break;
            } else {
              throw new Error('Contraseña incorrecta. Por favor verifica tus datos.');
            }
          }
        } catch (e) {
          if (e.message.includes('Contraseña incorrecta')) throw e;
        }
      }

      if (!matched) {
        throw new Error('No encontramos ninguna cuenta con este correo.');
      }

      localStorage.setItem(STORAGE_KEY_CUSTOMER, JSON.stringify(matched));
      localStorage.removeItem(STORAGE_KEY_ADMIN);
      setCurrentUser(matched);
      closeAuthModal();
      return { success: true, user: matched };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  };

  // Iniciar sesión Administradora (Laura)
  const loginAdmin = async (pinOrPassword) => {
    setLoading(true);
    try {
      const cleanPin = (pinOrPassword || '').trim();
      if (cleanPin === ADMIN_PIN || cleanPin === ADMIN_PASSWORD || cleanPin.toLowerCase() === 'admin5924' || cleanPin.toLowerCase() === 'laura5924') {
        const adminUser = {
          id: 'admin_laura',
          name: 'Laura Rosero',
          email: ADMIN_EMAIL,
          role: 'admin'
        };

        localStorage.setItem(STORAGE_KEY_ADMIN, JSON.stringify(adminUser));
        localStorage.removeItem(STORAGE_KEY_CUSTOMER);
        setCurrentUser(adminUser);
        closeAuthModal();
        return { success: true, user: adminUser };
      } else {
        throw new Error('PIN o contraseña de Administradora incorrecta.');
      }
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  };

  // Guardar o actualizar datos de clienta al finalizar compra por WhatsApp (silencioso o creando cuenta opcional)
  const saveCheckoutCustomer = useCallback(async ({
    name,
    phone,
    address,
    city,
    email = '',
    password = '',
    createAccount = false,
    orderTotal = 0
  }) => {
    try {
      if (typeof window !== 'undefined' && localStorage.getItem('luna_viva_supabase_blocked_v2') === 'true') {
        return { success: false, skipped: true };
      }

      const cleanName = (name || '').trim();
      const cleanPhoneRaw = (phone || '').trim();
      const cleanPhone = normalizePhoneDigits(cleanPhoneRaw);
      const cleanAddress = (address || '').trim();
      const cleanCity = (city || 'Calarcá').trim();
      const cleanEmail = (email || '').trim().toLowerCase();
      const nowIso = new Date().toISOString();

      // Si está logueada como clienta, actualizar su dirección/teléfono y último pedido
      if (currentUser?.role === 'customer' && currentUser.id) {
        let prevMeta = {};
        try {
          const curRes = await fetch(`${SUPABASE_URL}/accounts?id=eq.${encodeURIComponent(currentUser.id)}&select=id,notes`, {
            keepalive: true,
            headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
          });
          if (curRes.ok) {
            const rows = await curRes.json();
            if (rows?.[0]?.notes) prevMeta = JSON.parse(rows[0].notes) || {};
          }
        } catch (e) {}

        const updatedMeta = {
          ...prevMeta,
          email: prevMeta.email || currentUser.email || '',
          address: cleanAddress || prevMeta.address || '',
          city: cleanCity || prevMeta.city || 'Calarcá',
          source: prevMeta.source || 'web',
          lastOrderAt: nowIso,
          lastOrderTotal: Number(orderTotal) || 0,
          ordersCount: (Number(prevMeta.ordersCount) || 0) + 1
        };

        await fetch(`${SUPABASE_URL}/accounts?on_conflict=id`, {
          method: 'POST',
          keepalive: true,
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates,return=minimal'
          },
          body: JSON.stringify({
            id: currentUser.id,
            customerName: cleanName || currentUser.name,
            phone: cleanPhoneRaw || currentUser.phone || '',
            channel: 'web_customer',
            notes: JSON.stringify(updatedMeta),
            updated_at: nowIso
          })
        });

        const updatedUserObj = {
          ...currentUser,
          name: cleanName || currentUser.name,
          phone: cleanPhoneRaw || currentUser.phone || '',
          address: cleanAddress || currentUser.address || '',
          city: cleanCity || currentUser.city || 'Calarcá'
        };
        try { localStorage.setItem(STORAGE_KEY_CUSTOMER, JSON.stringify(updatedUserObj)); } catch (e) {}
        setCurrentUser(updatedUserObj);
        return { success: true, accountCreated: false };
      }

      // Si es administradora haciendo una prueba, no contaminar la lista de clientas
      if (currentUser?.role === 'admin') {
        return { success: true, skipped: true };
      }

      // Buscar si ya existe por celular o correo en web_customer
      let existingMatch = null;
      let existingMeta = {};
      try {
        const listRes = await fetch(`${SUPABASE_URL}/accounts?channel=eq.web_customer&select=id,customerName,phone,notes&limit=500`, {
          keepalive: true,
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
        });
        if (listRes.status === 402) {
          try { localStorage.setItem('luna_viva_supabase_blocked_v2', 'true'); } catch (e) {}
          return { success: false };
        }
        if (listRes.ok) {
          const allCusts = await listRes.json();
          existingMatch = (allCusts || []).find(acc => {
            try {
              const m = JSON.parse(acc.notes || '{}');
              const accPhone = normalizePhoneDigits(acc.phone);
              const accEmail = (m.email || '').toLowerCase();
              if (cleanEmail && accEmail && accEmail === cleanEmail) return true;
              if (cleanPhone && accPhone && accPhone === cleanPhone) return true;
              return false;
            } catch (e) {
              return false;
            }
          }) || null;
          if (existingMatch?.notes) {
            try { existingMeta = JSON.parse(existingMatch.notes) || {}; } catch (e) { existingMeta = {}; }
          }
        }
      } catch (e) {}

      const canCreatePassword = Boolean(createAccount && cleanEmail && cleanEmail !== ADMIN_EMAIL && password && password.length >= 4 && !existingMeta.password);
      const targetId = existingMatch?.id || (canCreatePassword
        ? `cust_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
        : (cleanPhone ? `guest_${cleanPhone}` : `guest_${Date.now()}`));

      const nextMeta = {
        ...existingMeta,
        address: cleanAddress || existingMeta.address || '',
        city: cleanCity || existingMeta.city || 'Calarcá',
        source: existingMeta.password ? (existingMeta.source || 'web') : (canCreatePassword ? 'checkout_account' : 'checkout'),
        createdAt: existingMeta.createdAt || nowIso,
        lastOrderAt: nowIso,
        lastOrderTotal: Number(orderTotal) || 0,
        ordersCount: (Number(existingMeta.ordersCount) || 0) + 1
      };

      if (canCreatePassword) {
        nextMeta.email = cleanEmail;
        nextMeta.password = password;
      } else if (cleanEmail && !existingMeta.email) {
        nextMeta.email = cleanEmail;
      }

      const saveRes = await fetch(`${SUPABASE_URL}/accounts?on_conflict=id`, {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify({
          id: targetId,
          customerName: cleanName || existingMatch?.customerName || 'Clienta Web',
          phone: cleanPhoneRaw || existingMatch?.phone || '',
          channel: 'web_customer',
          notes: JSON.stringify(nextMeta),
          updated_at: nowIso
        })
      });

      if (saveRes.ok && canCreatePassword) {
        const newUserObj = {
          id: targetId,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhoneRaw,
          address: cleanAddress,
          city: cleanCity,
          role: 'customer'
        };
        try {
          localStorage.setItem(STORAGE_KEY_CUSTOMER, JSON.stringify(newUserObj));
          localStorage.removeItem(STORAGE_KEY_ADMIN);
        } catch (e) {}
        setCurrentUser(newUserObj);
      }

      return { success: saveRes.ok, accountCreated: saveRes.ok && canCreatePassword };
    } catch (e) {
      return { success: false };
    }
  }, [currentUser]);

  // Cerrar sesión
  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY_CUSTOMER);
    localStorage.removeItem(STORAGE_KEY_ADMIN);
    setCurrentUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{
      currentUser,
      isAdmin,
      loading,
      isAuthModalOpen,
      authModalTab,
      openAuthModal,
      closeAuthModal,
      setAuthModalTab,
      registerCustomer,
      loginCustomer,
      loginAdmin,
      saveCheckoutCustomer,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
}

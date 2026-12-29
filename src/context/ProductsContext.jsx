import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import initialProductsData from '../data/products.json';
import { fetchTopPopularity, getLocalPopularityMap } from '../utils/popularity';

const ProductsContext = createContext();

const SUPABASE_URL = "https://pflxpwdpbrkzffmzjvxu.supabase.co/rest/v1";
const SUPABASE_KEY = "sb_publishable_Lywvh935jLFkXbx1QGNSUw_du5ewL5k";

// Clave para guardar únicamente los campos editados por la administradora (ultra liviano, nunca supera cuota de localStorage)
const STORAGE_KEY_OVERRIDES = "luna_viva_custom_overrides_v1";
// Fecha del build oficial: los overrides locales anteriores a esta fecha quedan reemplazados por el JSON oficial
const CATALOG_BUILD_DATE = "2026-12-20T03:00:00Z";
// Fecha desde la cual sincronizamos cambios de tonos/metadatos editados en el POS
const NOTES_SYNC_SINCE = "2026-12-20T03:00:00Z";

function normalizeToneCompare(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function applyToneToProductName(rawName, tone) {
  const baseStr = String(rawName || '').trim();
  const toneStr = String(tone || '').trim();
  if (!toneStr) return baseStr;
  const match = baseStr.match(/\s*[-–—/]?\s*\btono\b\s*[:#]?\s*(.+)$/i);
  if (match) {
    if (normalizeToneCompare(match[1]) === normalizeToneCompare(toneStr)) {
      return baseStr;
    }
    const cleanBase = baseStr.slice(0, match.index).replace(/[-–—/:]+$/, '').trim();
    return cleanBase ? `${cleanBase} tono ${toneStr}` : baseStr;
  }
  return `${baseStr} tono ${toneStr}`;
}

// Mapa canónico de productos desde el JSON oficial (fotos y metadatos actualizados del build)
const canonicalMap = new Map();
initialProductsData.forEach(p => {
  canonicalMap.set(p.id, p);
});

// Función para aplicar personalizaciones de la administradora sobre la lista base de productos
function applyCustomOverrides(baseList) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      // Liberar espacio de cachés masivas antiguas que excedían el límite de 5MB de localStorage
      localStorage.removeItem('luna_viva_live_products_v1');
      localStorage.removeItem('luna_viva_live_products_v2');
      localStorage.removeItem('luna_viva_live_products_v3');
      localStorage.removeItem('luna_viva_live_products_v4');
      localStorage.removeItem('luna_viva_live_products_v5');

      const saved = localStorage.getItem(STORAGE_KEY_OVERRIDES);
      if (saved) {
        const overrides = JSON.parse(saved);
        if (overrides && typeof overrides === 'object') {
          const buildTs = new Date(CATALOG_BUILD_DATE).getTime();
          const activeOverrides = {};
          let pruned = false;

          Object.entries(overrides).forEach(([id, ovr]) => {
            const ovrTs = ovr?.updatedAt ? new Date(ovr.updatedAt).getTime() : 0;
            if (ovrTs > buildTs) {
              activeOverrides[id] = ovr;
            } else {
              pruned = true;
            }
          });

          if (pruned) {
            if (Object.keys(activeOverrides).length > 0) {
              localStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(activeOverrides));
            } else {
              localStorage.removeItem(STORAGE_KEY_OVERRIDES);
            }
          }

          if (Object.keys(activeOverrides).length === 0) return baseList;

          return baseList.map(p => {
            const ovr = activeOverrides[p.id];
            if (!ovr) return p;
            const nextStock = ovr.stock !== undefined ? Number(ovr.stock) : p.stock;
            return {
              ...p,
              name: ovr.name || p.name,
              price: ovr.price !== undefined ? Number(ovr.price) : p.price,
              stock: nextStock,
              available: nextStock > 0,
              isOut: nextStock <= 0,
              hidden: ovr.hidden !== undefined ? Boolean(ovr.hidden) : Boolean(p.hidden),
              description: ovr.description !== undefined ? ovr.description : p.description,
              benefits: ovr.benefits !== undefined ? ovr.benefits : p.benefits,
              howToUse: ovr.howToUse !== undefined ? ovr.howToUse : p.howToUse,
              mainImage: ovr.mainImage || p.mainImage,
              images: Array.isArray(ovr.images) && ovr.images.length > 0 ? ovr.images : p.images
            };
          });
        }
      }
    }
  } catch (e) {
    console.warn('Error aplicando personalizaciones locales:', e);
  }
  return baseList;
}

function recalculateKitStocks(list) {
  if (!Array.isArray(list) || list.length === 0) return list;
  const byId = new Map();
  list.forEach(p => {
    if (p?.id) byId.set(p.id, p);
  });

  return list.map(p => {
    if (!p?.isKit || !Array.isArray(p.kitItems) || p.kitItems.length === 0) {
      return p;
    }
    let minUnits = Infinity;
    for (const item of p.kitItems) {
      const comp = byId.get(item?.productId);
      const compStock = comp ? Math.max(0, Number(comp.stock) || 0) : 0;
      const reqQty = Math.max(1, Number(item?.qty) || 1);
      minUnits = Math.min(minUnits, Math.floor(compStock / reqQty));
    }
    const realStock = Number.isFinite(minUnits) ? Math.max(0, minUnits) : Math.max(0, Number(p.stock) || 0);
    return {
      ...p,
      stock: realStock,
      available: realStock > 0,
      isOut: realStock <= 0
    };
  });
}

export function ProductsProvider({ children }) {
  const [products, setProducts] = useState(() => recalculateKitStocks(applyCustomOverrides(initialProductsData)));

  const [loading, setLoading] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [popularityMap, setPopularityMap] = useState(() => getLocalPopularityMap());
  const remoteNotesCacheRef = useRef(new Map());
  const syncedUpdatedAtRef = useRef(new Map());
  const maxRemoteUpdatedAtRef = useRef('');
  const lastFetchAtRef = useRef(0);

  // Lista de cambios pendientes guardados localmente para sincronizar cuando Supabase esté disponible
  const [pendingSync, setPendingSync] = useState(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = localStorage.getItem('luna_viva_pending_sync');
        return saved ? JSON.parse(saved) : [];
      }
    } catch (e) {}
    return [];
  });

  // Estado que detecta si la cuota de Supabase está bloqueada (402)
  const [supabaseBlocked, setSupabaseBlocked] = useState(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem('luna_viva_supabase_blocked');
        const val = localStorage.getItem('luna_viva_supabase_blocked_v2');
        return val === 'true';
      }
    } catch (e) {}
    return false;
  });

  const fetchRealtimeProducts = useCallback(async (isSilent = true) => {
    // Si la cuota de Supabase está bloqueada y es consulta en segundo plano, no hacer petición innecesaria
    if (isSilent && typeof window !== 'undefined' && localStorage.getItem('luna_viva_supabase_blocked_v2') === 'true') {
      return;
    }

    const now = Date.now();
    if (isSilent && now - lastFetchAtRef.current < 45000) {
      return;
    }
    lastFetchAtRef.current = now;

    if (!isSilent) setLoading(true);
    try {
      // Consulta inicial liviana; refrescos en segundo plano piden únicamente delta (updated_at > último recibido)
      const isDelta = Boolean(isSilent && maxRemoteUpdatedAtRef.current);
      const queryUrl = isDelta
        ? `${SUPABASE_URL}/products?select=id,barcode,name,brand,category,price,stock,updated_at&updated_at=gt.${encodeURIComponent(maxRemoteUpdatedAtRef.current)}&limit=500`
        : `${SUPABASE_URL}/products?select=id,barcode,name,brand,category,price,stock,updated_at&limit=2000`;

      const res = await fetch(queryUrl, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      });

      if (res.status === 402) {
        setSupabaseBlocked(true);
        try { localStorage.setItem('luna_viva_supabase_blocked_v2', 'true'); } catch (e) {}
        return;
      }

      if (res.ok) {
        setSupabaseBlocked(false);
        try { localStorage.setItem('luna_viva_supabase_blocked_v2', 'false'); } catch (e) {}
        const remoteList = await res.json();
        if (Array.isArray(remoteList) && remoteList.length > 0) {
          remoteList.forEach(r => {
            if (r?.updated_at && (!maxRemoteUpdatedAtRef.current || r.updated_at > maxRemoteUpdatedAtRef.current)) {
              maxRemoteUpdatedAtRef.current = r.updated_at;
            }
          });
          const remoteMap = new Map();
          remoteList.forEach(p => remoteMap.set(p.id, p));

          // Obtener notes (tonos, kits, fotos) únicamente para productos nuevos o editados recientemente en el POS
          const notesSyncSinceTs = new Date(NOTES_SYNC_SINCE).getTime();
          const idsNeedingNotes = remoteList
            .filter(r => {
              if (!r || !r.id) return false;
              const prevTsStr = syncedUpdatedAtRef.current.get(r.id);
              const isNewFromPos = !canonicalMap.has(r.id) && (!remoteNotesCacheRef.current.has(r.id) || (r.updated_at && r.updated_at !== prevTsStr));
              const updatedTs = r.updated_at ? new Date(r.updated_at).getTime() : 0;
              const isRecentlyEdited = updatedTs > notesSyncSinceTs && r.updated_at !== prevTsStr;
              return isNewFromPos || isRecentlyEdited;
            })
            .map(r => r.id);

          for (let i = 0; i < idsNeedingNotes.length; i += 50) {
            const batchIds = idsNeedingNotes.slice(i, i + 50);
            try {
              const idFilter = batchIds.map(id => encodeURIComponent(id)).join(',');
              const notesRes = await fetch(`${SUPABASE_URL}/products?id=in.(${idFilter})&select=id,notes`, {
                headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
              });
              if (notesRes.ok) {
                const notesRows = await notesRes.json();
                const receivedIds = new Set();
                (notesRows || []).forEach(nr => {
                  if (!nr?.id) return;
                  receivedIds.add(nr.id);
                  let meta = {};
                  if (typeof nr.notes === 'string' && nr.notes.trim().startsWith('{')) {
                    try { meta = JSON.parse(nr.notes) || {}; } catch (e) { meta = {}; }
                  }
                  remoteNotesCacheRef.current.set(nr.id, meta);
                  const rItem = remoteMap.get(nr.id);
                  if (rItem) syncedUpdatedAtRef.current.set(nr.id, rItem.updated_at || '__fetched__');
                });
                batchIds.forEach(bid => {
                  if (!receivedIds.has(bid)) {
                    const rItem = remoteMap.get(bid);
                    if (rItem) syncedUpdatedAtRef.current.set(bid, rItem.updated_at || '__fetched__');
                  }
                });
              }
            } catch (e) {}
          }

          setProducts(prevProducts => {
            const buildTs = new Date(CATALOG_BUILD_DATE).getTime();
            let parsedOverrides = {};
            try {
              if (typeof window !== 'undefined' && window.localStorage) {
                const ovrRaw = localStorage.getItem(STORAGE_KEY_OVERRIDES);
                if (ovrRaw) parsedOverrides = JSON.parse(ovrRaw) || {};
              }
            } catch (e) {}

            // Actualizar stock y precio en tiempo real y ocultar/eliminar los borrados del inventario POS
            // (solo filtramos si Supabase respondió un catálogo completo para evitar borrados por respuestas parciales)
            const shouldPruneDeleted = remoteList.length >= 100;
            const activePrevProducts = shouldPruneDeleted
              ? prevProducts.filter(prod => remoteMap.has(prod.id))
              : prevProducts;

            const updated = activePrevProducts.map(prod => {
              const remote = remoteMap.get(prod.id);
              const canon = canonicalMap.get(prod.id);
              const hasRemoteMeta = remoteNotesCacheRef.current.has(prod.id);
              const meta = hasRemoteMeta ? remoteNotesCacheRef.current.get(prod.id) : null;
              const stock = remote ? (Number(remote.stock) || 0) : prod.stock;
              const price = remote ? (Number(remote.price) || prod.price) : prod.price;

              const rawOvr = parsedOverrides[prod.id] || null;
              const ovrTs = rawOvr?.updatedAt ? new Date(rawOvr.updatedAt).getTime() : 0;
              const localOvr = (rawOvr && ovrTs > buildTs) ? rawOvr : null;

              const isHidden = localOvr?.hidden !== undefined
                ? Boolean(localOvr.hidden)
                : Boolean(canon?.hidden ?? prod.hidden ?? false);

              const resolvedTone = hasRemoteMeta
                ? String(meta?.tone || '').trim()
                : String(prod.tone || '').trim();
              const baseName = localOvr?.name || remote?.name || (remote ? (canon?.name || prod.name) : prod.name);
              const resolvedName = resolvedTone
                ? applyToneToProductName(baseName, resolvedTone)
                : baseName;

              const metaImages = Array.isArray(meta?.images) && meta.images.length > 0
                ? meta.images
                : (meta?.mainImage ? [meta.mainImage] : null);
              const resolvedMainImage = localOvr?.mainImage || canon?.mainImage || meta?.mainImage || prod.mainImage;
              const resolvedImages = (localOvr?.images && Array.isArray(localOvr.images) && localOvr.images.length > 0)
                ? localOvr.images
                : ((canon?.images && Array.isArray(canon.images) && canon.images.length > 0)
                  ? canon.images
                  : (metaImages || (Array.isArray(prod.images) && prod.images.length > 0 ? prod.images : [resolvedMainImage])));

              const resolvedDesc = localOvr?.description !== undefined
                ? localOvr.description
                : (canon?.description || meta?.description || prod.description);
              const resolvedBenefits = localOvr?.benefits !== undefined
                ? localOvr.benefits
                : (canon?.benefits || prod.benefits);
              const resolvedHowToUse = localOvr?.howToUse !== undefined
                ? localOvr.howToUse
                : (canon?.howToUse || prod.howToUse);

              return {
                ...prod,
                name: resolvedName,
                tone: resolvedTone,
                brand: localOvr?.brand || remote?.brand || prod.brand || canon?.brand,
                category: canon?.category || remote?.category || prod.category,
                price: price,
                stock: stock,
                available: stock > 0,
                isOut: stock <= 0,
                hidden: isHidden,
                isKit: Boolean(canon?.isKit ?? meta?.isKit ?? prod.isKit ?? false),
                kitItems: canon?.kitItems || meta?.kitItems || prod.kitItems || null,
                mainImage: resolvedMainImage,
                images: resolvedImages,
                description: resolvedDesc,
                benefits: resolvedBenefits,
                howToUse: resolvedHowToUse,
                isNew: canon?.isNew ?? prod.isNew ?? false,
                addedAt: canon?.addedAt || prod.addedAt || '',
                updated_at: remote?.updated_at || prod.updated_at || ''
              };
            });

            // Si hay productos nuevos creados en el POS desde cualquier dispositivo que no estaban en products.json, agregarlos
            remoteList.forEach(r => {
              if (!activePrevProducts.some(p => p.id === r.id)) {
                const canon = canonicalMap.get(r.id);
                const meta = remoteNotesCacheRef.current.get(r.id) || {};
                const stock = Number(r.stock) || 0;
                const isHidden = Boolean(canon?.hidden || false);
                const metaImages = Array.isArray(meta.images) && meta.images.length > 0
                  ? meta.images
                  : (meta.mainImage ? [meta.mainImage] : null);
                const resolvedImg = canon?.mainImage || meta.mainImage || (metaImages && metaImages[0]) || '/img/Logo luna sin fondo.png';
                const resolvedImgs = (canon?.images && canon.images.length > 0)
                  ? canon.images
                  : (metaImages || ['/img/Logo luna sin fondo.png']);
                const resolvedTone = String(meta.tone || '').trim();
                const resolvedName = canon?.name
                  ? (resolvedTone ? applyToneToProductName(canon.name, resolvedTone) : canon.name)
                  : applyToneToProductName(r.name, resolvedTone);

                updated.push({
                  id: r.id,
                  sku: r.id,
                  barcode: r.barcode || '',
                  name: resolvedName,
                  tone: resolvedTone,
                  brand: canon?.brand || r.brand,
                  category: canon?.category || r.category || 'Maquillaje',
                  subcategory: canon?.subcategory || r.category || 'Maquillaje',
                  price: Number(r.price) || 0,
                  stock: stock,
                  available: stock > 0,
                  isOut: stock <= 0,
                  hidden: isHidden,
                  isKit: Boolean(canon?.isKit || meta.isKit || /\bkit\b/i.test(r.name || '')),
                  kitItems: canon?.kitItems || meta.kitItems || null,
                  description: canon?.description || meta.description || meta.userNote || `${r.name} de la marca ${r.brand}. Producto 100% original en Luna Viva Boutique.`,
                  benefits: canon?.benefits || 'Fórmula certificada de alta fijación y calidad.',
                  howToUse: canon?.howToUse || 'Aplicar según tu rutina de belleza.',
                  mainImage: resolvedImg,
                  images: resolvedImgs,
                  lunaRecommends: canon?.lunaRecommends ?? false,
                  isNew: canon?.isNew ?? true,
                  addedAt: canon?.addedAt || '',
                  isBestseller: canon?.isBestseller ?? false,
                  updated_at: r.updated_at || ''
                });
              }
            });

            // Unificar descripciones entre tonos hermanos (misma marca y producto base)
            const descByGroup = new Map();
            const toneRegex = /[-–—/]?\s*\btono\b\s*[:#]?\s*(.+)$/i;
            const isRealDesc = (d) => Boolean(d && typeof d === 'string' && !d.includes('de la marca') && d.length > 20);

            updated.forEach(p => {
              if (isRealDesc(p.description)) {
                const match = (p.name || '').match(toneRegex);
                const baseName = match ? p.name.slice(0, match.index).trim() : (p.name || '').trim();
                const key = `${(p.brand || '').toLowerCase().trim()}___${baseName.toLowerCase()}`;
                if (!descByGroup.has(key)) descByGroup.set(key, p.description);
              }
            });

            if (descByGroup.size > 0) {
              updated.forEach(p => {
                const match = (p.name || '').match(toneRegex);
                const baseName = match ? p.name.slice(0, match.index).trim() : (p.name || '').trim();
                const key = `${(p.brand || '').toLowerCase().trim()}___${baseName.toLowerCase()}`;
                if (descByGroup.has(key)) {
                  p.description = descByGroup.get(key);
                }
              });
            }

            // Unificar fotos y galería entre tonos hermanos (misma marca y producto base)
            const imagesByGroup = new Map();
            const mainImgByGroup = new Map();
            // Las fotos de cada producto y sus variantes se preservan exactamente como fueron editadas o cargadas
            // sin sobrescrituras destructivas entre tonos.

            const finalProducts = recalculateKitStocks(updated);

            try {
              if (typeof window !== 'undefined' && window.localStorage) {
                localStorage.setItem('luna_viva_live_products_v5', JSON.stringify(finalProducts));
              }
            } catch (e) { }

            return finalProducts;
          });

          setLastSync(new Date());
        }
      }
    } catch (err) {
      console.warn('[Catálogo Luna Viva] Error actualizando stock:', err);
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  const refreshPopularity = useCallback(async () => {
    const scores = await fetchTopPopularity(80);
    setPopularityMap(prev => {
      const next = { ...prev };
      Object.entries(scores || {}).forEach(([id, sc]) => {
        next[id] = Math.max(Number(next[id]) || 0, Number(sc) || 0);
      });
      return next;
    });
  }, []);

  useEffect(() => {
    fetchRealtimeProducts(false);
    refreshPopularity();

    const onPopularityUpdated = (e) => {
      const { productId, points } = e?.detail || {};
      if (!productId || !points) return;
      setPopularityMap(prev => ({
        ...prev,
        [productId]: (Number(prev[productId]) || 0) + points
      }));
    };
    window.addEventListener('lv-popularity-updated', onPopularityUpdated);

    // Consulta incremental periódica cada 90 segundos para mantener stock y precios en tiempo real cuidando cuota
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchRealtimeProducts(true);
      }
    }, 90000);

    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchRealtimeProducts(true);
      }
    };
    const onOnline = () => fetchRealtimeProducts(false);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);

    return () => {
      clearInterval(interval);
      window.removeEventListener('lv-popularity-updated', onPopularityUpdated);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
    };
  }, [fetchRealtimeProducts, refreshPopularity]);

  const updateProductDetails = async (productId, fields) => {
    try {
      const existingProduct = products.find(p => p.id === productId);
      const isHidden = fields.hidden !== undefined
        ? Boolean(fields.hidden)
        : Boolean(existingProduct?.hidden || false);

      const notesJson = JSON.stringify({
        description: fields.description !== undefined ? fields.description : (existingProduct?.description || ''),
        benefits: fields.benefits !== undefined ? fields.benefits : (existingProduct?.benefits || ''),
        howToUse: fields.howToUse !== undefined ? fields.howToUse : (existingProduct?.howToUse || ''),
        mainImage: fields.mainImage !== undefined ? fields.mainImage : (existingProduct?.mainImage || ''),
        images: Array.isArray(fields.images) ? fields.images : (existingProduct?.images || (fields.mainImage ? [fields.mainImage] : [])),
        hidden: isHidden
      });

      const patchPayload = {
        notes: notesJson,
        updated_at: new Date().toISOString()
      };
      if (fields.name) patchPayload.name = fields.name;
      if (fields.price !== undefined) patchPayload.price = Number(fields.price) || 0;
      if (fields.stock !== undefined) patchPayload.stock = Number(fields.stock) || 0;

      // 1. Guardar de forma ultra-ligera en luna_viva_custom_overrides_v1 (Pesa pocos bytes, NUNCA falla por cuota de localStorage)
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = localStorage.getItem(STORAGE_KEY_OVERRIDES);
          const currentOverrides = raw ? JSON.parse(raw) : {};
          currentOverrides[productId] = {
            ...(currentOverrides[productId] || {}),
            name: fields.name || existingProduct?.name,
            description: fields.description !== undefined ? fields.description : existingProduct?.description,
            benefits: fields.benefits !== undefined ? fields.benefits : existingProduct?.benefits,
            howToUse: fields.howToUse !== undefined ? fields.howToUse : existingProduct?.howToUse,
            mainImage: fields.mainImage || existingProduct?.mainImage,
            images: Array.isArray(fields.images) ? fields.images : existingProduct?.images,
            hidden: isHidden,
            updatedAt: new Date().toISOString()
          };
          localStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(currentOverrides));
        }
      } catch (errStorage) {
        console.error('Error al persistir en almacenamiento local:', errStorage);
      }

      // 2. Actualizar estado local inmediatamente
      setProducts(prev => {
        return prev.map(p => {
          if (p.id === productId) {
            const nextStock = fields.stock !== undefined ? Number(fields.stock) : p.stock;
            return {
              ...p,
              name: fields.name || p.name,
              price: fields.price !== undefined ? Number(fields.price) : p.price,
              stock: nextStock,
              available: nextStock > 0,
              isOut: nextStock <= 0,
              hidden: isHidden,
              description: fields.description !== undefined ? fields.description : p.description,
              benefits: fields.benefits !== undefined ? fields.benefits : p.benefits,
              howToUse: fields.howToUse !== undefined ? fields.howToUse : p.howToUse,
              mainImage: fields.mainImage || p.mainImage,
              images: Array.isArray(fields.images) ? fields.images : p.images
            };
          }
          return p;
        });
      });

      // 2. Registrar en la cola de sincronización pendiente
      setPendingSync(prev => {
        const filtered = prev.filter(item => item.id !== productId);
        const nextList = [
          ...filtered,
          {
            id: productId,
            name: fields.name || existingProduct?.name || productId,
            payload: patchPayload,
            updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ];
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            localStorage.setItem('luna_viva_pending_sync', JSON.stringify(nextList));
          }
        } catch (e) {}
        return nextList;
      });

      // 3. Si Supabase tiene la cuota bloqueada (402), NO hacer la llamada a la red para no generar errores ni consumir nada
      if (supabaseBlocked) {
        return {
          success: true,
          isLocal: true,
          message: 'Guardado con éxito en tu catálogo (Modo Local). Listo para sincronizar cuando se reactive Supabase.'
        };
      }

      // Si no estaba marcado como bloqueado, intentar en segundo plano
      try {
        const res = await fetch(`${SUPABASE_URL}/products?id=eq.${productId}`, {
          method: 'PATCH',
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
          },
          body: JSON.stringify(patchPayload)
        });

        if (res.status === 402) {
          setSupabaseBlocked(true);
          try { localStorage.setItem('luna_viva_supabase_blocked_v2', 'true'); } catch (e) {}
        } else if (res.ok) {
          // Si se guardó en Supabase con éxito, sacarlo de pendientes
          setPendingSync(prev => {
            const nextList = prev.filter(item => item.id !== productId);
            try { localStorage.setItem('luna_viva_pending_sync', JSON.stringify(nextList)); } catch (e) {}
            return nextList;
          });
        }
      } catch (e) {
        setSupabaseBlocked(true);
      }

      return {
        success: true,
        isLocal: true,
        message: 'Guardado con éxito en tu catálogo.'
      };
    } catch (err) {
      console.error('Error in updateProductDetails:', err);
      return { success: false, error: err.message };
    }
  };

  // Función para sincronizar todos los cambios locales pendientes hacia Supabase (para cuando se reactive la cuenta)
  const syncPendingWithSupabase = async () => {
    if (pendingSync.length === 0) {
      return { success: true, message: 'No hay cambios pendientes por sincronizar.' };
    }

    try {
      const testRes = await fetch(`${SUPABASE_URL}/products?limit=1`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      });

      if (testRes.status === 402) {
        setSupabaseBlocked(true);
        return {
          success: false,
          error: 'Supabase aún tiene la cuota mensual de transferencia pausada (HTTP 402: exceed_egress_quota). Tus cambios siguen 100% seguros guardados en este navegador.'
        };
      }

      if (!testRes.ok) {
        return {
          success: false,
          error: `Error al conectar con Supabase (HTTP ${testRes.status}).`
        };
      }

      // Supabase está activo nuevamente: subir los pendientes
      let countSuccess = 0;
      const stillPending = [];

      for (const item of pendingSync) {
        try {
          const res = await fetch(`${SUPABASE_URL}/products?id=eq.${item.id}`, {
            method: 'PATCH',
            headers: {
              apikey: SUPABASE_KEY,
              Authorization: `Bearer ${SUPABASE_KEY}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(item.payload)
          });
          if (res.ok) {
            countSuccess++;
          } else {
            stillPending.push(item);
          }
        } catch (e) {
          stillPending.push(item);
        }
      }

      setPendingSync(stillPending);
      try {
        localStorage.setItem('luna_viva_pending_sync', JSON.stringify(stillPending));
      } catch (e) {}

      if (stillPending.length === 0) {
        setSupabaseBlocked(false);
        try { localStorage.setItem('luna_viva_supabase_blocked_v2', 'false'); } catch (e) {}
        return {
          success: true,
          message: `¡Éxito! Se sincronizaron los ${countSuccess} productos pendientes en la nube de Supabase.`
        };
      } else {
        return {
          success: true,
          message: `Se sincronizaron ${countSuccess} productos. ${stillPending.length} continúan guardados localmente.`
        };
      }
    } catch (err) {
      return {
        success: false,
        error: 'No se pudo contactar al servidor de Supabase. Revisa tu conexión.'
      };
    }
  };

  // Función para descargar un archivo JSON con todo el catálogo actualizado (Respaldo total)
  const exportCatalogBackup = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(products, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `catalogo_luna_viva_respaldo_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      return true;
    } catch (e) {
      console.error('Error al exportar respaldo JSON:', e);
      return false;
    }
  };

  return (
    <ProductsContext.Provider value={{
      products,
      loading,
      lastSync,
      refreshProducts: () => fetchRealtimeProducts(false),
      updateProductDetails,
      pendingSync,
      supabaseBlocked,
      syncPendingWithSupabase,
      exportCatalogBackup,
      popularityMap,
      refreshPopularity
    }}>
      {children}
    </ProductsContext.Provider>
  );
}

export function useProducts() {
  const context = useContext(ProductsContext);
  if (!context) {
    throw new Error('useProducts debe usarse dentro de un ProductsProvider');
  }
  return context;
}


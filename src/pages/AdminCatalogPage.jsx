import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { findProductVariants } from '../utils/productGrouping';
import {
  Search,
  Filter,
  Image as ImageIcon,
  Check,
  ArrowLeft,
  Upload,
  Plus,
  Trash2,
  ExternalLink,
  Save,
  Star,
  RefreshCw,
  Eye,
  Lock,
  ShieldCheck,
  AlertCircle,
  ShoppingBag,
  Users,
  Phone,
  Mail,
  MapPin,
  Clock
} from 'lucide-react';

const SUPABASE_URL = "https://zjwvqwjcmskbavphmvqh.supabase.co/rest/v1";
const SUPABASE_KEY = "sb_publishable_jJiN-s_KiE4k-AdHO03ZAw_smfxh7p1";

function safeParseNotes(notes) {
  if (!notes || typeof notes !== 'string') return {};
  try {
    return JSON.parse(notes) || {};
  } catch (e) {
    return {};
  }
}

function formatShortDate(isoOrId) {
  if (!isoOrId) return 'Sin fecha';
  let ts = Date.parse(isoOrId);
  if (Number.isNaN(ts) && typeof isoOrId === 'string') {
    const match = isoOrId.match(/_(\d{13})(?:_|$)/);
    if (match) ts = Number(match[1]);
  }
  if (!ts || Number.isNaN(ts)) return 'Sin fecha';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin >= 0 && diffMin < 1) return 'Justo ahora';
  if (diffMin >= 1 && diffMin < 60) return `Hace ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH >= 1 && diffH < 24) return `Hace ${diffH} h`;
  try {
    return new Date(ts).toLocaleString('es-CO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return new Date(ts).toISOString().slice(0, 16).replace('T', ' ');
  }
}

function formatWaLink(rawPhone, text = '') {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return null;
  const intl = digits.length === 10 && digits.startsWith('3') ? `57${digits}` : digits;
  const q = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${intl}${q}`;
}

export function AdminCatalogPage() {
  const { isAdmin, currentUser, loginAdmin, logout } = useAuth();
  const {
    products,
    updateProductDetails,
    refreshProducts,
    pendingSync = [],
    syncPendingWithSupabase,
    exportCatalogBackup
  } = useProducts();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isSyncing, setIsSyncing] = useState(false);

  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    initialTab === 'carts' || initialTab === 'customers' ? initialTab : 'catalog'
  );
  const [webCarts, setWebCarts] = useState([]);
  const [cartsLoading, setCartsLoading] = useState(false);
  const [cartsError, setCartsError] = useState('');
  const [cartSearch, setCartSearch] = useState('');

  const [webCustomers, setWebCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customersError, setCustomersError] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');

  // Estados de login administrativo si no está autenticada
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Filtros de búsqueda
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedBrand, setSelectedBrand] = useState('Todas');
  const [selectedCategory, setSelectedCategory] = useState('Todas');

  // Producto en edición
  const preselectId = searchParams.get('edit');
  const [editingProduct, setEditingProduct] = useState(() => {
    if (preselectId && products) {
      return products.find(p => p.id === preselectId) || null;
    }
    return null;
  });

  // Campos del formulario de edición
  const [editDescription, setEditDescription] = useState(() => editingProduct?.description || '');
  const [editMainImage, setEditMainImage] = useState(() => editingProduct?.mainImage || '');
  const [editHidden, setEditHidden] = useState(() => Boolean(editingProduct?.hidden));
  const [visibilityFilter, setVisibilityFilter] = useState('Todas');
  const [editImages, setEditImages] = useState(() => {
    if (!editingProduct) return [];
    const imgs = [];
    if (editingProduct.mainImage) imgs.push(editingProduct.mainImage);
    if (Array.isArray(editingProduct.images)) {
      editingProduct.images.forEach(img => {
        if (img && !imgs.includes(img)) imgs.push(img);
      });
    }
    return imgs;
  });
  const [newImageUrl, setNewImageUrl] = useState('');

  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState('success');

  const fileInputRef = useRef(null);
  const galleryFileInputRef = useRef(null);

  // Marcas y categorías únicas
  const brands = useMemo(() => {
    return ['Todas', ...new Set(products.map(p => p.brand).filter(Boolean))].sort();
  }, [products]);

  const categories = useMemo(() => {
    return ['Todas', ...new Set(products.map(p => p.category).filter(Boolean))].sort();
  }, [products]);

  // Lista de productos filtrados
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchCat = selectedCategory === 'Todas' || p.category === selectedCategory;
      const matchBrand = selectedBrand === 'Todas' || p.brand === selectedBrand;
      const matchVis = visibilityFilter === 'Todas' ||
        (visibilityFilter === 'Visibles' && !p.hidden) ||
        (visibilityFilter === 'Ocultos' && p.hidden);
      const q = searchQuery.toLowerCase().trim();
      const matchQ = !q ||
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        (p.id && p.id.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      return matchCat && matchBrand && matchQ && matchVis;
    });
  }, [products, selectedCategory, selectedBrand, searchQuery, visibilityFilter]);

  // Abrir editor para un producto y cargar TODAS sus fotos existentes y descripción unificada
  const handleStartEdit = (prod) => {
    if (!prod) return;
    setEditingProduct(prod);
    setEditHidden(Boolean(prod.hidden));

    // Obtener descripción unificada del producto (compartida entre todos los tonos)
    const variantsInfo = findProductVariants(products, prod.id);
    const isCustomDesc = (d) => Boolean(d && typeof d === 'string' && !d.includes('de la marca') && d.length > 20);
    const unifiedDesc = isCustomDesc(prod.description)
      ? prod.description
      : (variantsInfo?.variants.find(v => isCustomDesc(v.description))?.description || prod.description || '');

    setEditDescription(unifiedDesc);

    const isValid = (u) => Boolean(u && typeof u === 'string' && !u.includes('banner candy bum'));

    // 1. Determinar foto principal existente
    const rawMain = variantsInfo?.mainImage || prod.mainImage || (Array.isArray(prod.images) && prod.images[0]) || '';
    const mainImg = isValid(rawMain) ? rawMain : '';
    setEditMainImage(mainImg);

    // 2. Recopilar fotos existentes del producto para la galería respetando la galería unificada
    const sourceImages = (variantsInfo?.images && variantsInfo.images.length > 0)
      ? variantsInfo.images
      : (Array.isArray(prod.images) && prod.images.length > 0 ? prod.images : (mainImg ? [mainImg] : []));

    const collected = [];
    sourceImages.forEach(img => {
      if (isValid(img) && !collected.includes(img)) collected.push(img);
    });
    setEditImages(collected);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasInitializedPreselectRef = useRef(null);

  // Sincronizar automáticamente si se pasa ?edit=LV-XXXX
  useEffect(() => {
    if (preselectId && products && products.length > 0) {
      if (hasInitializedPreselectRef.current !== preselectId) {
        const found = products.find(p => p.id === preselectId);
        if (found) {
          hasInitializedPreselectRef.current = preselectId;
          handleStartEdit(found);
        }
      }
    }
  }, [preselectId, products]);

  const handleCancelEdit = () => {
    setEditingProduct(null);
  };

  // Comprimir imagen seleccionada a WebP ligero
  const processImageFile = (file) => {
    return new Promise((resolve, reject) => {
      if (!file) return reject('No se seleccionó ningún archivo');
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDim = 900;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/webp', 0.82);
          resolve(dataUrl);
        };
        img.onerror = () => reject('Error al procesar la imagen');
        img.src = event.target.result;
      };
      reader.onerror = () => reject('Error al leer el archivo');
      reader.readAsDataURL(file);
    });
  };

  // Subir foto principal
  const handleMainImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast('Comprimiendo y cargando foto...', 'info');
      const dataUrl = await processImageFile(file);
      setEditMainImage(dataUrl);
      if (!editImages.includes(dataUrl)) {
        setEditImages([dataUrl, ...editImages]);
      }
      showToast('Foto cargada en vista previa. Recuerda guardar cambios.', 'success');
    } catch (err) {
      showToast('No se pudo cargar la imagen.', 'error');
    }
  };

  // Subir foto a la galería
  const handleGalleryImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast('Cargando foto adicional...', 'info');
      const dataUrl = await processImageFile(file);
      if (!editImages.includes(dataUrl)) {
        setEditImages([...editImages, dataUrl]);
      }
      showToast('Foto agregada a la galería. Recuerda guardar cambios.', 'success');
    } catch (err) {
      showToast('No se pudo cargar la foto.', 'error');
    }
  };

  const handleAddImageUrl = () => {
    const url = newImageUrl.trim();
    if (!url) return;
    if (!editImages.includes(url)) {
      setEditImages([...editImages, url]);
      if (!editMainImage) setEditMainImage(url);
    }
    setNewImageUrl('');
    showToast('Imagen agregada a la galería.', 'success');
  };

  const handleRemoveGalleryImage = (indexToRemove) => {
    const imgToRemove = editImages[indexToRemove];
    const filtered = editImages.filter((_, idx) => idx !== indexToRemove);
    setEditImages(filtered);
    if (imgToRemove === editMainImage) {
      setEditMainImage(filtered.length > 0 ? filtered[0] : '');
    }
    showToast('✓ Foto eliminada de la galería. Recuerda hacer clic en "Guardar en Catálogo" para confirmar.', 'info');
  };

  const handleRemoveMainImage = () => {
    const current = editMainImage;
    setEditMainImage('');
    setEditImages(prev => prev.filter(img => img !== current));
    showToast('✓ Foto de portada removida. Recuerda hacer clic en "Guardar en Catálogo" para confirmar.', 'info');
  };

  const handleSetAsMainImage = (imgUrl) => {
    setEditMainImage(imgUrl);
    if (!editImages.includes(imgUrl)) {
      setEditImages([imgUrl, ...editImages]);
    }
    showToast('✓ Establecida como foto de portada principal.', 'success');
  };

  const showToast = (msg, type = 'success') => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => {
      setToastMessage('');
    }, 4000);
  };

  // Guardar cambios en Supabase (Solo descripción y fotos)
  const handleSaveProduct = async (e) => {
    if (e) e.preventDefault();
    if (!editingProduct) return;
    setSaving(true);

    try {
      const variantsInfo = findProductVariants(products, editingProduct.id);
      
      const normalizeImgPath = (url) => {
        if (!url || typeof url !== 'string') return '';
        let u = url.trim();
        if (u.startsWith('Bases/')) {
          u = '/catalogo-img/Bloomshell/' + u;
        } else if (u.startsWith('catalogo-img/')) {
          u = '/' + u;
        }
        return u;
      };

      const cleanedImages = editImages.map(normalizeImgPath).filter(Boolean);
      const cleanMain = normalizeImgPath(editMainImage) || (cleanedImages.length > 0 ? cleanedImages[0] : '');

      const res = await updateProductDetails(editingProduct.id, {
        description: editDescription.trim(),
        mainImage: cleanMain,
        images: cleanedImages,
        hidden: editHidden
      });

      // Si el producto tiene variantes de tono (mismo producto base), sincronizar también las fotos de la galería en sus variantes hermanas
      // asegurando que si se eliminó una foto, ningún tono hermano la conserve como foto principal
      if (res.success && variantsInfo && variantsInfo.variants.length > 1) {
        for (const sibling of variantsInfo.variants) {
          if (sibling.id !== editingProduct.id) {
            const siblingMain = (sibling.mainImage && cleanedImages.includes(sibling.mainImage))
              ? sibling.mainImage
              : cleanMain;
            await updateProductDetails(sibling.id, {
              description: editDescription.trim(),
              mainImage: siblingMain,
              images: cleanedImages
            });
          }
        }
      }

      if (res.success) {
        showToast(editHidden ? '✓ Guardado: El producto ahora está OCULTO en la tienda.' : '✓ ¡Datos y fotos actualizados con éxito en tu catálogo!', 'success');
        setEditingProduct(null);
      } else {
        showToast(res.error || 'Error al guardar cambios.', 'error');
      }
    } catch (err) {
      showToast('Ocurrió un error al guardar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    showToast('Comprobando conexión con Supabase...', 'info');
    const result = await syncPendingWithSupabase();
    setIsSyncing(false);
    if (result.success) {
      showToast(result.message, 'success');
    } else {
      showToast(result.error, 'error');
    }
  };

  const handleDownloadBackup = () => {
    const ok = exportCatalogBackup();
    if (ok) {
      showToast('✓ Respaldo JSON descargado con éxito en tu computador.', 'success');
    } else {
      showToast('No se pudo generar el archivo de respaldo.', 'error');
    }
  };

  const fetchWebCarts = useCallback(async () => {
    setCartsLoading(true);
    setCartsError('');
    try {
      const res = await fetch(
        `${SUPABASE_URL}/accounts?channel=eq.web_cart&select=id,customerName,phone,items,notes,updated_at&order=updated_at.desc&limit=200`,
        {
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`
          }
        }
      );
      if (res.status === 402) {
        setCartsError('La cuota mensual de Supabase está temporalmente limitada (402).');
        return;
      }
      if (!res.ok) throw new Error('No se pudieron cargar los carritos.');
      const rows = await res.json();
      const nonEmpty = (Array.isArray(rows) ? rows : []).filter(
        r => Array.isArray(r.items) && r.items.length > 0
      );
      setWebCarts(nonEmpty);
    } catch (err) {
      setCartsError(err.message || 'Error consultando carritos en Supabase.');
    } finally {
      setCartsLoading(false);
    }
  }, []);

  const fetchWebCustomers = useCallback(async () => {
    setCustomersLoading(true);
    setCustomersError('');
    try {
      const res = await fetch(
        `${SUPABASE_URL}/accounts?channel=eq.web_customer&select=id,customerName,phone,notes,updated_at&order=id.desc&limit=500`,
        {
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`
          }
        }
      );
      if (res.status === 402) {
        setCustomersError('La cuota mensual de Supabase está temporalmente limitada (402).');
        return;
      }
      if (!res.ok) throw new Error('No se pudieron cargar las clientas registradas.');
      const rows = await res.json();
      setWebCustomers(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setCustomersError(err.message || 'Error consultando clientas en Supabase.');
    } finally {
      setCustomersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    if (activeTab === 'carts') fetchWebCarts();
    if (activeTab === 'customers') fetchWebCustomers();
  }, [isAdmin, activeTab, fetchWebCarts, fetchWebCustomers]);

  const handleDeleteWebCart = async (cartId) => {
    try {
      const res = await fetch(`${SUPABASE_URL}/accounts?id=eq.${encodeURIComponent(cartId)}`, {
        method: 'DELETE',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      });
      if (res.ok) {
        setWebCarts(prev => prev.filter(c => c.id !== cartId));
        showToast('✓ Carrito eliminado de la lista.', 'success');
      } else {
        showToast('No se pudo eliminar el carrito.', 'error');
      }
    } catch (e) {
      showToast('Error al eliminar el carrito.', 'error');
    }
  };

  const filteredCarts = useMemo(() => {
    const q = cartSearch.toLowerCase().trim();
    if (!q) return webCarts;
    return webCarts.filter(c => {
      const meta = safeParseNotes(c.notes);
      const itemNames = (Array.isArray(c.items) ? c.items : []).map(i => i.name || '').join(' ').toLowerCase();
      return (
        (c.customerName || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (meta.email || '').toLowerCase().includes(q) ||
        (meta.city || '').toLowerCase().includes(q) ||
        itemNames.includes(q)
      );
    });
  }, [webCarts, cartSearch]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.toLowerCase().trim();
    if (!q) return webCustomers;
    return webCustomers.filter(c => {
      const meta = safeParseNotes(c.notes);
      return (
        (c.customerName || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (meta.email || '').toLowerCase().includes(q) ||
        (meta.city || '').toLowerCase().includes(q) ||
        (meta.address || '').toLowerCase().includes(q)
      );
    });
  }, [webCustomers, customerSearch]);

  const handleAdminLoginSubmit = async (e) => {
    e.preventDefault();
    setPinError('');
    setLoginLoading(true);
    const res = await loginAdmin(pinInput);
    setLoginLoading(false);
    if (!res.success) {
      setPinError(res.error || 'PIN incorrecto.');
    }
  };

  // Si no está autenticada como Administradora, mostrar pantalla de PIN
  if (!isAdmin) {
    return (
      <div style={{
        minHeight: '85vh',
        backgroundColor: '#FFF5F8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}>
        <div style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '24px',
          padding: '36px 28px',
          width: '100%',
          maxWidth: '420px',
          boxShadow: '0 15px 40px rgba(0,0,0,0.08)',
          textAlign: 'center',
          border: '1px solid #FEDDE6'
        }}>
          <div style={{
            width: '60px',
            height: '60px',
            backgroundColor: '#FEDDE6',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '30px',
            margin: '0 auto 16px'
          }}>
            👑
          </div>
          <h2 style={{ fontSize: '22px', color: '#3B3537', margin: '0 0 6px', fontWeight: '700' }}>
            Panel de Administradora
          </h2>
          <p style={{ fontSize: '13px', color: '#777', margin: '0 0 24px', lineHeight: 1.4 }}>
            Ingresa tu contraseña de Administradora (o PIN) para acceder a la edición de fotos y descripciones del catálogo.
          </p>

          {pinError && (
            <div style={{
              backgroundColor: '#FEE2E2',
              color: '#991B1B',
              padding: '10px 14px',
              borderRadius: '10px',
              fontSize: '12.5px',
              marginBottom: '16px'
            }}>
              {pinError}
            </div>
          )}

          <form onSubmit={handleAdminLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Lock size={18} color="#E687B8" style={{ position: 'absolute', left: '14px' }} />
              <input
                type="password"
                required
                autoFocus
                placeholder="Ingresa tu contraseña o PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                style={{
                  width: '100%',
                  padding: '13px 14px 13px 42px',
                  borderRadius: '12px',
                  border: '1.5px solid #FEDDE6',
                  fontSize: '15px',
                  fontWeight: '600',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              style={{
                backgroundColor: '#E687B8',
                color: 'white',
                padding: '13px',
                borderRadius: '12px',
                border: 'none',
                fontSize: '14px',
                fontWeight: '700',
                cursor: loginLoading ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 14px rgba(230,135,184,0.35)',
                transition: 'background 0.2s'
              }}
            >
              {loginLoading ? 'Verificando...' : 'Ingresar al Editor'}
            </button>
          </form>

          <div style={{ marginTop: '20px' }}>
            <Link to="/shop" style={{ fontSize: '13px', color: '#777', textDecoration: 'none' }}>
              ← Volver a la Tienda Pública
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: '#FFF5F8', minHeight: '100vh', padding: '24px 0 60px' }}>
      {/* Toast Notification */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 99999,
          backgroundColor: toastType === 'error' ? '#EF4444' : '#10B981',
          color: 'white',
          padding: '12px 20px',
          borderRadius: '14px',
          fontSize: '13.5px',
          fontWeight: '600',
          boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {toastType === 'error' ? <AlertCircle size={18} /> : <Check size={18} />}
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="container">
        {/* Barra superior de Administradora */}
        <div style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          padding: '18px 24px',
          marginBottom: '24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
          border: '1px solid #FEDDE6'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '42px',
              height: '42px',
              backgroundColor: '#FEDDE6',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '22px'
            }}>
              👑
            </div>
            <div>
              <h1 style={{ fontSize: '18px', fontWeight: '700', color: '#3B3537', margin: 0 }}>
                Editor de Catálogo — Luna Viva
              </h1>
              <span style={{ fontSize: '12px', color: '#8A5B66', fontWeight: '500' }}>
                Sesión activa: Laura Rosero (Administradora)
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Link
              to="/shop"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '10px',
                backgroundColor: '#F9EEF2',
                color: '#3B3537',
                fontSize: '12.5px',
                fontWeight: '600',
                textDecoration: 'none'
              }}
            >
              <Eye size={15} /> Ver Catálogo Público
            </Link>
            <button
              onClick={logout}
              style={{
                padding: '8px 14px',
                borderRadius: '10px',
                border: '1px solid #E5E0E2',
                backgroundColor: '#FFFFFF',
                color: '#777',
                fontSize: '12.5px',
                fontWeight: '500',
                cursor: 'pointer'
              }}
            >
              Cerrar Sesión
            </button>
          </div>
        </div>

        {/* Navegación por Pestañas del Panel Admin */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '20px'
        }}>
          {[
            { id: 'catalog', label: 'Catálogo y Fotos', icon: ImageIcon, count: products.length },
            { id: 'carts', label: 'Carritos Activos', icon: ShoppingBag, count: webCarts.length || null },
            { id: 'customers', label: 'Clientas Registradas', icon: Users, count: webCustomers.length || null }
          ].map(tab => {
            const IconComp = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 18px',
                  borderRadius: '14px',
                  border: isActive ? '1.5px solid #8A5B66' : '1px solid #EFE6EA',
                  backgroundColor: isActive ? '#8A5B66' : '#FFFFFF',
                  color: isActive ? '#FFFFFF' : '#3B3537',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: isActive ? '0 4px 12px rgba(138,91,102,0.22)' : '0 2px 6px rgba(0,0,0,0.03)',
                  transition: 'all 0.15s ease'
                }}
              >
                <IconComp size={16} />
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : '#F9EEF2',
                    color: isActive ? '#FFFFFF' : '#8A5B66'
                  }}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === 'carts' && (
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '24px',
            boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
            border: '1px solid #EFE6EA',
            marginBottom: '28px'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '18px'
            }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#3B3537', margin: '0 0 4px' }}>
                  Carritos Activos en el Catálogo
                </h2>
                <p style={{ fontSize: '12.5px', color: '#777', margin: 0 }}>
                  Productos que tus clientas tienen agregados actualmente (sin finalizar pedido aún). Se actualiza solo al abrir esta pestaña para cuidar tu cuota.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchWebCarts}
                disabled={cartsLoading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#F9EEF2',
                  color: '#8A5B66',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: cartsLoading ? 'wait' : 'pointer'
                }}
              >
                <RefreshCw size={14} className={cartsLoading ? 'animate-spin' : ''} />
                {cartsLoading ? 'Actualizando...' : 'Actualizar Carritos'}
              </button>
            </div>

            {/* KPI resumen carritos */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '12px',
              marginBottom: '18px'
            }}>
              <div style={{ backgroundColor: '#FFF5F8', padding: '14px 16px', borderRadius: '14px', border: '1px solid #FEDDE6' }}>
                <div style={{ fontSize: '11.5px', color: '#8A5B66', fontWeight: '600' }}>Carritos con productos</div>
                <div style={{ fontSize: '22px', fontWeight: '800', color: '#3B3537' }}>{webCarts.length}</div>
              </div>
              <div style={{ backgroundColor: '#F9EEF2', padding: '14px 16px', borderRadius: '14px', border: '1px solid #EFE6EA' }}>
                <div style={{ fontSize: '11.5px', color: '#8A5B66', fontWeight: '600' }}>Clientas identificadas</div>
                <div style={{ fontSize: '22px', fontWeight: '800', color: '#3B3537' }}>
                  {webCarts.filter(c => Boolean(c.phone || safeParseNotes(c.notes).customerId)).length}
                </div>
              </div>
              <div style={{ backgroundColor: '#ECFDF5', padding: '14px 16px', borderRadius: '14px', border: '1px solid #D1FAE5' }}>
                <div style={{ fontSize: '11.5px', color: '#065F46', fontWeight: '600' }}>Valor total en carritos</div>
                <div style={{ fontSize: '22px', fontWeight: '800', color: '#065F46' }}>
                  ${webCarts.reduce((sum, c) => {
                    const items = Array.isArray(c.items) ? c.items : [];
                    return sum + items.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0);
                  }, 0).toLocaleString('es-CO')}
                </div>
              </div>
            </div>

            <div style={{ position: 'relative', marginBottom: '18px' }}>
              <Search size={16} color="#888" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Buscar carrito por nombre de clienta, teléfono, ciudad o producto..."
                value={cartSearch}
                onChange={(e) => setCartSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px 10px 38px',
                  borderRadius: '12px',
                  border: '1px solid #E5E0E2',
                  fontSize: '13px',
                  outline: 'none'
                }}
              />
            </div>

            {cartsError && (
              <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '13px', marginBottom: '14px' }}>
                {cartsError}
              </div>
            )}

            {cartsLoading && webCarts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: '#8A5B66', fontSize: '14px' }}>
                Cargando carritos activos...
              </div>
            ) : filteredCarts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: '#888', fontSize: '14px' }}>
                No hay carritos activos en este momento. Cuando tus clientas agreguen productos al carrito aparecerán aquí.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
                {filteredCarts.map(cart => {
                  const meta = safeParseNotes(cart.notes);
                  const items = Array.isArray(cart.items) ? cart.items : [];
                  const total = items.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0);
                  const totalUnits = items.reduce((s, it) => s + (Number(it.qty) || 1), 0);
                  const isRegistered = Boolean(meta.customerId || cart.phone);
                  const waUrl = formatWaLink(
                    cart.phone,
                    `Hola ${cart.customerName || ''}, vimos que dejaste ${totalUnits} producto(s) en tu carrito de Luna Viva 💕 ¿Te ayudamos a completar tu pedido?`
                  );

                  return (
                    <div key={cart.id} style={{
                      border: '1px solid #EFE6EA',
                      borderRadius: '16px',
                      padding: '16px',
                      backgroundColor: '#FFFDFE',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '14.5px', color: '#3B3537' }}>
                              {cart.customerName || 'Visitante Web'}
                            </strong>
                            <span style={{
                              fontSize: '10.5px',
                              fontWeight: '700',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              backgroundColor: isRegistered ? '#ECFDF5' : '#F3F4F6',
                              color: isRegistered ? '#065F46' : '#6B7280'
                            }}>
                              {isRegistered ? 'Registrada' : 'Visitante'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '4px', fontSize: '11.5px', color: '#777' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Clock size={12} /> {formatShortDate(cart.updated_at)}
                            </span>
                            {meta.city && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <MapPin size={12} /> {meta.city}
                              </span>
                            )}
                          </div>
                          {cart.phone && (
                            <div style={{ fontSize: '12px', color: '#555', marginTop: '3px' }}>
                              📱 {cart.phone} {meta.email ? `• ${meta.email}` : ''}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteWebCart(cart.id)}
                          title="Quitar carrito de la lista"
                          style={{
                            background: 'none',
                            border: '1px solid #F3E4EA',
                            borderRadius: '8px',
                            padding: '6px',
                            color: '#999',
                            cursor: 'pointer'
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div style={{
                        backgroundColor: '#FAF5F7',
                        borderRadius: '12px',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        maxHeight: '190px',
                        overflowY: 'auto'
                      }}>
                        {items.map((it, idx) => (
                          <div key={`${it.id}-${idx}`} style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '12.5px',
                            borderBottom: idx < items.length - 1 ? '1px dashed #E8DCE1' : 'none',
                            paddingBottom: idx < items.length - 1 ? '5px' : 0
                          }}>
                            <Link
                              to={`/product/${it.id}`}
                              style={{ color: '#3B3537', textDecoration: 'none', fontWeight: '600', flex: 1 }}
                            >
                              {it.qty}x {it.name}
                            </Link>
                            <span style={{ color: '#8A5B66', fontWeight: '700', whiteSpace: 'nowrap' }}>
                              ${((Number(it.price) || 0) * (Number(it.qty) || 1)).toLocaleString('es-CO')}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '4px',
                        marginTop: 'auto'
                      }}>
                        <span style={{ fontSize: '13px', fontWeight: '700', color: '#3B3537' }}>
                          Total ({totalUnits} u.): <span style={{ color: '#8A5B66' }}>${total.toLocaleString('es-CO')}</span>
                        </span>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '6px 12px',
                              borderRadius: '999px',
                              backgroundColor: '#25D366',
                              color: '#FFFFFF',
                              fontSize: '11.5px',
                              fontWeight: '700',
                              textDecoration: 'none'
                            }}
                          >
                            <Phone size={12} /> Escribir
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'customers' && (
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '24px',
            boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
            border: '1px solid #EFE6EA',
            marginBottom: '28px'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '18px'
            }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#3B3537', margin: '0 0 4px' }}>
                  Clientas Registradas en el Catálogo
                </h2>
                <p style={{ fontSize: '12.5px', color: '#777', margin: 0 }}>
                  Incluye cuentas creadas en la web y clientas guardadas automáticamente al finalizar pedido por WhatsApp ({webCustomers.length} total).
                </p>
              </div>
              <button
                type="button"
                onClick={fetchWebCustomers}
                disabled={customersLoading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#F9EEF2',
                  color: '#8A5B66',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: customersLoading ? 'wait' : 'pointer'
                }}
              >
                <RefreshCw size={14} className={customersLoading ? 'animate-spin' : ''} />
                {customersLoading ? 'Actualizando...' : 'Actualizar Clientas'}
              </button>
            </div>

            <div style={{ position: 'relative', marginBottom: '18px' }}>
              <Search size={16} color="#888" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Buscar clienta por nombre, correo, teléfono, ciudad o dirección..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px 10px 38px',
                  borderRadius: '12px',
                  border: '1px solid #E5E0E2',
                  fontSize: '13px',
                  outline: 'none'
                }}
              />
            </div>

            {customersError && (
              <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '13px', marginBottom: '14px' }}>
                {customersError}
              </div>
            )}

            {customersLoading && webCustomers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: '#8A5B66', fontSize: '14px' }}>
                Cargando clientas registradas...
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: '#888', fontSize: '14px' }}>
                Aún no hay clientas registradas con cuenta web en Supabase.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '14px' }}>
                {filteredCustomers.map(cust => {
                  const meta = safeParseNotes(cust.notes);
                  const isFromCheckoutOnly = meta.source === 'checkout' || (!meta.password && !meta.email);
                  const waUrl = formatWaLink(
                    cust.phone,
                    `Hola ${cust.customerName || ''} 💕 Gracias por comprar en Luna Viva.`
                  );
                  return (
                    <div key={cust.id} style={{
                      border: '1px solid #EFE6EA',
                      borderRadius: '16px',
                      padding: '16px',
                      backgroundColor: '#FFFDFE',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '15px', color: '#3B3537' }}>
                            {cust.customerName || 'Sin nombre'}
                          </strong>
                          <span style={{
                            fontSize: '10.5px',
                            fontWeight: '700',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            backgroundColor: isFromCheckoutOnly ? '#FEF3C7' : '#ECFDF5',
                            color: isFromCheckoutOnly ? '#92400E' : '#065F46'
                          }}>
                            {isFromCheckoutOnly ? 'Compra WhatsApp' : 'Cuenta Web'}
                          </span>
                        </div>
                        <span style={{ fontSize: '11px', color: '#8A5B66', fontWeight: '600', whiteSpace: 'nowrap' }}>
                          {formatShortDate(meta.lastOrderAt || meta.createdAt || cust.updated_at || cust.id)}
                        </span>
                      </div>

                      {meta.lastOrderTotal > 0 && (
                        <div style={{ fontSize: '12px', color: '#065F46', backgroundColor: '#ECFDF5', padding: '5px 10px', borderRadius: '8px', fontWeight: '600' }}>
                          🛍️ Último pedido: ${Number(meta.lastOrderTotal).toLocaleString('es-CO')}
                          {meta.ordersCount > 1 ? ` (${meta.ordersCount} pedidos)` : ''}
                        </div>
                      )}

                      {meta.email && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: '#555' }}>
                          <Mail size={13} color="#8A5B66" />
                          <span style={{ wordBreak: 'break-all' }}>{meta.email}</span>
                        </div>
                      )}

                      {cust.phone && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: '#555' }}>
                          <Phone size={13} color="#8A5B66" />
                          <span>{cust.phone}</span>
                        </div>
                      )}

                      {(meta.city || meta.address) && (
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', fontSize: '12.5px', color: '#666' }}>
                          <MapPin size={13} color="#8A5B66" style={{ marginTop: '2px', flexShrink: 0 }} />
                          <span>
                            {[meta.city, meta.address].filter(Boolean).join(' • ')}
                          </span>
                        </div>
                      )}

                      {waUrl && (
                        <div style={{ marginTop: '4px' }}>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '6px 12px',
                              borderRadius: '999px',
                              backgroundColor: '#25D366',
                              color: '#FFFFFF',
                              fontSize: '11.5px',
                              fontWeight: '700',
                              textDecoration: 'none'
                            }}
                          >
                            <Phone size={12} /> Contactar por WhatsApp
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'catalog' && (<>

        {/* Barra de Modo Local Seguro & Sincronización */}
        <div style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          padding: '14px 20px',
          marginBottom: '24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          border: '1px solid #FEDDE6',
          boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#ECFDF5',
              color: '#065F46',
              padding: '5px 12px',
              borderRadius: '20px',
              fontSize: '12px',
              fontWeight: '700'
            }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10B981', display: 'inline-block' }}></span>
              Modo Local Seguro Activo
            </span>
            <span style={{ fontSize: '12.5px', color: '#555' }}>
              {pendingSync && pendingSync.length > 0 ? (
                <span><strong>{pendingSync.length} producto(s)</strong> editados y guardados en este navegador.</span>
              ) : (
                <span>Puedes seguir editando y guardando fotos sin consumir cuota mensual.</span>
              )}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleDownloadBackup}
              title="Descarga un archivo JSON con todo el catálogo y fotos actualizadas"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: '#F9EEF2',
                color: '#3B3537',
                padding: '8px 14px',
                borderRadius: '10px',
                fontSize: '12.5px',
                fontWeight: '600',
                border: '1px solid #E8D5DC',
                cursor: 'pointer'
              }}
            >
              <Save size={14} /> Descargar Respaldo JSON
            </button>

            <button
              type="button"
              onClick={handleSyncNow}
              disabled={isSyncing || !pendingSync || pendingSync.length === 0}
              title={(!pendingSync || pendingSync.length === 0) ? "No hay cambios pendientes por subir" : "Sube todos los cambios pendientes a la base de datos de Supabase"}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: (pendingSync && pendingSync.length > 0) ? 'var(--rosa-luna, #B76E79)' : '#E5E7EB',
                color: (pendingSync && pendingSync.length > 0) ? '#FFFFFF' : '#9CA3AF',
                padding: '8px 14px',
                borderRadius: '10px',
                fontSize: '12.5px',
                fontWeight: '600',
                border: 'none',
                cursor: (pendingSync && pendingSync.length > 0) && !isSyncing ? 'pointer' : 'not-allowed',
                boxShadow: (pendingSync && pendingSync.length > 0) ? '0 2px 6px rgba(183, 110, 121, 0.3)' : 'none'
              }}
            >
              <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
              {isSyncing ? 'Verificando nube...' : `Sincronizar con Supabase (${pendingSync ? pendingSync.length : 0})`}
            </button>
          </div>
        </div>

        {/* SI HAY UN PRODUCTO EN EDICIÓN: PANEL DETALLADO */}
        {editingProduct ? (
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '24px',
            padding: '28px 24px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
            border: '1.5px solid #FEDDE6',
            marginBottom: '32px'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '22px',
              paddingBottom: '16px',
              borderBottom: '1px solid #F5EBF0'
            }}>
              <div>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#8A5B66',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: 0,
                    marginBottom: '6px'
                  }}
                >
                  <ArrowLeft size={16} /> Volver a la lista de productos
                </button>
                <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#3B3537', margin: 0 }}>
                  Editando: {editingProduct.name}
                </h2>
                <span style={{ fontSize: '12px', color: '#777' }}>
                  SKU: {editingProduct.id} • Marca: {editingProduct.brand} • Categoría: {editingProduct.category}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '12px',
                    border: '1px solid #ddd',
                    backgroundColor: '#fff',
                    color: '#666',
                    fontSize: '13px',
                    fontWeight: '500',
                    cursor: 'pointer'
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveProduct}
                  disabled={saving}
                  style={{
                    padding: '9px 20px',
                    borderRadius: '12px',
                    border: 'none',
                    backgroundColor: '#8A5B66',
                    color: '#fff',
                    fontSize: '13px',
                    fontWeight: '700',
                    cursor: saving ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 4px 12px rgba(138,91,102,0.3)'
                  }}
                >
                  <Save size={16} /> {saving ? 'Guardando...' : 'Guardar en Catálogo'}
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveProduct} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '32px' }}>
              {/* Columna Izquierda: Información del Inventario (Solo lectura) y Descripciones */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Info sincronizada desde el Inventario (Solo lectura) */}
                <div style={{
                  backgroundColor: '#FAF5F7',
                  border: '1px solid #F3E5EB',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap'
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '11px', color: '#8A5B66', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: '700' }}>
                      🔒 Sincronizado desde el Inventario
                    </span>
                    <strong style={{ fontSize: '14px', color: '#1A1A1A', marginTop: '2px' }}>
                      {editingProduct.name}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '11px', color: '#888', display: 'block' }}>Precio</span>
                      <strong style={{ fontSize: '14px', color: '#1A1A1A' }}>
                        ${editingProduct.price ? editingProduct.price.toLocaleString('es-CO') : 0}
                      </strong>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '11px', color: '#888', display: 'block' }}>Stock</span>
                      <span style={{
                        display: 'inline-block',
                        padding: '2px 8px',
                        borderRadius: '10px',
                        fontSize: '12px',
                        fontWeight: '700',
                        backgroundColor: editingProduct.stock > 0 ? '#DCFCE7' : '#FEE2E2',
                        color: editingProduct.stock > 0 ? '#166534' : '#991B1B'
                      }}>
                        {editingProduct.stock} unid.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Control de Visibilidad en el Catálogo */}
                <div style={{
                  backgroundColor: editHidden ? '#FFF5F5' : '#F0FDF4',
                  border: editHidden ? '1px solid #FECACA' : '1px solid #BBF7D0',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap'
                }}>
                  <div>
                    <strong style={{ fontSize: '13px', color: editHidden ? '#991B1B' : '#166534', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {editHidden ? '🚫 Producto Oculto' : '👁️ Producto Visible en Tienda'}
                    </strong>
                    <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#666' }}>
                      {editHidden
                        ? 'Este producto NO aparece en el catálogo ni en las búsquedas de clientes.'
                        : 'Los clientes pueden ver y comprar este producto normalmente en la tienda.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditHidden(!editHidden)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '12.5px',
                      fontWeight: '700',
                      backgroundColor: editHidden ? '#EF4444' : '#10B981',
                      color: '#ffffff',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {editHidden ? 'Hacer Visible' : 'Ocultar en Tienda'}
                  </button>
                </div>

                <div>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#3B3537', marginBottom: '6px', display: 'block' }}>
                    Descripción del Producto
                  </label>
                  <textarea
                    rows={8}
                    placeholder="Escribe la descripción detallada, características y recomendaciones del producto..."
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: '1px solid #E5E0E2',
                      fontSize: '13.5px',
                      outline: 'none',
                      lineHeight: 1.5,
                      boxSizing: 'border-box',
                      resize: 'vertical'
                    }}
                  />
                  <span style={{ fontSize: '11px', color: '#888', marginTop: '4px', display: 'block' }}>
                    Esta descripción es la que verán tus clientes en la ficha del producto.
                  </span>
                </div>
              </div>

              {/* Columna Derecha: Gestor de Fotos */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Foto Principal */}
                <div style={{
                  backgroundColor: '#FFF5F8',
                  padding: '16px',
                  borderRadius: '16px',
                  border: '1px solid #FEDDE6'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <label style={{ fontSize: '13px', fontWeight: '700', color: '#3B3537' }}>
                      Foto Principal (Portada)
                    </label>
                    <span style={{ fontSize: '11px', color: '#8A5B66', fontWeight: '600' }}>
                      Se mostrará en la tienda
                    </span>
                  </div>

                  <div style={{
                    width: '100%',
                    minHeight: '200px',
                    maxHeight: '480px',
                    borderRadius: '12px',
                    backgroundColor: 'transparent',
                    border: '1px solid #E5E0E2',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '12px',
                    position: 'relative'
                  }}>
                    {editMainImage ? (
                      <>
                        <img
                          src={editMainImage}
                          alt="Foto principal"
                          style={{
                            width: '100%',
                            height: 'auto',
                            maxHeight: '480px',
                            objectFit: 'contain',
                            display: 'block'
                          }}
                          onError={(e) => { e.target.src = '/img/Logo luna sin fondo.png'; }}
                        />
                        <button
                          type="button"
                          onClick={handleRemoveMainImage}
                          title="Quitar foto de portada"
                          style={{
                            position: 'absolute',
                            top: '8px',
                            right: '8px',
                            backgroundColor: '#E11D48',
                            color: 'white',
                            border: 'none',
                            borderRadius: '20px',
                            padding: '6px 12px',
                            fontSize: '11px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
                            zIndex: 3
                          }}
                        >
                          <Trash2 size={13} /> Quitar Portada
                        </button>
                      </>
                    ) : (
                      <div style={{ textAlign: 'center', color: '#999', fontSize: '12px' }}>
                        <ImageIcon size={36} color="#ccc" style={{ marginBottom: '6px' }} />
                        <p style={{ margin: 0 }}>Sin foto principal</p>
                      </div>
                    )}
                  </div>

                  {/* Botón para subir archivo desde celular o PC */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleMainImageUpload}
                    style={{ display: 'none' }}
                  />
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        flex: 1,
                        padding: '9px 12px',
                        borderRadius: '10px',
                        border: 'none',
                        backgroundColor: '#8A5B66',
                        color: 'white',
                        fontSize: '12.5px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px'
                      }}
                    >
                      <Upload size={15} /> Subir Foto
                    </button>
                  </div>

                  {/* O pegar URL directa */}
                  <div>
                    <label style={{ fontSize: '11px', color: '#777', marginBottom: '4px', display: 'block' }}>
                      O pegar URL directa de la foto:
                    </label>
                    <input
                      type="text"
                      placeholder="https://..."
                      value={editMainImage}
                      onChange={(e) => setEditMainImage(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: '1px solid #ddd',
                        fontSize: '12px',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                {/* Galería de Fotos Adicionales */}
                <div style={{
                  backgroundColor: '#FFFFFF',
                  padding: '16px',
                  borderRadius: '16px',
                  border: '1px solid #E5E0E2'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: '700', color: '#3B3537', display: 'block' }}>
                        Galería de Fotos ({editImages.length})
                      </label>
                      <span style={{ fontSize: '11px', color: '#888' }}>
                        Haz clic en ✕ para borrar una foto o en ⭐ para hacerla foto de portada
                      </span>
                    </div>
                  </div>

                  {/* Miniaturas de la galería */}
                  {editImages.length === 0 ? (
                    <div style={{
                      backgroundColor: '#FAF5F7',
                      border: '1px dashed #EAA3C7',
                      borderRadius: '12px',
                      padding: '20px',
                      textAlign: 'center',
                      color: '#8A5B66',
                      fontSize: '12px',
                      marginBottom: '14px'
                    }}>
                      No hay fotos en la galería todavía. Puedes subir fotos desde tu celular/PC abajo.
                    </div>
                  ) : (
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(95px, 1fr))',
                      gap: '12px',
                      marginBottom: '14px'
                    }}>
                      {editImages.map((imgUrl, idx) => {
                        const isMain = imgUrl === editMainImage;
                        return (
                          <div
                            key={idx}
                            style={{
                              position: 'relative',
                              height: '95px',
                              borderRadius: '10px',
                              border: isMain ? '2px solid #8A5B66' : '1px solid #E5E0E2',
                              overflow: 'hidden',
                              backgroundColor: '#fff',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.05)'
                            }}
                          >
                            <img
                              src={imgUrl}
                              alt={`Foto ${idx + 1}`}
                              style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
                              onError={(e) => { e.target.src = '/img/Logo luna sin fondo.png'; }}
                            />
                            {/* Botón eliminar claramente visible en rojo */}
                            <button
                              type="button"
                              onClick={() => handleRemoveGalleryImage(idx)}
                              title="Eliminar esta foto"
                              style={{
                                position: 'absolute',
                                top: '4px',
                                right: '4px',
                                backgroundColor: '#E11D48',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                width: '24px',
                                height: '24px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                                zIndex: 3
                              }}
                            >
                              <Trash2 size={13} />
                            </button>

                            {/* Badge o Botón hacer principal */}
                            {isMain ? (
                              <div style={{
                                position: 'absolute',
                                bottom: 0,
                                left: 0,
                                right: 0,
                                backgroundColor: 'rgba(138, 91, 102, 0.95)',
                                color: '#FFF',
                                fontSize: '9px',
                                fontWeight: '700',
                                textAlign: 'center',
                                padding: '3px 0',
                                letterSpacing: '0.04em'
                              }}>
                                ⭐ PORTADA
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetAsMainImage(imgUrl)}
                                title="Usar como foto principal de portada"
                                style={{
                                  position: 'absolute',
                                  bottom: '4px',
                                  left: '4px',
                                  backgroundColor: '#FFFFFF',
                                  color: '#B58B3A',
                                  border: '1px solid #E5E0E2',
                                  borderRadius: '4px',
                                  padding: '2px 6px',
                                  fontSize: '10px',
                                  fontWeight: '700',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '2px',
                                  cursor: 'pointer',
                                  boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
                                  zIndex: 2
                                }}
                              >
                                <Star size={10} fill="#B58B3A" /> Portada
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Input para agregar más fotos */}
                  <input
                    type="file"
                    ref={galleryFileInputRef}
                    accept="image/*"
                    onChange={handleGalleryImageUpload}
                    style={{ display: 'none' }}
                  />
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    <button
                      type="button"
                      onClick={() => galleryFileInputRef.current?.click()}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #FEDDE6',
                        backgroundColor: '#FFF5F8',
                        color: '#8A5B66',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Plus size={14} /> Subir Foto Adicional
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      placeholder="O pegar URL de foto..."
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid #ddd',
                        fontSize: '12px',
                        outline: 'none'
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddImageUrl}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: '#3B3537',
                        color: 'white',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: 'pointer'
                      }}
                    >
                      Agregar
                    </button>
                  </div>
                </div>

                {/* Botón Guardar Inferior */}
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    padding: '14px',
                    borderRadius: '14px',
                    border: 'none',
                    backgroundColor: '#8A5B66',
                    color: '#fff',
                    fontSize: '15px',
                    fontWeight: '700',
                    cursor: saving ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 6px 18px rgba(138,91,102,0.3)',
                    marginTop: 'auto'
                  }}
                >
                  <Save size={18} /> {saving ? 'Guardando cambios...' : 'Guardar Producto en el Catálogo'}
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {/* LISTADO DE PRODUCTOS DEL CATÁLOGO */}
        <div style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          padding: '24px',
          boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
          border: '1px solid #EFE6EA'
        }}>
          {/* Barra de Filtros */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '20px',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            {/* Buscador */}
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <Search size={16} color="#888" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Buscar por nombre, marca, SKU o código..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px 9px 36px',
                  borderRadius: '12px',
                  border: '1px solid #E5E0E2',
                  fontSize: '13px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Filtro Marca */}
            <div style={{ minWidth: '150px' }}>
              <select
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '12px',
                  border: '1px solid #E5E0E2',
                  fontSize: '13px',
                  backgroundColor: '#fff',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                {brands.map(b => (
                  <option key={b} value={b}>Marca: {b}</option>
                ))}
              </select>
            </div>

            {/* Filtro Categoría */}
            <div style={{ minWidth: '150px' }}>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '12px',
                  border: '1px solid #E5E0E2',
                  fontSize: '13px',
                  backgroundColor: '#fff',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                {categories.map(c => (
                  <option key={c} value={c}>Categoría: {c}</option>
                ))}
              </select>
            </div>

            {/* Filtro Visibilidad */}
            <div style={{ minWidth: '150px' }}>
              <select
                value={visibilityFilter}
                onChange={(e) => setVisibilityFilter(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '12px',
                  border: '1px solid #E5E0E2',
                  fontSize: '13px',
                  backgroundColor: '#fff',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="Todas">Visibilidad: Todos</option>
                <option value="Visibles">Visibilidad: Visibles en Tienda</option>
                <option value="Ocultos">Visibilidad: Ocultos (🚫)</option>
              </select>
            </div>

            <button
              onClick={() => refreshProducts()}
              title="Refrescar datos desde Supabase"
              style={{
                padding: '9px 12px',
                borderRadius: '12px',
                border: '1px solid #E5E0E2',
                backgroundColor: '#fff',
                color: '#3B3537',
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <RefreshCw size={14} /> Sincronizar
            </button>
          </div>

          <div style={{ fontSize: '12.5px', color: '#888', marginBottom: '14px' }}>
            Mostrando <strong>{filteredProducts.length}</strong> de {products.length} productos
          </div>

          {/* Grilla / Lista de Productos */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '16px'
          }}>
            {filteredProducts.slice(0, 60).map((prod) => {
              const isSelected = editingProduct?.id === prod.id;
              const hasCustomPhotos = prod.images && prod.images.length > 1;
              return (
                <div
                  key={prod.id}
                  style={{
                    backgroundColor: isSelected ? '#FFF5F8' : '#FFFFFF',
                    borderRadius: '14px',
                    border: isSelected ? '2px solid #8A5B66' : '1px solid #EFE6EA',
                    padding: '12px',
                    display: 'flex',
                    gap: '12px',
                    alignItems: 'center',
                    boxShadow: isSelected ? '0 4px 14px rgba(138,91,102,0.15)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <img
                    src={prod.mainImage || '/img/Logo luna.png'}
                    alt={prod.name}
                    style={{
                      width: '64px',
                      height: '64px',
                      borderRadius: '10px',
                      objectFit: 'contain',
                      backgroundColor: '#FBF8FA',
                      flexShrink: 0
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: '10.5px', color: '#999', textTransform: 'uppercase', fontWeight: '600' }}>
                      {prod.brand} • {prod.category}
                    </span>
                    <h4 style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: '#3B3537',
                      margin: '2px 0 4px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      {prod.name}
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                      <strong style={{ color: '#8A5B66' }}>
                        ${prod.price ? prod.price.toLocaleString('es-CO') : '0'}
                      </strong>
                      <span style={{ color: prod.stock > 0 ? '#10B981' : '#EF4444', fontWeight: '500' }}>
                        Stock: {prod.stock}
                      </span>
                      {prod.hidden && (
                        <span style={{
                          backgroundColor: '#FEE2E2',
                          color: '#991B1B',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          fontSize: '10px',
                          fontWeight: '700'
                        }}>
                          OCULTO
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleStartEdit(prod)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: isSelected ? '#8A5B66' : '#F7EDF1',
                      color: isSelected ? '#FFFFFF' : '#8A5B66',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    Editar
                  </button>
                </div>
              );
            })}
          </div>

          {filteredProducts.length > 60 && (
            <div style={{ textAlign: 'center', marginTop: '20px', color: '#888', fontSize: '12.5px' }}>
              Usa el buscador o filtros para encontrar productos específicos entre los {filteredProducts.length} resultados.
            </div>
          )}
        </div>
        </>)}
      </div>
    </div>
  );
}

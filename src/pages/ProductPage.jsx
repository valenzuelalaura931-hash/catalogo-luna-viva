import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useProducts } from '../context/ProductsContext';
import { Button } from '../components/ui/Button';
import { ArrowLeft, MessageCircle, ShoppingBag, ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import { motion } from 'framer-motion';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { findProductVariants, parseProductVariant, groupProducts } from '../utils/productGrouping';
import { trackProductEvent } from '../utils/popularity';

export function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const handleGoBack = (e) => {
    if (e) e.preventDefault();
    if (location.state?.from) {
      navigate(location.state.from, { state: { restoreScroll: true } });
    } else if (window.history.length > 2) {
      navigate(-1);
    } else {
      const savedQuery = sessionStorage.getItem('lv_shop_filters_query');
      navigate(savedQuery ? `/shop?${savedQuery}` : '/shop', { state: { restoreScroll: true } });
    }
  };
  const [activeTab, setActiveTab] = useState('description');
  const [selectedQty, setSelectedQty] = useState(1);
  const [stockNotice, setStockNotice] = useState('');
  const { addToCart, cartItems, getLiveStock } = useCart();
  const { products, popularityMap } = useProducts();
  const { isAdmin, openAuthModal } = useAuth();

  const product = products.find(p => p.id === id);

  // Registrar vista/clic al abrir el producto (deduplicado por sesión)
  useEffect(() => {
    setStockNotice('');
    setSelectedQty(1);
    if (product?.id && !(product.hidden && !isAdmin)) {
      trackProductEvent(product.id, 'click');
    }
  }, [product?.id, product?.hidden, isAdmin]);

  if (!product || (product.hidden && !isAdmin)) {
    return (
      <div style={{ padding: 'var(--space-16) 0', textAlign: 'center', backgroundColor: 'var(--bg-primary)', minHeight: '100vh' }}>
        <div className="container">
          <h2>Producto no disponible</h2>
          <p style={{ marginBottom: 'var(--space-6)' }}>Este producto no está disponible en este momento en nuestra tienda.</p>
          <Link to="/shop">
            <Button variant="primary">Volver a la tienda</Button>
          </Link>
        </div>
      </div>
    );
  }

  // Variantes de tono para este producto
  const productVariantsInfo = useMemo(() => {
    return findProductVariants(products, id);
  }, [products, id]);

  const { baseName: cleanBaseTitle, toneName: currentToneName } = parseProductVariant(product);
  const hasMultipleVariants = Boolean(productVariantsInfo && productVariantsInfo.variants.length > 1);
  const [hasPickedTone, setHasPickedTone] = useState(Boolean(location.state?.fromToneClick));

  const displayTitle = currentToneName
    ? (hasMultipleVariants
        ? (hasPickedTone ? `${cleanBaseTitle} - ${currentToneName}` : cleanBaseTitle)
        : `${cleanBaseTitle} - ${currentToneName}`)
    : cleanBaseTitle;

  // Descripción unificada para el producto completo (no cambia al seleccionar otro tono)
  const displayDescription = useMemo(() => {
    if (productVariantsInfo?.description) return productVariantsInfo.description;
    const isCustomDesc = (d) => Boolean(d && typeof d === 'string' && !d.includes('de la marca') && d.length > 20);
    if (isCustomDesc(product.description)) return product.description;
    if (productVariantsInfo?.variants) {
      const found = productVariantsInfo.variants.find(v => isCustomDesc(v.description));
      if (found?.description) return found.description;
    }
    return product.description;
  }, [product, productVariantsInfo]);

  // Galería de fotos del producto: idéntica y unificada para todos los tonos del producto
  const allImages = useMemo(() => {
    if (productVariantsInfo?.images && productVariantsInfo.images.length > 0) {
      return productVariantsInfo.images;
    }
    const list = [];
    const isValidImg = (url) => {
      if (!url || typeof url !== 'string') return false;
      // Proteger para que el banner placeholder nunca se cuele como foto de producto
      if (url.includes('banner candy bum')) return false;
      return true;
    };

    if (Array.isArray(product.images) && product.images.length > 0) {
      product.images.forEach(img => {
        if (isValidImg(img) && !list.includes(img)) list.push(img);
      });
    } else if (isValidImg(product.mainImage)) {
      list.push(product.mainImage);
    }
    return list.length > 0 ? list : [isValidImg(product.mainImage) ? product.mainImage : '/img/Logo luna sin fondo.png'];
  }, [product, productVariantsInfo]);

  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [isDescOverflowing, setIsDescOverflowing] = useState(false);
  const descRef = useRef(null);
  const touchStartX = useRef(null);

  // Reiniciar estado de descripción al cambiar de familia de producto y detectar si supera ~3 renglones
  useEffect(() => {
    setIsDescExpanded(false);
  }, [displayDescription]);

  useEffect(() => {
    const checkOverflow = () => {
      const el = descRef.current;
      if (!el) return;
      const computed = window.getComputedStyle(el);
      const fontSize = parseFloat(computed.fontSize) || 14;
      const collapsedPx = fontSize * 1.65 * 3.1;
      setIsDescOverflowing(el.scrollHeight > collapsedPx + 4);
    };
    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [displayDescription]);

  // Mantener el índice de foto y estado de tono sincronizados: al tocar un tono, mostrar su foto específica si tiene toneImage
  useEffect(() => {
    setHasPickedTone(Boolean(location.state?.fromToneClick));
    const preferredImg = (location.state?.fromToneClick && product?.toneImage)
      ? product.toneImage
      : product?.mainImage;
    if (preferredImg && allImages.includes(preferredImg)) {
      setCurrentImgIndex(allImages.indexOf(preferredImg));
    } else if (currentImgIndex >= allImages.length) {
      setCurrentImgIndex(0);
    }
  }, [id, product?.mainImage, product?.toneImage, allImages, location.state?.fromToneClick]);

  const activeImage = allImages[currentImgIndex] || allImages[0] || product.mainImage;
  const hasMultipleImages = allImages.length > 1;

  const handlePrevImg = (e) => {
    if (e) e.stopPropagation();
    setCurrentImgIndex(prev => (prev === 0 ? allImages.length - 1 : prev - 1));
  };

  const handleNextImg = (e) => {
    if (e) e.stopPropagation();
    setCurrentImgIndex(prev => (prev === allImages.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNextImg();
      else handlePrevImg();
    }
    touchStartX.current = null;
  };


  // Productos relacionados: algoritmo de popularidad, priorizando misma categoría y máximo 1 card por producto (sin repetir tonos)
  const relatedProducts = useMemo(() => {
    const siblingIds = productVariantsInfo
      ? new Set(productVariantsInfo.variants.map(v => v.id))
      : new Set([product.id]);
    const currentBase = parseProductVariant(product).baseName.trim().toLowerCase();
    const currentBrand = (product.brand || '').trim().toLowerCase();

    const eligible = products
      .filter(p => {
        if (!p || p.hidden) return false;
        if (siblingIds.has(p.id)) return false;
        if ((Number(p.stock) || 0) <= 0) return false;
        const img = String(p.mainImage || '');
        if (!img || img.includes('Logo') || img.includes('banner candy bum')) return false;
        return true;
      })
      .map(p => ({ ...p }));

    const grouped = groupProducts(eligible).filter(group => {
      const gBase = (group.name || '').trim().toLowerCase();
      const gBrand = (group.brand || '').trim().toLowerCase();
      return !(gBase === currentBase && gBrand === currentBrand);
    });

    const scored = grouped.map(group => {
      const variants = Array.isArray(group.variants) && group.variants.length > 0 ? group.variants : [group];
      const bestVariant = [...variants].sort((a, b) => {
        const sa = Number(popularityMap?.[a.id]) || 0;
        const sb = Number(popularityMap?.[b.id]) || 0;
        if (sb !== sa) return sb - sa;
        return (Number(b.stock) || 0) - (Number(a.stock) || 0);
      })[0] || group.defaultVariant || variants[0] || group;

      const totalScore = variants.reduce((sum, v) => sum + (Number(popularityMap?.[v.id]) || 0), 0);
      const bestsellerBonus = variants.some(v => v.isBestseller) ? 0.5 : 0;
      const sameCategory = group.category === product.category ? 1 : 0;

      return {
        id: bestVariant.id,
        name: group.name || bestVariant.name,
        brand: group.brand || bestVariant.brand,
        price: Number(bestVariant.price) || Number(group.price) || 0,
        mainImage: bestVariant.mainImage || group.mainImage,
        sameCategory,
        score: totalScore + bestsellerBonus,
        stock: Number(group.totalStock ?? bestVariant.stock) || 0
      };
    });

    scored.sort((a, b) => {
      if (b.sameCategory !== a.sameCategory) return b.sameCategory - a.sameCategory;
      if (b.score !== a.score) return b.score - a.score;
      return b.stock - a.stock;
    });

    return scored.slice(0, 4);
  }, [products, product, productVariantsInfo, popularityMap]);

  const phoneNumber = "573218839425"; // Número oficial
  const isToneType = productVariantsInfo?.isTone !== false;
  const toneLabel = isToneType ? 'Tono' : 'Variante';
  const toneSuffix = currentToneName ? ` (${toneLabel}: ${currentToneName})` : '';
  const productUrl = `https://catalogo-luna-viva.vercel.app/product/${encodeURIComponent(product.id)}`;
  const cleanDescRaw = String(displayDescription || '').replace(/\s+/g, ' ').trim();
  const shortRefDesc = cleanDescRaw.length > 180
    ? `${cleanDescRaw.slice(0, 177).trim()}...`
    : cleanDescRaw;
  const priceNum = Number(product.price) || 0;
  const priceText = priceNum > 0 ? `$${priceNum.toLocaleString('es-CO')}` : '';

  const waLines = product.stock <= 0
    ? [
        `¡Hola Luna Viva! Me gustaría consultar cuándo vuelve a estar disponible:`,
        `• *Producto:* ${cleanBaseTitle}${toneSuffix}`,
        product.brand ? `• *Marca:* ${product.brand}` : '',
        `• *SKU:* ${product.sku || product.id}`,
        shortRefDesc ? `• *Referencia:* ${shortRefDesc}` : '',
        productUrl
      ]
    : [
        `¡Hola Luna Viva! Me gustaría comprar este producto:`,
        `• *Producto:* ${cleanBaseTitle}${toneSuffix}`,
        product.brand ? `• *Marca:* ${product.brand}` : '',
        selectedQty > 1 ? `• *Cantidad:* ${selectedQty}` : '',
        priceText ? `• *Precio:* ${priceText}` : '',
        `• *SKU:* ${product.sku || product.id}`,
        shortRefDesc ? `• *Referencia:* ${shortRefDesc}` : '',
        productUrl
      ];
  const waMessage = encodeURIComponent(waLines.filter(Boolean).join('\n'));

  return (
    <div style={{ backgroundColor: 'var(--bg-primary)', minHeight: '100vh', padding: 'var(--space-10) 0' }}>
      <div className="container">

        {product.hidden && (
          <div style={{
            backgroundColor: '#FFF5F5',
            border: '1px solid #FECACA',
            color: '#B91C1C',
            padding: '10px 16px',
            borderRadius: '12px',
            fontSize: '13px',
            fontWeight: '600',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            🚫 Este producto está <strong>OCULTO</strong> en la tienda pública (solo visible para ti como Administradora).
          </div>
        )}

        {/* Botón de retroceso inteligente (mantiene filtros, búsqueda y scroll) */}
        <button
          type="button"
          onClick={handleGoBack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--text-secondary)',
            marginBottom: 'var(--space-8)',
            fontSize: 'var(--text-sm)',
            fontWeight: '500',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0
          }}
          title="Regresar conservando tu búsqueda y filtros"
        >
          <ArrowLeft size={16} /> Volver a la Tienda
        </button>

        {/* Ficha del Producto */}
        <div className="product-detail" style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 'var(--space-8)',
          backgroundColor: 'white',
          borderRadius: 'var(--radius-xl)',
          padding: 'var(--space-6)',
          boxShadow: 'var(--shadow-sm)',
          marginBottom: 'var(--space-16)'
        }}>

          {/* Galería de Fotos Interactiva (Izquierda) */}
          <div className="product-gallery-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="product-image-container"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              style={{
                borderRadius: '16px',
                overflow: 'hidden',
                backgroundColor: 'transparent',
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                border: 'none',
                boxShadow: 'none'
              }}
            >
              <img
                key={activeImage}
                src={activeImage}
                alt={`${product.name} - Foto ${currentImgIndex + 1}`}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  maxHeight: '580px',
                  height: 'auto',
                  objectFit: 'contain',
                  borderRadius: '16px',
                  clipPath: 'inset(0 round 16px)',
                  WebkitClipPath: 'inset(0 round 16px)',
                  display: 'block',
                  transition: 'opacity 0.25s ease'
                }}
                onError={(e) => { e.target.src = '/img/Logo luna sin fondo.png'; }}
              />

              {/* Flechas de Navegación */}
              {hasMultipleImages && (
                <>
                  <button
                    type="button"
                    className="gallery-nav-arrow gallery-prev"
                    onClick={handlePrevImg}
                    aria-label="Foto anterior"
                    title="Foto anterior"
                  >
                    <ChevronLeft size={20} strokeWidth={2.5} />
                  </button>
                  <button
                    type="button"
                    className="gallery-nav-arrow gallery-next"
                    onClick={handleNextImg}
                    aria-label="Foto siguiente"
                    title="Foto siguiente"
                  >
                    <ChevronRight size={20} strokeWidth={2.5} />
                  </button>


                </>
              )}
            </motion.div>

            {/* Tira de Miniaturas (Thumbnails) */}
            {hasMultipleImages && (
              <div
                className="gallery-thumbnails-strip"
                style={{
                  display: 'flex',
                  gap: '8px',
                  overflowX: 'auto',
                  padding: '4px 2px',
                  scrollbarWidth: 'thin'
                }}
              >
                {allImages.map((imgUrl, idx) => {
                  const isActive = idx === currentImgIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentImgIndex(idx)}
                      style={{
                        flex: '0 0 66px',
                        height: '66px',
                        padding: '0',
                        borderRadius: '8px',
                        border: isActive ? '2.5px solid #8A5B66' : '1px solid rgba(0,0,0,0.12)',
                        backgroundColor: 'transparent',
                        cursor: 'pointer',
                        overflow: 'hidden',
                        transition: 'all 0.2s ease',
                        transform: isActive ? 'scale(1.04)' : 'scale(1)',
                        boxShadow: isActive ? '0 2px 8px rgba(138,91,102,0.25)' : 'none'
                      }}
                      title={`Ver foto ${idx + 1}`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Miniatura ${idx + 1}`}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block'
                        }}
                        onError={(e) => { e.target.src = '/img/Logo luna sin fondo.png'; }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Información (Derecha) */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            {/* Banner de acceso de administración rápida si ya está autenticada */}
            {isAdmin && (
              <div style={{
                backgroundColor: '#FFF0F5',
                border: '1px solid #EAA3C7',
                borderRadius: '10px',
                padding: '10px 14px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '16px' }}>👑</span>
                  <span style={{ fontSize: '13px', fontWeight: '600', color: '#8A5B66' }}>Modo Administradora</span>
                </div>
                <Link
                  to={`/admin?edit=${product.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#FEDDE6',
                    color: '#1A1A1A',
                    fontWeight: '700',
                    fontSize: '12px',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    textDecoration: 'none',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
                  }}
                >
                  ✏️ Editar este producto
                </Link>
              </div>
            )}
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 'var(--space-2)' }}>
              {product.brand}
            </span>
            <h1 className="product-title" style={{ fontSize: 'var(--text-4xl)', color: 'var(--text-primary)', marginBottom: 'var(--space-2)', lineHeight: 1.2 }}>
              {displayTitle}
            </h1>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
              SKU: {product.sku}
            </p>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: 'var(--space-6)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 'var(--text-3xl)', fontWeight: '700', color: product.stock <= 0 ? 'var(--text-secondary)' : 'var(--text-primary)', textDecoration: product.stock <= 0 ? 'line-through' : 'none' }}>
                {product.price ? `$ ${product.price.toLocaleString('es-CO')}` : '[PRECIO POR DEFINIR]'}
              </span>
              {product.stock <= 0 ? (
                <span style={{
                  backgroundColor: '#fee2e2',
                  color: '#991b1b',
                  padding: '4px 12px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: '700',
                  fontSize: 'var(--text-xs)',
                  letterSpacing: '0.04em'
                }}>
                  🔴 AGOTADO
                </span>
              ) : null}
            </div>

            {/* Selector de Tonos en Ficha de Producto */}
            {productVariantsInfo && productVariantsInfo.variants.length > 1 && (
              <div style={{
                marginBottom: 'var(--space-6)',
                backgroundColor: '#FFF5F8',
                padding: '14px 16px',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid #F3E5EB'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-primary)' }}>
                    {productVariantsInfo?.variantLabel || (productVariantsInfo?.isTone !== false ? 'Tono seleccionado:' : 'Variante / Extracto:')} <strong style={{ color: '#8A5B66' }}>{currentToneName || 'Original'}</strong>
                  </label>
                  <span style={{ fontSize: '11px', color: '#888' }}>
                    {productVariantsInfo.variants.filter(v => (v.stock || 0) > 0).length} de {productVariantsInfo.variants.length} disponibles
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {productVariantsInfo.variants.map((v) => {
                    const isSelected = v.id === product.id;
                    const isOut = (Number(v.stock) || 0) <= 0;
                    return (
                      <Link
                        key={v.id}
                        to={`/product/${v.id}`}
                        state={{ from: location.state?.from, fromToneClick: true }}
                        onClick={() => {
                          setHasPickedTone(true);
                          if (v.toneImage && allImages.includes(v.toneImage)) {
                            setCurrentImgIndex(allImages.indexOf(v.toneImage));
                          }
                        }}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: isSelected ? '700' : '500',
                          border: isSelected ? '2px solid #8A5B66' : '1px solid #E5E0E2',
                          backgroundColor: isSelected ? '#8A5B66' : isOut ? '#F5F5F5' : '#FFFFFF',
                          color: isSelected ? '#FFFFFF' : isOut ? '#999999' : '#444444',
                          textDecoration: isOut && !isSelected ? 'line-through' : 'none',
                          opacity: isOut && !isSelected ? 0.65 : 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {v.toneName}
                        {isOut && <span style={{ fontSize: '9px', color: isSelected ? '#FFF' : '#C00' }}>(Agotado)</span>}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Selector de Cantidad (solo si hay stock) */}
            {product.stock > 0 && (() => {
              const liveStock = getLiveStock(product.id, product.stock);
              const existingInCart = cartItems.find(item => item.id === product.id);
              const inCartQty = existingInCart ? (Number(existingInCart.quantity) || 0) : 0;
              const atQtyCap = selectedQty >= liveStock;

              const handleDecreaseQty = () => {
                setStockNotice('');
                setSelectedQty(prev => Math.max(1, prev - 1));
              };

              const handleIncreaseQty = () => {
                if (selectedQty + 1 > liveStock) {
                  setStockNotice(
                    liveStock === 1
                      ? 'Debido a la disponibilidad, solo hay 1 artículo disponible.'
                      : `Debido a la disponibilidad, solo hay ${liveStock} artículos disponibles.`
                  );
                  return;
                }
                if (inCartQty + selectedQty + 1 > liveStock) {
                  const canAdd = Math.max(0, liveStock - inCartQty);
                  setStockNotice(
                    canAdd === 0
                      ? (liveStock === 1
                          ? 'Debido a la disponibilidad, solo hay 1 artículo disponible y ya lo tienes en tu carrito.'
                          : `Debido a la disponibilidad, solo hay ${liveStock} artículos disponibles y ya los tienes en tu carrito.`)
                      : (canAdd === 1
                          ? 'Debido a la disponibilidad, solo puedes agregar 1 artículo más.'
                          : `Debido a la disponibilidad, solo puedes agregar ${canAdd} artículos más.`)
                  );
                } else {
                  setStockNotice('');
                }
                setSelectedQty(prev => Math.min(liveStock, prev + 1));
              };

              return (
                <div style={{ marginBottom: '16px' }}>
                  <span style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: '700',
                    color: '#9C7B74',
                    marginBottom: '6px'
                  }}>
                    Cantidad
                  </span>
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '136px',
                    height: '44px',
                    padding: '0 6px',
                    borderRadius: '9999px',
                    border: '1.5px solid #BFA19A',
                    backgroundColor: '#FFFFFF'
                  }}>
                    <button
                      type="button"
                      onClick={handleDecreaseQty}
                      aria-label="Disminuir cantidad"
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        border: 'none',
                        backgroundColor: 'transparent',
                        color: selectedQty <= 1 ? '#CBB6B0' : '#8D6A5A',
                        fontSize: '18px',
                        fontWeight: '500',
                        cursor: selectedQty <= 1 ? 'default' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      −
                    </button>
                    <span style={{
                      fontSize: '15px',
                      fontWeight: '500',
                      color: '#8D6A5A',
                      minWidth: '24px',
                      textAlign: 'center',
                      userSelect: 'none'
                    }}>
                      {selectedQty}
                    </span>
                    <button
                      type="button"
                      onClick={handleIncreaseQty}
                      aria-label="Aumentar cantidad"
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        border: 'none',
                        backgroundColor: 'transparent',
                        color: atQtyCap ? '#CBB6B0' : '#8D6A5A',
                        fontSize: '18px',
                        fontWeight: '500',
                        cursor: atQtyCap ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Aviso de disponibilidad cuando alcanza el límite de stock */}
            {stockNotice && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '12px'
              }}>
                <span style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  backgroundColor: '#EF4444',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  fontWeight: '800',
                  flexShrink: 0,
                  lineHeight: 1
                }}>
                  !
                </span>
                <span style={{
                  color: '#8D6A5A',
                  fontSize: '13.5px',
                  fontWeight: '600',
                  lineHeight: 1.35
                }}>
                  {stockNotice}
                </span>
              </div>
            )}

            {/* CTAs */}
            <div className="product-ctas" style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap', marginBottom: 'var(--space-6)' }}>
              <Button
                variant="outline"
                size="lg"
                disabled={product.stock <= 0}
                onClick={() => {
                  if (product.stock > 0) {
                    const res = addToCart(product, selectedQty);
                    if (res?.ok) {
                      trackProductEvent(product.id, 'cart_add');
                    }
                    if (res?.limited && res?.message) {
                      setStockNotice(res.message);
                    } else {
                      setStockNotice('');
                    }
                  }
                }}
                style={{
                  flexGrow: 1,
                  display: 'flex',
                  gap: '8px',
                  opacity: product.stock <= 0 ? 0.45 : 1,
                  cursor: product.stock <= 0 ? 'not-allowed' : 'pointer'
                }}
              >
                <ShoppingBag size={20} /> {product.stock <= 0 ? 'Agotado' : 'Añadir a la Bolsa'}
              </Button>
              {product.stock > 0 && (
                <a
                  href={`https://wa.me/${phoneNumber}?text=${waMessage}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackProductEvent(product.id, 'purchase')}
                  style={{ flexGrow: 1 }}
                >
                  <Button variant="primary" size="lg" fullWidth style={{
                    display: 'flex',
                    gap: '8px'
                  }}>
                    <MessageCircle size={20} /> Comprar por WhatsApp
                  </Button>
                </a>
              )}
            </div>

            {/* Descripción del Producto */}
            <div style={{ marginBottom: 'var(--space-4)' }}>
              <div style={{ borderBottom: '1px solid var(--rosa-suave)', marginBottom: 'var(--space-3)', paddingBottom: 'var(--space-2)' }}>
                <span
                  style={{
                    borderBottom: '2px solid var(--accent)',
                    fontWeight: '600',
                    color: 'var(--text-primary)',
                    fontSize: 'var(--text-sm)',
                    paddingBottom: 'var(--space-2)',
                    display: 'inline-block'
                  }}
                >
                  Descripción
                </span>
              </div>

              <div style={{ position: 'relative' }}>
                <div
                  ref={descRef}
                  style={{
                    fontSize: 'var(--text-sm)',
                    color: 'var(--text-primary)',
                    opacity: 0.9,
                    lineHeight: 1.65,
                    whiteSpace: 'pre-line',
                    maxHeight: (!isDescExpanded && isDescOverflowing) ? '5.15em' : 'none',
                    overflow: 'hidden'
                  }}
                >
                  <p style={{ margin: 0 }}>{displayDescription}</p>
                </div>

                {!isDescExpanded && isDescOverflowing && (
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 0,
                      height: '2.7em',
                      background: 'linear-gradient(to bottom, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.8) 60%, #ffffff 100%)',
                      pointerEvents: 'none'
                    }}
                  />
                )}
              </div>

              {isDescOverflowing && (
                <button
                  type="button"
                  onClick={() => setIsDescExpanded(prev => !prev)}
                  style={{
                    marginTop: '6px',
                    padding: 0,
                    background: 'none',
                    border: 'none',
                    color: '#C86D8E',
                    fontWeight: '600',
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {isDescExpanded ? (
                    <>Leer menos <ChevronUp size={15} /></>
                  ) : (
                    <>Leer más <ChevronDown size={15} /></>
                  )}
                </button>
              )}
            </div>

          </div>
        </div>

        {/* Productos Relacionados */}
        {relatedProducts.length > 0 && (
          <div>
            <h2 style={{ fontSize: 'var(--text-3xl)', color: 'var(--text-primary)', marginBottom: 'var(--space-8)', textAlign: 'center' }}>
              También te puede gustar
            </h2>
            <div className="related-grid" style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              gap: 'var(--space-6)'
            }}>
              {relatedProducts.map((p) => (
                <div
                  key={p.id}
                  className="related-card"
                  onClick={() => {
                    trackProductEvent(p.id, 'click');
                    navigate(`/product/${p.id}`);
                  }}
                  style={{
                    backgroundColor: 'white',
                    borderRadius: 'var(--radius-lg)',
                    overflow: 'hidden',
                    boxShadow: 'var(--shadow-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    cursor: 'pointer'
                  }}
                >
                  <div className="related-card-img" style={{ height: '200px', overflow: 'hidden', backgroundColor: '#FFF5F8' }}>
                    <img
                      src={p.mainImage}
                      alt={p.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                  <div className="related-card-body" style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                    <span className="related-card-brand" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{p.brand}</span>
                    <h3 className="related-card-title" style={{ fontSize: 'var(--text-base)', margin: 'var(--space-1) 0 var(--space-2)' }}>{p.name}</h3>
                    <div className="related-card-footer" style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <span className="related-card-price" style={{ fontWeight: '600' }}>{p.price ? `$ ${p.price.toLocaleString('es-CO')}` : '[PRECIO]'}</span>
                      <Button className="related-card-btn" variant="secondary" size="sm">Ver</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      <style>{`
        /* Flechas de navegación circulares en la página de producto (segunda foto) */
        .gallery-nav-arrow {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: #E5E7EB;
          color: #1F2937;
          border: none;
          display: flex !important;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.16);
          transition: all 0.2s ease;
          opacity: 0.92;
          z-index: 10;
        }
        .gallery-nav-arrow:hover {
          background: #D1D5DB;
          color: #111827;
          opacity: 1;
          transform: translateY(-50%) scale(1.08);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.22);
        }
        .gallery-prev { left: 14px; }
        .gallery-next { right: 14px; }

        .gallery-thumbnails-strip::-webkit-scrollbar {
          height: 6px;
        }
        .gallery-thumbnails-strip::-webkit-scrollbar-thumb {
          background: #e2c0ce;
          border-radius: 4px;
        }

        .product-image-container img {
          border-radius: 16px !important;
          clip-path: inset(0 round 16px) !important;
          -webkit-clip-path: inset(0 round 16px) !important;
        }

        @media (max-width: 768px) {
          .product-detail {
            grid-template-columns: 1fr !important;
            padding: var(--space-4) !important;
          }
          .product-image-container {
            height: auto !important;
          }
          .product-image-container img {
            max-height: 480px !important;
            border-radius: 14px !important;
            clip-path: inset(0 round 14px) !important;
            -webkit-clip-path: inset(0 round 14px) !important;
          }
          .product-title {
            font-size: var(--text-2xl) !important;
          }
          .gallery-nav-arrow {
            width: 32px !important;
            height: 32px !important;
          }
          .gallery-prev { left: 8px !important; }
          .gallery-next { right: 8px !important; }
          .product-ctas {
            flex-direction: column !important;
          }
          .related-grid {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 10px !important;
          }
          .related-card-img {
            height: 140px !important;
          }
          .related-card-body {
            padding: 10px 8px !important;
          }
          .related-card-brand {
            font-size: 10px !important;
          }
          .related-card-title {
            font-size: 13px !important;
            line-height: 1.3 !important;
            height: 34px !important;
            overflow: hidden !important;
            display: -webkit-box !important;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            margin: 2px 0 6px !important;
          }
          .related-card-price {
            font-size: 13.5px !important;
            white-space: nowrap;
          }
          .related-card-btn {
            padding: 4px 10px !important;
            font-size: 11.5px !important;
            min-height: unset !important;
          }
        }
      `}</style>
    </div>
  );
}

import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { useProducts } from '../../context/ProductsContext';
import { useCart } from '../../context/CartContext';
import { groupProducts, isProductRecentlyAdded, parseAddedAtMs } from '../../utils/productGrouping';
import { trackProductEvent } from '../../utils/popularity';

export function NewArrivalsSection() {
  const navigate = useNavigate();
  const { products: allProducts } = useProducts();
  const { addToCart, setIsCartOpen } = useCart();
  const trackRef = useRef(null);
  const [addedId, setAddedId] = useState(null);

  // Cero consumo extra de Supabase: filtra productos recientes directamente desde el estado en memoria (addedAt)
  const { items, hasWeeklyItems } = useMemo(() => {
    const eligible = allProducts.filter(p => {
      if (!p || p.hidden) return false;
      if ((Number(p.stock) || 0) <= 0) return false;
      if (!p.addedAt) return false;
      const img = String(p.mainImage || '');
      if (!img || img.includes('Logo') || img.includes('banner candy bum')) return false;
      return true;
    });

    const grouped = groupProducts(eligible);
    const nowMs = Date.now();

    const extractIdNum = (idStr) => {
      const m = String(idStr || '').match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    };

    grouped.sort((a, b) => {
      const ta = parseAddedAtMs(a.addedAt);
      const tb = parseAddedAtMs(b.addedAt);
      if (tb !== ta) return tb - ta;
      return extractIdNum(b.id) - extractIdNum(a.id);
    });

    const weeklyOnly = grouped.filter(g => isProductRecentlyAdded(g, nowMs));
    const list = weeklyOnly.length > 0 ? weeklyOnly : grouped.slice(0, 12);

    return {
      items: list,
      hasWeeklyItems: weeklyOnly.length > 0
    };
  }, [allProducts]);

  if (!items || items.length === 0) return null;

  const handleOpenProduct = (productId) => {
    trackProductEvent(productId, 'click');
    try {
      const y = Math.max(window.scrollY || 0, document.documentElement?.scrollTop || 0);
      if (y > 0) {
        sessionStorage.setItem('lv_home_scroll', String(Math.round(y)));
      }
    } catch (e) { }
    navigate(`/product/${productId}`, { state: { from: '/' } });
  };

  const handleQuickAdd = (e, group) => {
    e.stopPropagation();
    const targetVariant = group.defaultVariant || group.variants?.[0] || group;
    if (group.hasMultipleTones) {
      handleOpenProduct(targetVariant.id);
      return;
    }
    const res = addToCart(targetVariant, 1);
    if (res?.ok !== false) {
      setAddedId(group.groupKey || targetVariant.id);
      setIsCartOpen(true);
      setTimeout(() => setAddedId(null), 1500);
    }
  };

  const scrollByAmount = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section className="new-arrivals-section">
      {/* Detalle superior de corazones y línea punteada sutil */}
      <div className="new-arrivals-divider" aria-hidden="true">
        <div className="new-arrivals-hearts">
          <span style={{ fontSize: '13px', opacity: 0.7 }}>💗</span>
          <span style={{ fontSize: '19px' }}>💖</span>
          <span style={{ fontSize: '13px', opacity: 0.7 }}>💗</span>
        </div>
        <div className="new-arrivals-dots" />
      </div>

      <div className="container" style={{ position: 'relative' }}>
        <div className="new-arrivals-header">
          <h2 className="new-arrivals-title">
            {hasWeeklyItems ? 'Lo Nuevo de la Semana' : 'Recién Llegados'}
          </h2>
          <p className="new-arrivals-subtitle">
            {hasWeeklyItems
              ? 'Novedades que acaban de llegar a Luna Viva esta semana'
              : 'Últimos lanzamientos disponibles en nuestra boutique'}
          </p>
        </div>

        <div className="new-arrivals-carousel-wrap">
          <button
            type="button"
            className="new-arrivals-nav-btn new-arrivals-nav-prev"
            onClick={() => scrollByAmount(-1)}
            aria-label="Ver anteriores"
          >
            <ChevronLeft size={20} />
          </button>

          <div className="new-arrivals-track" ref={trackRef}>
            {items.map((group) => {
              const targetVariant = group.defaultVariant || group.variants?.[0] || group;
              const isWeeklyNew = isProductRecentlyAdded(group);
              const price = Number(targetVariant.price) || Number(group.price) || 0;
              const cardKey = group.groupKey || targetVariant.id;
              const isJustAdded = addedId === cardKey;

              return (
                <article
                  key={cardKey}
                  className="new-arrival-card"
                  onClick={() => handleOpenProduct(targetVariant.id)}
                >
                  <div className="new-arrival-img-box">
                    <div
                      className="new-arrival-img"
                      style={{ backgroundImage: `url("${group.mainImage}")` }}
                    />
                    {isWeeklyNew && (
                      <span className="new-arrival-badge">NUEVO</span>
                    )}
                  </div>

                  <div className="new-arrival-body">
                    <span className="new-arrival-brand">{group.brand}</span>
                    <h3 className="new-arrival-name">{group.name}</h3>
                    <span className="new-arrival-price">
                      {price ? `$ ${price.toLocaleString('es-CO')}` : 'Próximamente'}
                    </span>

                    <button
                      type="button"
                      className={`new-arrival-btn ${isJustAdded ? 'is-added' : ''}`}
                      onClick={(e) => handleQuickAdd(e, group)}
                    >
                      <ShoppingBag size={14} />
                      <span>
                        {isJustAdded
                          ? '¡En tu bolsa!'
                          : group.hasMultipleTones
                            ? 'Elegir tono'
                            : 'Agregar al carrito'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <button
            type="button"
            className="new-arrivals-nav-btn new-arrivals-nav-next"
            onClick={() => scrollByAmount(1)}
            aria-label="Ver siguientes"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="new-arrivals-footer">
          <button
            type="button"
            className="new-arrivals-view-all-btn"
            onClick={() => {
              try {
                const y = Math.max(window.scrollY || 0, document.documentElement?.scrollTop || 0);
                if (y > 0) sessionStorage.setItem('lv_home_scroll', String(Math.round(y)));
              } catch (e) {}
              navigate('/shop?category=Nuevos');
            }}
          >
            <span>Ver todo</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <style>{`
        .new-arrivals-section {
          background: linear-gradient(180deg, #fffafd 0%, #fff4f8 55%, #ffffff 100%);
          padding: var(--space-8) 0 var(--space-12);
          padding: var(--space-12) 0;
          position: relative;
        }
        .new-arrivals-divider {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-bottom: var(--space-6);
        }
        .new-arrivals-hearts {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 10px;
          line-height: 1;
        }
        .new-arrivals-dots {
          width: 100%;
          max-width: 1120px;
          height: 2px;
          background-image: radial-gradient(circle, #f3bfd4 1.5px, transparent 1.5px);
          background-size: 12px 3px;
          background-repeat: repeat-x;
        }
        .new-arrivals-header {
          text-align: center;
          margin-bottom: var(--space-6);
        }
        .new-arrivals-title {
          font-family: var(--font-heading);
          font-size: var(--text-3xl);
          color: #d66898;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin: 0 0 4px 0;
          font-weight: 700;
        }
        .new-arrivals-subtitle {
          font-size: var(--text-sm);
          color: var(--text-secondary);
          margin: 0;
        }
        .new-arrivals-carousel-wrap {
          position: relative;
        }
        .new-arrivals-track {
          display: flex;
          gap: 16px;
          overflow-x: auto;
          scroll-snap-type: x mandatory;
          scroll-behavior: smooth;
          padding: 6px 4px 14px;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .new-arrivals-track::-webkit-scrollbar {
          display: none;
        }
        .new-arrival-card {
          flex: 0 0 228px;
          scroll-snap-align: start;
          background-color: #ffffff;
          border-radius: 16px;
          border: 1px solid #f9e0eb;
          box-shadow: 0 4px 14px rgba(59, 53, 55, 0.05);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          cursor: pointer;
          transition: transform 0.25s ease, box-shadow 0.25s ease;
        }
        .new-arrival-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 24px rgba(214, 104, 152, 0.14);
        }
        .new-arrival-img-box {
          position: relative;
          height: 210px;
          width: 100%;
          overflow: hidden;
          background-color: #fff8fb;
        }
        .new-arrival-img {
          width: 100%;
          height: 100%;
          background-size: cover;
          background-position: center;
          transition: transform 0.35s ease;
        }
        .new-arrival-card:hover .new-arrival-img {
          transform: scale(1.04);
        }
        .new-arrival-badge {
          position: absolute;
          top: 10px;
          left: 10px;
          background: linear-gradient(135deg, #ec4899 0%, #db2777 100%);
          color: #ffffff;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.07em;
          padding: 3px 9px;
          border-radius: 9999px;
          box-shadow: 0 2px 6px rgba(219, 39, 119, 0.28);
          z-index: 2;
        }
        .new-arrival-body {
          padding: 12px 12px 14px;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          flex: 1;
          gap: 5px;
        }
        .new-arrival-brand {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-secondary);
        }
        .new-arrival-name {
          font-family: var(--font-heading);
          font-size: var(--text-lg);
          font-weight: 600;
          color: var(--text-primary);
          margin: 0;
          line-height: 1.3;
          min-height: 46px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .new-arrival-price {
          font-size: var(--text-lg);
          font-weight: 600;
          color: var(--text-primary);
          margin: 2px 0 6px;
        }
        .new-arrival-btn {
          margin-top: auto;
          width: 100%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 8px 12px;
          border-radius: 9999px;
          border: none;
          background-color: #f9d9e7;
          color: #7a294d;
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 0.03em;
          text-transform: uppercase;
          cursor: pointer;
          transition: background-color 0.2s ease, color 0.2s ease, transform 0.15s ease;
        }
        .new-arrival-btn:hover {
          background-color: #e95d96;
          color: #ffffff;
        }
        .new-arrival-btn.is-added {
          background-color: #16a34a;
          color: #ffffff;
        }
        .new-arrivals-nav-btn {
          position: absolute;
          top: 44%;
          transform: translateY(-50%);
          width: 38px;
          height: 38px;
          border-radius: 9999px;
          border: 1px solid #f4cadb;
          background: rgba(255, 255, 255, 0.94);
          color: #c24b7f;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
          z-index: 5;
          transition: all 0.2s ease;
        }
        .new-arrivals-nav-btn:hover {
          background: #e95d96;
          color: #ffffff;
          border-color: #e95d96;
        }
        .new-arrivals-nav-prev {
          left: -14px;
        }
        .new-arrivals-nav-next {
          right: -14px;
        }
        .new-arrivals-footer {
          text-align: center;
          margin-top: var(--space-5);
        }
        .new-arrivals-view-all-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 8px 22px;
          border-radius: 9999px;
          border: 1px solid #ecc6d7;
          background-color: rgba(255, 255, 255, 0.85);
          color: #9e4b71;
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.04em;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .new-arrivals-view-all-btn:hover {
          background-color: #f9d9e7;
          border-color: #e49cba;
          color: #7a294d;
        }
        @media (max-width: 768px) {
          .new-arrivals-section {
            padding: var(--space-6) 0 var(--space-8);
          }
          .new-arrivals-title {
            font-size: 23px;
          }
          .new-arrivals-nav-btn {
            display: none;
          }
          .new-arrival-card {
            flex: 0 0 162px;
            border-radius: 14px;
          }
          .new-arrival-img-box {
            height: 150px;
          }
          .new-arrival-body {
            padding: 9px 8px 11px;
          }
          .new-arrival-name {
            font-size: 14.5px;
            min-height: 38px;
          }
          .new-arrival-price {
            font-size: 14.5px;
          }
          .new-arrival-btn {
            padding: 7px 8px;
            font-size: 10.5px;
          }
        }
      `}</style>
    </section>
  );
}

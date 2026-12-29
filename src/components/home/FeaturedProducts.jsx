import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { useProducts } from '../../context/ProductsContext';
import { groupProducts } from '../../utils/productGrouping';
import { trackProductEvent } from '../../utils/popularity';

export function FeaturedProducts() {
  const navigate = useNavigate();
  const { products: allProducts, popularityMap } = useProducts();

  // Algoritmo de Favoritos: combina ventas/clics/carrito globales, stock real y diversidad (máx 1 card por línea de producto)
  const products = useMemo(() => {
    const eligible = allProducts.filter(p => {
      if (!p || p.hidden) return false;
      if ((Number(p.stock) || 0) <= 0) return false;
      const img = String(p.mainImage || '');
      if (!img || img.includes('Logo') || img.includes('banner candy bum')) return false;
      return true;
    });

    const grouped = groupProducts(eligible);

    const scored = grouped.map(group => {
      const variants = Array.isArray(group.variants) && group.variants.length > 0 ? group.variants : [group];
      const availableVariants = variants.filter(v => (Number(v.stock) || 0) > 0);
      const bestVariant = [...availableVariants].sort((a, b) => {
        const sa = Number(popularityMap?.[a.id]) || 0;
        const sb = Number(popularityMap?.[b.id]) || 0;
        if (sb !== sa) return sb - sa;
        return (Number(b.stock) || 0) - (Number(a.stock) || 0);
      })[0] || group.defaultVariant || variants[0] || group;

      const totalScore = variants.reduce((sum, v) => sum + (Number(popularityMap?.[v.id]) || 0), 0);
      const bestsellerBonus = variants.some(v => v.isBestseller) ? 0.5 : 0;

      return {
        id: bestVariant.id,
        name: group.name || bestVariant.name,
        brand: group.brand || bestVariant.brand,
        price: Number(bestVariant.price) || Number(group.price) || 0,
        mainImage: bestVariant.mainImage || group.mainImage,
        score: totalScore + bestsellerBonus,
        stock: Number(group.totalStock ?? bestVariant.stock) || 0
      };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.stock - a.stock;
    });

    return scored.slice(0, 4);
  }, [allProducts, popularityMap]);

  const handleOpenProduct = (productId) => {
    trackProductEvent(productId, 'click');
    try {
      const y = Math.max(window.scrollY || 0, document.documentElement?.scrollTop || 0);
      if (y > 0) {
        sessionStorage.setItem('lv_home_scroll', String(Math.round(y)));
      }
    } catch (e) {}
    navigate(`/product/${productId}`, { state: { from: '/' } });
  };

  return (
    <section style={{ padding: 'var(--space-16) 0', backgroundColor: 'var(--rosa-suave)' }}>
      <div className="container">
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-10)' }}>
          <h2 style={{
            fontFamily: 'var(--font-body)',
            fontSize: 'clamp(1.5rem, 3vw, 2.05rem)',
            fontWeight: 700,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            color: 'var(--text-primary)',
            marginBottom: '6px'
          }}>Favoritos de Luna</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Los productos más amados por nuestra comunidad</p>
        </div>

        <div className="featured-products-grid" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
          gap: 'var(--space-6)'
        }}>
          {products.map((p, i) => (
            <motion.div
              key={p.id}
              onClick={() => handleOpenProduct(p.id)}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              style={{
                backgroundColor: 'white',
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                boxShadow: 'var(--shadow-sm)',
                cursor: 'pointer'
              }}
            >
              <div className="featured-card-img" style={{
                height: '250px',
                backgroundImage: `url("${p.mainImage}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }} />
              <div className="featured-card-body" style={{ padding: 'var(--space-4)' }}>
                <span className="featured-card-brand" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{p.brand}</span>
                <h3 className="featured-card-title" style={{ fontSize: 'var(--text-lg)', margin: 'var(--space-1) 0 var(--space-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span className="featured-card-price" style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{p.price ? `$${p.price.toLocaleString()}` : 'Próximamente'}</span>
                  <Button className="featured-card-btn" variant="secondary" size="sm" onClick={(e) => { e.stopPropagation(); handleOpenProduct(p.id); }}>Ver más</Button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <div style={{ textAlign: 'center', marginTop: 'var(--space-10)' }}>
          <Button variant="outline" size="lg" onClick={() => navigate('/shop')}>Ver todo el catálogo</Button>
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .featured-products-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 10px !important;
          }
          .featured-card-img {
            height: 145px !important;
          }
          .featured-card-body {
            padding: 10px 8px !important;
          }
          .featured-card-brand {
            font-size: 10px !important;
          }
          .featured-card-title {
            font-size: 13px !important;
            margin: 2px 0 6px !important;
          }
          .featured-card-price {
            font-size: 13.5px !important;
          }
          .featured-card-btn {
            padding: 4px 8px !important;
            font-size: 11px !important;
            min-height: unset !important;
          }
        }
      `}</style>
    </section>
  );
}

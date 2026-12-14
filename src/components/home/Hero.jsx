import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

const banners = [
  {
    src: '/img/banner-luna-viva-desktop.webp',
    mobileSrc: '/img/banner-luna-viva-mobile.webp',
    alt: 'Luna Viva Beauty - El lugar donde tu belleza resplandece',
    cta: { label: 'Ver más' },
  },
  { src: '/img/banner-chocolate-rosado-lluvia.webp', alt: 'Suavidad y Reparación Extrema - Chocolate Rosado' },
  { src: '/img/banner candy bum.png', alt: 'Dulzura que envuelve tu piel - Candy Bum' },
];

export function Hero() {
  const [current, setCurrent] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleViewCatalog = () => {
    try {
      sessionStorage.removeItem('lv_shop_filters');
      sessionStorage.removeItem('lv_shop_filters_query');
      sessionStorage.removeItem('lv_shop_scroll');
    } catch (e) {}
    navigate('/shop?category=Todas&brand=Todas');
  };

  const currentBanner = banners[current];

  return (
    <section style={{ position: 'relative', width: '100%', overflow: 'hidden' }}>
      {/* Image container using grid to stack without forced aspect ratios */}
      <div style={{ display: 'grid', width: '100%' }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
            style={{
              gridArea: '1 / 1 / 2 / 2',
              position: 'relative',
              width: '100%'
            }}
          >
            <picture style={{ display: 'block', width: '100%' }}>
              {currentBanner.mobileSrc && (
                <source media="(max-width: 768px)" srcSet={currentBanner.mobileSrc} />
              )}
              <img
                src={currentBanner.src}
                alt={currentBanner.alt}
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  imageRendering: 'high-quality'
                }}
              />
            </picture>

            {currentBanner.cta && (
              <div className="hero-cta-wrapper">
                <motion.button
                  type="button"
                  onClick={handleViewCatalog}
                  className="hero-cta-btn"
                  whileHover={{ scale: 1.04, backgroundColor: '#5E041F' }}
                  whileTap={{ scale: 0.97 }}
                >
                  {currentBanner.cta.label}
                </motion.button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Dots indicator */}
      <div style={{
        position: 'absolute',
        bottom: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: '10px',
        zIndex: 10
      }}>
        {banners.map((banner, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`Ver banner ${idx + 1}: ${banner.alt}`}
            onClick={() => setCurrent(idx)}
            style={{
              width: current === idx ? '28px' : '10px',
              height: '10px',
              borderRadius: '5px',
              backgroundColor: current === idx ? '#EAA3C7' : 'rgba(255,255,255,0.6)',
              border: 'none',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              padding: 0
            }}
          />
        ))}
      </div>

      <style>{`
        .hero-cta-wrapper {
          position: absolute;
          top: 76.5%;
          left: 4.3%;
          z-index: 12;
        }
        .hero-cta-btn {
          background-color: #780528;
          color: #FFFFFF;
          border: none;
          border-radius: 9999px;
          font-family: var(--font-body);
          font-weight: 500;
          font-size: clamp(11px, 1.35vw, 19px);
          line-height: 1.2;
          padding: 0.55em 1.75em;
          cursor: pointer;
          white-space: nowrap;
          box-shadow: 0 4px 12px rgba(120, 5, 40, 0.25);
          transition: background-color 0.2s ease, box-shadow 0.2s ease;
        }
        @media (max-width: 768px) {
          .hero-cta-wrapper {
            top: 45.8%;
            left: 50%;
            transform: translateX(-50%);
          }
          .hero-cta-btn {
            font-size: clamp(12px, 3.4vw, 16px);
            padding: 0.52em 1.8em;
          }
        }
      `}</style>
    </section>
  );
}

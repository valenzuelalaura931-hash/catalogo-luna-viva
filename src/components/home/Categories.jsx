import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function Categories() {
  const navigate = useNavigate();

  const categories = [
    {
      name: 'Maquillaje',
      img: '/img/cat-maquillaje.webp',
      desc: 'Resalta tu belleza',
      featured: true,
      objectPosition: 'right center',
    },
    {
      name: 'Skincare',
      img: '/img/cat-skincare.webp',
      desc: 'Cuida tu piel',
      objectPosition: '60% 20%',
    },
    {
      name: 'Capilar',
      img: '/img/cat-capilar.webp',
      desc: 'Cabello radiante',
      objectPosition: '65% 25%',
    },
    {
      name: 'Accesorios',
      img: '/img/cat-accesorios.webp',
      desc: 'Tus aliados diarios',
      objectPosition: '65% 20%',
    },
    {
      name: 'Corporal',
      img: '/img/cat-corporal.webp',
      desc: 'Cuida tu cuerpo',
      objectPosition: '65% 25%',
    },
  ];

  const handleCategoryClick = (catName) => {
    try {
      sessionStorage.removeItem('lv_shop_scroll');
    } catch (e) {}
    navigate(`/shop?category=${encodeURIComponent(catName)}`);
  };

  return (
    <section className="categories-section" style={{ padding: 'var(--space-12) 0', backgroundColor: 'var(--bg-primary)' }}>
      <div className="container">
        <div className="categories-header" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          marginBottom: 'var(--space-8)',
          textAlign: 'center',
        }}>
          <h2 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: 'clamp(1.75rem, 4vw, 2.5rem)',
            fontWeight: '700',
            color: '#4E0F24',
            margin: 0,
            letterSpacing: '-0.01em',
          }}>
            Compra por categoría
          </h2>
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            style={{ flexShrink: 0 }}
          >
            <path
              d="M15.5 3.5C10.8 4.4 7.5 8.8 8.4 13.5C9.2 17.7 12.9 20.6 17.1 20.5C15.2 21.4 13 21.7 10.7 21.2C6 20.2 3 15.6 4 10.9C4.9 6.7 8.4 3.7 12.6 3.5C13.6 3.4 14.6 3.4 15.5 3.5Z"
              fill="#D4A64A"
            />
            <circle cx="17.5" cy="9" r="1.2" fill="#E3BE6E" />
            <circle cx="15" cy="13.5" r="0.9" fill="#E3BE6E" />
          </svg>
        </div>

        <div className="categories-bento-grid">
          {categories.map((cat, i) => (
            <motion.div
              key={cat.name}
              role="button"
              tabIndex={0}
              onClick={() => handleCategoryClick(cat.name)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCategoryClick(cat.name);
                }
              }}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, duration: 0.45 }}
              whileHover={{ y: -4 }}
              className={`category-bento-card ${cat.featured ? 'is-featured' : 'is-tile'}`}
            >
              <img
                src={cat.img}
                alt={cat.name}
                className="category-bento-img"
                style={{ objectPosition: cat.objectPosition || 'center' }}
              />
              <div className={`category-bento-overlay ${cat.featured ? 'is-featured' : 'is-tile'}`} />
              <div className={`category-bento-content ${cat.featured ? 'is-featured' : 'is-tile'}`}>
                <div className="category-bento-title-row">
                  <h3 className="category-bento-title">{cat.name}</h3>
                  <span className="category-bento-arrow" aria-hidden="true">
                    <ArrowRight size={14} strokeWidth={2.3} />
                  </span>
                </div>
                <p className="category-bento-desc">{cat.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <style>{`
        .categories-bento-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 18px;
          max-width: 940px;
          margin: 0 auto;
        }
        .category-bento-card {
          position: relative;
          border-radius: 22px;
          overflow: hidden;
          cursor: pointer;
          background-color: #F7DCE4;
          box-shadow: 0 6px 22px rgba(78, 15, 36, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.75);
          transition: box-shadow 0.3s ease;
        }
        .category-bento-card:hover {
          box-shadow: 0 12px 28px rgba(78, 15, 36, 0.13);
        }
        .category-bento-card.is-featured {
          grid-column: 1 / -1;
          height: 245px;
        }
        .category-bento-card.is-tile {
          height: 265px;
        }
        .category-bento-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .category-bento-card:hover .category-bento-img {
          transform: scale(1.04);
        }
        .category-bento-overlay.is-featured {
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, rgba(251, 232, 238, 0.9) 0%, rgba(251, 232, 238, 0.52) 40%, rgba(251, 232, 238, 0) 68%);
          pointer-events: none;
        }
        .category-bento-overlay.is-tile {
          position: absolute;
          inset: 0;
          background: linear-gradient(0deg, rgba(252, 237, 242, 0.94) 0%, rgba(252, 237, 242, 0.68) 32%, rgba(252, 237, 242, 0) 60%);
          pointer-events: none;
        }
        .category-bento-content.is-featured {
          position: absolute;
          top: 50%;
          left: 34px;
          transform: translateY(-50%);
          z-index: 2;
          max-width: 52%;
        }
        .category-bento-content.is-tile {
          position: absolute;
          bottom: 20px;
          left: 24px;
          right: 18px;
          z-index: 2;
        }
        .category-bento-title-row {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 4px;
        }
        .category-bento-title {
          font-family: var(--font-heading);
          color: #4E0F24;
          font-weight: 700;
          margin: 0;
          line-height: 1.05;
        }
        .category-bento-card.is-featured .category-bento-title {
          font-size: clamp(26px, 3vw, 38px);
        }
        .category-bento-card.is-tile .category-bento-title {
          font-size: clamp(21px, 2.2vw, 29px);
        }
        .category-bento-arrow {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background-color: rgba(255, 255, 255, 0.92);
          color: #4E0F24;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 8px rgba(78, 15, 36, 0.12);
          flex-shrink: 0;
          transition: transform 0.25s ease, background-color 0.25s ease;
        }
        .category-bento-card:hover .category-bento-arrow {
          transform: translateX(3px);
          background-color: #FFFFFF;
        }
        .category-bento-desc {
          font-family: var(--font-body);
          color: #5E2839;
          font-size: clamp(13px, 1.25vw, 16px);
          font-weight: 500;
          margin: 0;
          line-height: 1.3;
        }

        @media (max-width: 768px) {
          .categories-section {
            padding: var(--space-10) 0 !important;
          }
          .categories-header {
            margin-bottom: var(--space-6) !important;
          }
          .categories-bento-grid {
            gap: 12px;
          }
          .category-bento-card {
            border-radius: 16px;
          }
          .category-bento-card.is-featured {
            height: 148px;
          }
          .category-bento-card.is-tile {
            height: 175px;
          }
          .category-bento-content.is-featured {
            left: 18px;
            max-width: 56%;
          }
          .category-bento-content.is-tile {
            bottom: 12px;
            left: 14px;
            right: 10px;
          }
          .category-bento-title-row {
            gap: 7px;
            margin-bottom: 2px;
          }
          .category-bento-card.is-featured .category-bento-title {
            font-size: 24px;
          }
          .category-bento-card.is-tile .category-bento-title {
            font-size: 20px;
          }
          .category-bento-arrow {
            width: 22px;
            height: 22px;
          }
          .category-bento-arrow svg {
            width: 12px;
            height: 12px;
          }
          .category-bento-desc {
            font-size: 12px;
          }
        }
      `}</style>
    </section>
  );
}

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Search, Menu, X, User, LogOut, ShieldCheck, Sparkles, Plus, Minus, ChevronDown } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useProducts } from '../../context/ProductsContext';
import { useAuth } from '../../context/AuthContext';
import { matchProductSearch } from '../../utils/searchUtils';
import { groupProducts } from '../../utils/productGrouping';
import { CATALOG_MENU_TREE } from '../../utils/catalogMenu';
import { motion, AnimatePresence } from 'framer-motion';

export function Header() {
  const { products } = useProducts();
  const { setIsCartOpen, totalItems } = useCart();
  const { currentUser, isAdmin, openAuthModal, logout } = useAuth();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [expandedMobileNodes, setExpandedMobileNodes] = useState({});
  const [openDesktopMenuId, setOpenDesktopMenuId] = useState(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const closeDesktopTimerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      if (closeDesktopTimerRef.current) clearTimeout(closeDesktopTimerRef.current);
    };
  }, []);

  const handleDesktopMenuEnter = (menuId) => {
    if (closeDesktopTimerRef.current) clearTimeout(closeDesktopTimerRef.current);
    setOpenDesktopMenuId(menuId);
  };

  const handleDesktopMenuLeave = () => {
    if (closeDesktopTimerRef.current) clearTimeout(closeDesktopTimerRef.current);
    closeDesktopTimerRef.current = setTimeout(() => {
      setOpenDesktopMenuId(null);
    }, 140);
  };

  const toggleMobileNode = (nodeId) => {
    setExpandedMobileNodes(prev => ({
      ...prev,
      [nodeId]: !prev[nodeId]
    }));
  };

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 90);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      try {
        sessionStorage.removeItem('lv_shop_scroll');
        sessionStorage.removeItem('lv_shop_last_card');
        sessionStorage.removeItem('lv_home_scroll');
      } catch (err) {}
      navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
      setIsSearchOpen(false);
      setSearchQuery('');
    }
  };

  const handleNavClick = (path) => {
    setIsMobileMenuOpen(false);
    setOpenDesktopMenuId(null);
    try {
      sessionStorage.removeItem('lv_shop_scroll');
      sessionStorage.removeItem('lv_shop_last_card');
      sessionStorage.removeItem('lv_home_scroll');
    } catch (err) {}
    navigate(path);
  };

  const navLinkStyle = {
    color: '#767676',
    transition: 'color var(--duration-fast)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    fontSize: '12px'
  };

  const mobileNavLinkStyle = {
    color: '#3B3537',
    fontSize: '15px',
    fontWeight: '500',
    padding: '13px 16px',
    borderBottom: '1px solid #F3ECEF',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    cursor: 'pointer'
  };

  const iconStyle = {
    color: '#767676',
    cursor: 'pointer'
  };

  const groupedVisibleProducts = useMemo(() => {
    const visible = products.filter(p => p && !p.hidden).map(p => ({ ...p }));
    return groupProducts(visible);
  }, [products]);

  const { searchResults, totalSearchMatches } = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return { searchResults: [], totalSearchMatches: 0 };

    const matched = [];
    groupedVisibleProducts.forEach(group => {
      const res = matchProductSearch(group, q);
      if (res.matches) {
        const variants = Array.isArray(group.variants) && group.variants.length > 0 ? group.variants : [group];
        const bestVariant = variants.find(v => (Number(v.stock) || 0) > 0) || group.defaultVariant || variants[0] || group;
        matched.push({
          id: bestVariant.id,
          name: group.name || bestVariant.name,
          brand: group.brand || bestVariant.brand,
          category: group.category || bestVariant.category,
          subcategory: group.subcategory || bestVariant.subcategory,
          price: Number(bestVariant.price) || Number(group.price) || 0,
          mainImage: bestVariant.mainImage || group.mainImage,
          available: (Number(group.totalStock ?? bestVariant.stock) || 0) > 0,
          score: res.score
        });
      }
    });

    matched.sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      return b.score - a.score;
    });

    return { searchResults: matched.slice(0, 6), totalSearchMatches: matched.length };
  }, [groupedVisibleProducts, searchQuery]);

  const renderDesktopNav = (headerPrefix = 'main') => (
    <nav className={`desktop-only desktop-nav-bar ${headerPrefix === 'main' ? 'desktop-nav-bar-main' : ''}`} style={{
      gap: headerPrefix === 'main' ? '30px' : '20px',
      fontWeight: '500',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative'
    }}>
      {CATALOG_MENU_TREE.map(item => {
        const hasChildren = Array.isArray(item.children) && item.children.length > 0;
        const activeKey = `${headerPrefix}-${item.id}`;
        const isOpen = openDesktopMenuId === activeKey;
        const linkLabel = headerPrefix === 'main' ? item.label : (item.desktopLabel || item.label);

        if (!hasChildren) {
          return (
            <Link
              key={item.id}
              to={item.to}
              className={`desktop-nav-link ${headerPrefix === 'main' ? 'desktop-nav-link-main' : ''}`}
              style={{ whiteSpace: 'nowrap', padding: '6px 0' }}
            >
              {linkLabel}
            </Link>
          );
        }

        return (
          <div
            key={item.id}
            style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
            onMouseEnter={() => handleDesktopMenuEnter(activeKey)}
            onMouseLeave={handleDesktopMenuLeave}
          >
            <Link
              to={item.to}
              onClick={() => setOpenDesktopMenuId(null)}
              className={`desktop-nav-link ${headerPrefix === 'main' ? 'desktop-nav-link-main' : ''} ${isOpen ? 'desktop-nav-link-active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 0', whiteSpace: 'nowrap' }}
            >
              <span>{linkLabel}</span>
              <ChevronDown
                size={13}
                style={{
                  transition: 'transform 0.2s ease',
                  transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)'
                }}
              />
            </Link>

            <AnimatePresence>
              {isOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16 }}
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: item.isMega ? '-220px' : '0',
                    backgroundColor: '#FFFFFF',
                    borderRadius: '14px',
                    boxShadow: '0 14px 36px rgba(59, 53, 55, 0.14)',
                    border: '1px solid #FEDDE6',
                    padding: item.isMega ? '22px 24px 16px' : '12px 14px',
                    zIndex: 150,
                    width: item.isMega ? '760px' : '250px',
                    maxWidth: 'calc(100vw - 32px)',
                    whiteSpace: 'normal',
                    textAlign: 'left',
                    boxSizing: 'border-box'
                  }}
                >
                  {item.isMega ? (
                    <>
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                        gap: '22px',
                        alignItems: 'start'
                      }}>
                        {item.children.filter(c => !c.isViewAll).map(group => (
                          <div key={group.id} style={{ minWidth: 0 }}>
                            <Link
                              to={group.to}
                              onClick={() => setOpenDesktopMenuId(null)}
                              style={{
                                display: 'block',
                                fontSize: '12px',
                                fontWeight: '700',
                                color: '#8A5B66',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                lineHeight: '1.35',
                                paddingBottom: '8px',
                                marginBottom: '8px',
                                borderBottom: '1px solid #F7E8EE',
                                textDecoration: 'none',
                                whiteSpace: 'normal'
                              }}
                            >
                              {group.label}
                            </Link>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              {(group.children || []).map(leaf => (
                                <Link
                                  key={leaf.id}
                                  to={leaf.to}
                                  onClick={() => setOpenDesktopMenuId(null)}
                                  className="desktop-dropdown-item"
                                  style={{
                                    display: 'block',
                                    fontSize: '13px',
                                    lineHeight: '1.35',
                                    color: leaf.isViewAll ? '#8A5B66' : '#3B3537',
                                    fontWeight: leaf.isViewAll ? '700' : '400',
                                    padding: '6px 8px',
                                    borderRadius: '8px',
                                    textDecoration: 'none',
                                    whiteSpace: 'normal',
                                    wordBreak: 'break-word'
                                  }}
                                >
                                  {leaf.label}
                                </Link>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div style={{
                        marginTop: '14px',
                        paddingTop: '10px',
                        borderTop: '1px solid #F7E8EE',
                        textAlign: 'right'
                      }}>
                        <Link
                          to={item.to}
                          onClick={() => setOpenDesktopMenuId(null)}
                          style={{
                            fontSize: '12.5px',
                            fontWeight: '700',
                            color: '#8A5B66',
                            textDecoration: 'none'
                          }}
                        >
                          Ver todo {item.label} →
                        </Link>
                      </div>
                    </>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {item.children.map(child => (
                        <Link
                          key={child.id}
                          to={child.to}
                          onClick={() => setOpenDesktopMenuId(null)}
                          className="desktop-dropdown-item"
                          style={{
                            display: 'block',
                            fontSize: '13.5px',
                            lineHeight: '1.35',
                            color: child.isViewAll ? '#8A5B66' : '#3B3537',
                            fontWeight: child.isViewAll ? '700' : '500',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            textDecoration: 'none',
                            whiteSpace: 'normal',
                            borderTop: child.isViewAll ? '1px solid #F7E8EE' : 'none',
                            marginTop: child.isViewAll ? '4px' : 0
                          }}
                        >
                          {child.isViewAll ? `Ver todo ${item.label}` : child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </nav>
  );

  const renderSearchWidget = (align = 'right') => {
    const isLeft = align === 'left';
    const inputEl = (
      <AnimatePresence>
        {isSearchOpen && (
          <motion.form
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: isLeft ? 210 : 175, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            onSubmit={handleSearch}
            style={{
              overflow: 'hidden',
              marginLeft: isLeft ? '8px' : 0,
              marginRight: isLeft ? 0 : '6px',
              maxWidth: '42vw'
            }}
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar producto o marca..."
              autoFocus
              style={{
                width: '100%',
                padding: '6px 12px',
                borderRadius: 'var(--radius-full)',
                border: '1px solid #EFC4D2',
                backgroundColor: 'rgba(255,255,255,0.92)',
                outline: 'none',
                fontSize: '12.5px',
                color: '#3B3537'
              }}
            />
          </motion.form>
        )}
      </AnimatePresence>
    );

    const iconBtn = (
      <div onClick={() => setIsSearchOpen(!isSearchOpen)} className="header-icon-btn" style={{ cursor: 'pointer' }} title="Buscar">
        <img src="/img/buscador.png" alt="Buscar" className="header-search-icon" />
      </div>
    );

    return (
      <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
        {isLeft ? (
          <>
            {iconBtn}
            {inputEl}
          </>
        ) : (
          <>
            {inputEl}
            {iconBtn}
          </>
        )}

        {/* Search Dropdown Results */}
        <AnimatePresence>
          {isSearchOpen && searchQuery.trim() && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              style={{
                position: 'absolute',
                top: 'calc(100% + 12px)',
                ...(isLeft ? { left: 0 } : { right: 0 }),
                width: '340px',
                maxWidth: 'calc(100vw - 32px)',
                backgroundColor: 'white',
                boxShadow: '0 10px 30px rgba(59,53,55,0.16)',
                border: '1px solid #FEDDE6',
                borderRadius: '12px',
                maxHeight: '400px',
                overflowY: 'auto',
                zIndex: 160
              }}
            >
              <div style={{ padding: '0 16px' }}>
                {searchResults.length > 0 ? (
                  <>
                    {searchResults.map((p, idx) => (
                      <div key={p.id} style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 0',
                        borderBottom: idx === searchResults.length - 1 ? 'none' : '1px solid #f5f5f5'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                          <img
                            src={p.mainImage}
                            alt={p.name}
                            style={{ width: '50px', height: '50px', objectFit: 'cover', borderRadius: '4px', flexShrink: 0 }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <Link
                              to={`/product/${p.id}`}
                              onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                              style={{
                                fontWeight: 'bold',
                                color: 'var(--text-primary)',
                                textDecoration: 'none',
                                fontSize: '13px',
                                display: 'block',
                                marginBottom: '2px',
                                lineHeight: '1.2',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                            >
                              {p.name}
                            </Link>
                            <div style={{ fontSize: '10px', color: '#999', textTransform: 'uppercase' }}>
                              {p.brand}{p.category ? ` • ${p.category}` : ''}
                            </div>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '8px' }}>
                          <div style={{ fontWeight: 'bold', fontSize: '12px', marginBottom: '6px' }}>
                            {p.price ? `$${p.price.toLocaleString('es-CO')}` : 'Próximamente'}
                          </div>
                          <Link
                            to={`/product/${p.id}`}
                            onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                            style={{
                              display: 'inline-block',
                              backgroundColor: '#F3B1D5',
                              color: 'white',
                              fontSize: '10px',
                              fontWeight: '700',
                              padding: '4px 10px',
                              borderRadius: '20px',
                              textDecoration: 'none',
                              letterSpacing: '0.05em'
                            }}
                          >
                            VER
                          </Link>
                        </div>
                      </div>
                    ))}
                    {totalSearchMatches > searchResults.length && (
                      <div style={{ padding: '10px 0 12px', borderTop: '1px solid #f5f5f5', textAlign: 'center' }}>
                        <Link
                          to={`/shop?search=${encodeURIComponent(searchQuery.trim())}`}
                          onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                          style={{
                            fontSize: '12px',
                            fontWeight: '700',
                            color: '#8A5B66',
                            textDecoration: 'none'
                          }}
                        >
                          Ver los {totalSearchMatches} resultados →
                        </Link>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ padding: '16px 0', textAlign: 'center', fontSize: '12.5px', color: '#888' }}>
                    Sin resultados para "{searchQuery}"
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  const renderRightIcons = (includeSearch = true) => (
    <div className="header-right-icons" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      {includeSearch && renderSearchWidget('right')}

      {/* Cart Button */}
      <div
        onClick={() => setIsCartOpen(true)}
        className="header-icon-btn"
        style={{ position: 'relative', cursor: 'pointer' }}
      >
        <img src="/img/bolsa.webp" alt="Carrito" className="header-cart-icon" />
        {totalItems > 0 && (
          <span style={{
            position: 'absolute',
            top: '-2px',
            right: '-3px',
            backgroundColor: '#EAA3C7',
            color: 'white',
            fontSize: '9px',
            fontWeight: 'bold',
            borderRadius: '50%',
            width: '16px',
            height: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1
          }}>
            {totalItems}
          </span>
        )}
      </div>

      {/* User / Admin Button */}
      <div style={{ position: 'relative' }}>
        {isAdmin ? (
          <button
            type="button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="header-icon-btn admin-badge-btn"
            title="Panel Administradora"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              background: 'linear-gradient(135deg, #FFF0F5 0%, #FEDDE6 100%)',
              border: '1px solid #EAA3C7',
              borderRadius: '20px',
              padding: '4px 10px',
              cursor: 'pointer',
              color: '#8A5B66',
              fontWeight: '700',
              fontSize: '11px',
              height: '32px'
            }}
          >
            <span>👑</span>
            <span className="desktop-only">Admin</span>
          </button>
        ) : currentUser ? (
          <button
            type="button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="header-icon-btn"
            title={currentUser.name}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              backgroundColor: '#FEDDE6',
              border: '1px solid #EAA3C7',
              cursor: 'pointer',
              color: '#8A5B66',
              fontWeight: '700',
              fontSize: '12px'
            }}
          >
            {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : <User size={16} />}
          </button>
        ) : (
          <div
            onClick={() => openAuthModal('login')}
            className="header-icon-btn"
            title="Iniciar Sesión / Registro"
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <User size={21} color="#767676" />
          </div>
        )}

        {/* User Dropdown */}
        <AnimatePresence>
          {isUserMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                right: 0,
                backgroundColor: 'white',
                borderRadius: '12px',
                boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
                border: '1px solid #F3E5EB',
                padding: '12px',
                minWidth: '210px',
                zIndex: 110
              }}
            >
              {isAdmin ? (
                <>
                  <div style={{ paddingBottom: '8px', borderBottom: '1px solid #f5f5f5', marginBottom: '8px' }}>
                    <p style={{ margin: 0, fontSize: '10px', color: '#8A5B66', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: '700' }}>👑 Sesión Administradora</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '13px', fontWeight: '700', color: '#1A1A1A' }}>{currentUser?.name || 'Laura Rosero'}</p>
                  </div>
                  <button
                    onClick={() => { setIsUserMenuOpen(false); navigate('/admin'); }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '9px 12px',
                      backgroundColor: '#FEDDE6',
                      color: '#1A1A1A',
                      borderRadius: '8px',
                      border: 'none',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      marginBottom: '6px',
                      textAlign: 'left'
                    }}
                  >
                    <span>✏️</span> Editar Catálogo
                  </button>
                  <button
                    onClick={() => { setIsUserMenuOpen(false); logout(); }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 12px',
                      backgroundColor: 'transparent',
                      color: '#991b1b',
                      borderRadius: '8px',
                      border: 'none',
                      fontSize: '12px',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <LogOut size={14} /> Cerrar Sesión
                  </button>
                </>
              ) : currentUser ? (
                <>
                  <div style={{ paddingBottom: '8px', borderBottom: '1px solid #f5f5f5', marginBottom: '8px' }}>
                    <p style={{ margin: 0, fontSize: '10px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Mi Cuenta</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '13px', fontWeight: '700', color: '#1A1A1A' }}>{currentUser.name}</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: '#666', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentUser.email}</p>
                  </div>
                  <button
                    onClick={() => { setIsUserMenuOpen(false); navigate('/checkout'); }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 12px',
                      backgroundColor: '#FAF5F7',
                      color: '#1A1A1A',
                      borderRadius: '8px',
                      border: 'none',
                      fontSize: '12px',
                      cursor: 'pointer',
                      marginBottom: '6px',
                      textAlign: 'left'
                    }}
                  >
                    <ShoppingBag size={14} /> Ir a Pagar
                  </button>
                  <button
                    onClick={() => { setIsUserMenuOpen(false); logout(); }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 12px',
                      backgroundColor: 'transparent',
                      color: '#991b1b',
                      borderRadius: '8px',
                      border: 'none',
                      fontSize: '12px',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <LogOut size={14} /> Cerrar Sesión
                  </button>
                </>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  return (
    <>
      {/* ===== MAIN HEADER (2 filas elegantes en escritorio, 1 fila compacta en móvil) ===== */}
      <header className="main-header" style={{
        background: 'linear-gradient(180deg, #FEE6EE 0%, #FFF2F6 62%, #FFF7FA 100%)',
        borderBottom: '1px solid #F6D8E3',
        position: 'relative',
        zIndex: 90
      }}>
        <div className="container main-header-inner">
          {/* Fila 1: Izquierda (Menú en móvil / Buscador en escritorio) | Centro (Logo) | Derecha (Bolsa y Usuario) */}
          <div className="main-header-top-row">
            {/* Mobile: Hamburger Button */}
            <div className="mobile-only header-icon-btn" onClick={() => setIsMobileMenuOpen(true)} style={{ cursor: 'pointer', flex: '0 0 auto' }}>
              <Menu size={24} color="#3B3537" />
            </div>

            {/* Desktop: Search on Left */}
            <div className="desktop-only" style={{ flex: '1 1 0%', alignItems: 'center', justifyContent: 'flex-start' }}>
              {renderSearchWidget('left')}
            </div>

            {/* Logo (Center) */}
            <div style={{ flex: '0 0 auto', padding: '0 16px', display: 'flex', justifyContent: 'center' }}>
              <Link to="/" style={{ display: 'flex', alignItems: 'center' }}>
                <img
                  src="/img/Logo luna sin fondo.png"
                  alt="Luna Viva Beauty Logo"
                  className="header-logo"
                  style={{ objectFit: 'contain' }}
                />
              </Link>
            </div>

            {/* Right: En escritorio bolsa + cuenta; en móvil buscador + bolsa + cuenta */}
            <div className="desktop-only" style={{ flex: '1 1 0%', justifyContent: 'flex-end' }}>
              {renderRightIcons(false)}
            </div>
            <div className="mobile-only" style={{ flex: '0 0 auto', justifyContent: 'flex-end' }}>
              {renderRightIcons(true)}
            </div>
          </div>

          {/* Fila 2 (Solo Escritorio): Menú centrado */}
          <div className="desktop-only main-header-nav-row">
            {renderDesktopNav('main')}
          </div>
        </div>
      </header>

      {/* ===== STICKY HEADER (Fixed, layout from screenshot) ===== */}
      <header className="sticky-header" style={{
        height: '65px',
        backgroundColor: 'white',
        position: 'fixed',
        top: 0, left: 0, right: 0,
        zIndex: 100,
        boxShadow: '0 2px 15px rgba(0,0,0,0.08)',
        transform: isScrolled ? 'translateY(0)' : 'translateY(-100%)',
        opacity: isScrolled ? 1 : 0,
        transition: isScrolled ? 'transform 0.4s ease-in-out, opacity 0.4s ease-in-out' : 'none',
        pointerEvents: isScrolled ? 'auto' : 'none'
      }}>
        <div className="container" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: '100%'
        }}>
          {/* Mobile: Hamburger Button */}
          <div className="mobile-only header-icon-btn" onClick={() => setIsMobileMenuOpen(true)} style={{ cursor: 'pointer', flex: '0 0 auto' }}>
            <Menu size={24} color="#3B3537" />
          </div>

          {/* Logo (Left/Center) */}
          <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }} className="mobile-center-logo">
            <Link to="/" style={{ display: 'flex', alignItems: 'center' }}>
              <img
                src="/img/Logo luna sin fondo.png"
                alt="Luna Viva Beauty Logo"
                className="header-logo"
                style={{ objectFit: 'contain' }}
              />
            </Link>
          </div>

          {/* Desktop: Nav Links (Center) */}
          <div className="desktop-only" style={{ flex: 2, display: 'flex', justifyContent: 'center' }}>
            {renderDesktopNav('sticky')}
          </div>

          {/* Icons (Right) */}
          <div style={{ flex: '0 0 auto', display: 'flex', justifyContent: 'flex-end' }}>
            {renderRightIcons()}
          </div>
        </div>
      </header>

      {/* ===== MOBILE MENU OVERLAY ===== */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'black',
                zIndex: 200
              }}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.28 }}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                bottom: 0,
                width: '310px',
                maxWidth: '86vw',
                backgroundColor: 'white',
                zIndex: 201,
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              {/* Barra superior estilo boutique (MENÚ + botón cerrar) */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#FFF5F8',
                borderBottom: '2px solid #EFC4D2',
                padding: '12px 16px'
              }}>
                <img
                  src="/img/Logo luna sin fondo.png"
                  alt="Luna Viva"
                  style={{ height: '32px', width: '32px', objectFit: 'contain' }}
                />
                <span style={{
                  fontSize: '13px',
                  fontWeight: '700',
                  letterSpacing: '0.12em',
                  color: '#3B3537'
                }}>
                  MENÚ
                </span>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Cerrar menú"
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    backgroundColor: '#8A5B66',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Árbol desplegable multinivel (+/-) */}
              <nav style={{
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch'
              }}>
                {CATALOG_MENU_TREE.map(item => {
                  const hasChildren = Array.isArray(item.children) && item.children.length > 0;
                  const isExpanded = Boolean(expandedMobileNodes[item.id]);

                  if (!hasChildren) {
                    return (
                      <div key={item.id} onClick={() => handleNavClick(item.to)} style={mobileNavLinkStyle}>
                        <span>{item.label}</span>
                      </div>
                    );
                  }

                  return (
                    <div key={item.id}>
                      <div
                        onClick={() => toggleMobileNode(item.id)}
                        style={{
                          ...mobileNavLinkStyle,
                          backgroundColor: isExpanded ? '#FFF8FA' : '#FFFFFF',
                          fontWeight: isExpanded ? '600' : '500'
                        }}
                      >
                        <span>{item.label}</span>
                        {isExpanded ? <Minus size={16} color="#8A5B66" /> : <Plus size={16} color="#8A5B66" />}
                      </div>

                      {isExpanded && (
                        <div style={{ backgroundColor: '#FFFDFE' }}>
                          {item.children.map(child => {
                            const hasGrandChildren = Array.isArray(child.children) && child.children.length > 0;
                            const isChildExpanded = Boolean(expandedMobileNodes[child.id]);

                            if (!hasGrandChildren) {
                              return (
                                <div
                                  key={child.id}
                                  onClick={() => handleNavClick(child.to)}
                                  style={{
                                    ...mobileNavLinkStyle,
                                    paddingLeft: '30px',
                                    fontSize: '14.5px',
                                    color: child.isViewAll ? '#8A5B66' : '#3B3537',
                                    fontWeight: child.isViewAll ? '600' : '400'
                                  }}
                                >
                                  <span>{child.label}</span>
                                </div>
                              );
                            }

                            return (
                              <div key={child.id}>
                                <div
                                  onClick={() => toggleMobileNode(child.id)}
                                  style={{
                                    ...mobileNavLinkStyle,
                                    paddingLeft: '30px',
                                    fontSize: '14.5px',
                                    backgroundColor: isChildExpanded ? '#FAF2F5' : '#FFFDFE',
                                    fontWeight: isChildExpanded ? '600' : '500'
                                  }}
                                >
                                  <span>{child.label}</span>
                                  {isChildExpanded ? <Minus size={15} color="#8A5B66" /> : <Plus size={15} color="#8A5B66" />}
                                </div>

                                {isChildExpanded && (
                                  <div style={{ backgroundColor: '#FFFFFF' }}>
                                    {child.children.map(leaf => (
                                      <div
                                        key={leaf.id}
                                        onClick={() => handleNavClick(leaf.to)}
                                        style={{
                                          ...mobileNavLinkStyle,
                                          paddingLeft: '48px',
                                          fontSize: '14px',
                                          color: leaf.isViewAll ? '#8A5B66' : '#4A4346',
                                          fontWeight: leaf.isViewAll ? '600' : '400'
                                        }}
                                      >
                                        <span>{leaf.label}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div
                  onClick={() => handleNavClick('/shop')}
                  style={{ ...mobileNavLinkStyle, color: '#8A5B66', fontWeight: '600' }}
                >
                  <span>Ver todo el catálogo</span>
                </div>
              </nav>

              {/* Bottom links & Auth */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px 16px 18px', borderTop: '1px solid #F3ECEF', backgroundColor: '#FFFFFF' }}>
                {currentUser ? (
                  <div style={{ backgroundColor: '#FAF5F7', padding: '12px', borderRadius: '10px', marginBottom: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        backgroundColor: '#FEDDE6',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: '700',
                        fontSize: '12px',
                        color: '#8A5B66'
                      }}>
                        {isAdmin ? '👑' : (currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U')}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '13px', fontWeight: '700', color: '#1A1A1A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {currentUser.name}
                        </div>
                        <div style={{ fontSize: '11px', color: '#888' }}>
                          {isAdmin ? 'Administradora' : currentUser.email}
                        </div>
                      </div>
                    </div>
                    {isAdmin && (
                      <button
                        onClick={() => { setIsMobileMenuOpen(false); navigate('/admin'); }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          backgroundColor: '#FEDDE6',
                          color: '#1A1A1A',
                          border: '1px solid #EAA3C7',
                          padding: '8px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          marginBottom: '6px'
                        }}
                      >
                        👑 Panel Administradora (Editar)
                      </button>
                    )}
                    <button
                      onClick={() => { setIsMobileMenuOpen(false); logout(); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: 'none',
                        border: 'none',
                        color: '#991b1b',
                        fontSize: '12px',
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      <LogOut size={13} /> Cerrar Sesión
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => { setIsMobileMenuOpen(false); openAuthModal('login'); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      backgroundColor: '#FEDDE6',
                      color: '#1A1A1A',
                      border: 'none',
                      padding: '10px',
                      borderRadius: '8px',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                  >
                    <User size={16} /> Iniciar Sesión / Registro
                  </button>
                )}
                <div onClick={() => handleNavClick('/about')} style={{ fontSize: '13px', color: '#767676', cursor: 'pointer' }}>Nuestra Historia</div>
                <div onClick={() => handleNavClick('/contact')} style={{ fontSize: '13px', color: '#767676', cursor: 'pointer' }}>Contacto</div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <style>{`
        .main-header-inner {
          display: flex;
          flex-direction: column;
          padding-top: 10px;
          padding-bottom: 6px;
        }
        .main-header-top-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          min-height: 68px;
        }
        .main-header-nav-row {
          width: 100%;
          justify-content: center;
          padding: 4px 0 4px;
        }
        .desktop-nav-link {
          color: #5C4950;
          transition: color 0.2s ease-in-out;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          font-size: 12px;
          text-decoration: none;
        }
        .desktop-nav-link-main {
          text-transform: none !important;
          letter-spacing: 0.015em !important;
          font-size: 14px !important;
          color: #3B3537 !important;
          font-weight: 500;
        }
        @media (max-width: 1180px) {
          .desktop-nav-bar {
            gap: 12px !important;
          }
          .desktop-nav-bar-main {
            gap: 20px !important;
          }
          .desktop-nav-link {
            font-size: 11px !important;
            letter-spacing: 0.03em !important;
          }
          .desktop-nav-link-main {
            font-size: 13px !important;
          }
        }
        .desktop-nav-link:hover,
        .desktop-nav-link-active {
          color: #8A5B66 !important;
        }
        .desktop-dropdown-item {
          transition: background-color 0.15s ease, color 0.15s ease;
        }
        .desktop-dropdown-item:hover {
          background-color: #FFF5F8;
          color: #8A5B66 !important;
        }
        .header-icon-btn {
          width: 38px;
          height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          transition: background-color 0.15s ease;
        }
        .header-icon-btn:hover {
          background-color: rgba(0, 0, 0, 0.04);
        }
        .header-search-icon {
          width: 25px;
          height: 25px;
          object-fit: contain;
          cursor: pointer;
          display: block;
        }
        .header-cart-icon {
          width: 25px;
          height: 25px;
          object-fit: contain;
          cursor: pointer;
          display: block;
        }
        .header-logo {
          height: 68px;
          width: 68px;
          object-fit: contain;
          display: block;
          transition: transform 0.2s ease;
        }
        .header-logo:hover {
          transform: scale(1.03);
        }
        @media (max-width: 768px) {
          .main-header {
            height: 62px !important;
          }
          .main-header-inner {
            height: 100%;
            justify-content: center;
            padding-top: 0 !important;
            padding-bottom: 0 !important;
          }
          .main-header-top-row {
            min-height: 0 !important;
            height: 100%;
          }
          .sticky-header {
            height: 62px !important;
          }
          .header-logo {
            height: 44px !important;
            width: 44px !important;
          }
          .header-icon-btn {
            width: 32px !important;
            height: 32px !important;
          }
          .header-search-icon {
            width: 23px !important;
            height: 23px !important;
          }
          .header-cart-icon {
            width: 23px !important;
            height: 23px !important;
          }
          .header-right-icons {
            gap: 4px !important;
          }
          .mobile-center-logo {
            justify-content: center !important;
          }
        }
      `}</style>
    </>
  );
}

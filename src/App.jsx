import { BrowserRouter, Routes, Route, useLocation, useNavigationType } from 'react-router-dom';
import { useEffect } from 'react';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { WhatsAppButton } from './components/layout/WhatsAppButton';
import { PageLoader } from './components/layout/PageLoader';
import { Hero } from './components/home/Hero';
import { TrustBar } from './components/home/TrustBar';
import { Categories } from './components/home/Categories';
import { FeaturedProducts } from './components/home/FeaturedProducts';
import { BloomshellSection } from './components/home/BloomshellSection';
import { PhysicalStore } from './components/home/PhysicalStore';
import { NewArrivalsSection } from './components/home/NewArrivalsSection';
import { InstagramFeed } from './components/home/InstagramFeed';
import { EmotionalSection } from './components/home/EmotionalSection';
import { ShopPage } from './pages/ShopPage';
import { ProductPage } from './pages/ProductPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { AdminCatalogPage } from './pages/AdminCatalogPage';
import { CartProvider } from './context/CartContext';
import { ProductsProvider } from './context/ProductsContext';
import { AuthProvider } from './context/AuthContext';
import { CartDrawer } from './components/cart/CartDrawer';
import { AuthModal } from './components/auth/AuthModal';

function ScrollToTop() {
  const { pathname, state } = useLocation();
  const navType = useNavigationType();

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    // No saltar hacia arriba al cambiar entre tonos/aromas del mismo producto
    if (state?.fromToneClick) {
      return;
    }
    // En /shop, ShopPage restaura su propia posición si hay scroll guardado o regreso
    if (pathname === '/shop' && (sessionStorage.getItem('lv_shop_scroll') || state?.restoreScroll || navType === 'POP')) {
      return;
    }
    // En Inicio (/), restaurar scroll si el usuario regresó desde un producto destacado
    if (pathname === '/') {
      const homeScroll = sessionStorage.getItem('lv_home_scroll');
      if (homeScroll && (state?.restoreScroll || navType === 'POP')) {
        const y = parseInt(homeScroll, 10);
        if (!isNaN(y) && y > 0) {
          const r1 = requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }));
          const t1 = setTimeout(() => window.scrollTo({ top: y, behavior: 'instant' }), 80);
          const t2 = setTimeout(() => {
            window.scrollTo({ top: y, behavior: 'instant' });
            sessionStorage.removeItem('lv_home_scroll');
          }, 350);
          return () => {
            cancelAnimationFrame(r1);
            clearTimeout(t1);
            clearTimeout(t2);
          };
        }
      }
      if (navType !== 'POP') {
        try { sessionStorage.removeItem('lv_home_scroll'); } catch (e) {}
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, state, navType]);

  return null;
}

function Home() {
  return (
    <main>
      <Hero />
      <TrustBar />
      <Categories />
      <BloomshellSection />
      <FeaturedProducts />
      <PhysicalStore />
      <NewArrivalsSection />
      <InstagramFeed />
      <EmotionalSection />
    </main>
  );
}

function App() {
  return (
    <AuthProvider>
      <ProductsProvider>
        <CartProvider>
          <BrowserRouter>
            <ScrollToTop />
            <PageLoader />
            <Header />
            <CartDrawer />
            <AuthModal />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/product/:id" element={<ProductPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/admin" element={<AdminCatalogPage />} />
            </Routes>
            <Footer />
            <WhatsAppButton />
          </BrowserRouter>
        </CartProvider>
      </ProductsProvider>
    </AuthProvider>
  );
}

export default App;

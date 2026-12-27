import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { ToastProvider } from './context/ToastContext';
import useActiveNavigation from './components/layout/useActiveNavigation';
import Home, { Footer, Header } from './pages/customer/HomePage';
import Product from './pages/customer/ProductDetailPage';
import Cart from './pages/customer/CartCheckoutPage';
import Wishlist from './pages/customer/WishlistPage';
import Auth from './pages/customer/AuthPage';

const HOME_ROUTES = ['/', '/shop', '/services', '/contact', '/about', '/makers'];

function Layout() {
  const { activePath, headerRef } = useActiveNavigation();
  const { pathname } = useLocation();
  const isHomeRoute = HOME_ROUTES.includes(pathname) || pathname.startsWith('/shop/');
  return (
    <div className="bazaar">
      <Header activePath={activePath} headerRef={headerRef} />
      <main id="main">
        <Routes>
          {['/','/shop/:categorySlug?','/services','/contact','/about','/makers'].map((path) => (
            <Route key={path} path={path} element={<Home />} />
          ))}
          <Route path="/product/:slug" element={<Product />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/account" element={<Auth />} />
          <Route path="/register" element={<Auth register />} />
          <Route
            path="*"
            element={
              <div className="wrap py-14">
                <h2>College demonstration</h2>
                <p>Custom requests, checkout and order tracking are unavailable in this preview.</p>
                <Link className="button secondary" to="/shop">Browse products</Link>
              </div>
            }
          />
        </Routes>
      </main>
      {!isHomeRoute && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <StoreProvider>
          <Layout />
        </StoreProvider>
      </BrowserRouter>
    </ToastProvider>
  );
}

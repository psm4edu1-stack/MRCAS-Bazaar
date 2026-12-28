import {ContactPage,PoliciesPage} from './pages/customer/InformationPage';
import { BrowserRouter, Link, Outlet, Route, Routes, matchPath, useLocation } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { StoreProvider } from './context/StoreContext';
import { ToastProvider } from './context/ToastContext';
import useActiveNavigation from './components/layout/useActiveNavigation';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import FloatingActions from './components/layout/FloatingActions';
import MobileBottomNav from './components/layout/MobileBottomNav';

// Customer pages (strictly separated from Admin Portal)
import MakersPage from './pages/customer/MakersPage';
import HomePage,{Header} from './pages/customer/HomePage';
import ProductDetailPage from './pages/customer/ProductDetailPage';
import CustomOrderPage from './pages/customer/CustomOrderPage';
import AuthPage, { Private } from './pages/customer/AuthPage';
import PasswordRecoveryPage from './pages/customer/PasswordRecoveryPage';
import CartCheckoutPage from './pages/customer/CartCheckoutPage';
import OrderConfirmationPage from './pages/customer/OrderConfirmationPage';
import TrackOrderPage from './pages/customer/TrackOrderPage';

import WishlistPage from './pages/customer/WishlistPage';
import AccountPage from './pages/customer/AccountPage';

function CustomerLayout() {
  const { activePath, headerRef } = useActiveNavigation();
  const { pathname } = useLocation();
  if (['/','/shop','/services','/about'].includes(pathname)||matchPath('/shop/:categorySlug',pathname))
    return <div className="bazaar"><Header activePath={activePath} headerRef={headerRef}/><main id="main"><Outlet/></main></div>;
  const preserveBackground = pathname === '/' || matchPath('/contact', pathname);
  return (
    <div className="min-h-screen flex flex-col bg-porcelain text-midnight overflow-x-clip">
      <Navbar activePath={activePath} headerRef={headerRef} />
      <main id="main" className={(matchPath('/product/:slug', pathname) || pathname==='/wishlist') ? 'bazaar flex-1' : preserveBackground ? 'flex-1' : 'flex-1 internal-page'}>
        <Outlet />
      </main>
      <FloatingActions />
      <Footer />
      <MobileBottomNav activePath={activePath} />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="text-3xl font-semibold text-midnight">Page not found</h1>
      <p className="text-sm text-charcoal">
        The page you requested does not exist on MRCAS Bazaar.
      </p>
      <Link
        to="/"
        className="inline-block px-6 py-3 rounded-xl bg-midnight text-white text-sm font-semibold"
      >
        Back to Home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <ToastProvider>
        <BrowserRouter future={{v7_startTransition:true,v7_relativeSplatPath:true}}>
          <StoreProvider>
            <Routes>
              <Route element={<CustomerLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/policies" element={<PoliciesPage />} />
                <Route path="/shop/:categorySlug?" element={<HomePage />} />
                <Route path="/product/:slug" element={<ProductDetailPage />} />
                <Route path="/custom-order" element={<CustomOrderPage />} />
                <Route path="/services" element={<HomePage />} />
                <Route path="/cart" element={<Private><CartCheckoutPage /></Private>} />
                <Route path="/checkout" element={<Private><CartCheckoutPage /></Private>} />
                <Route path="/order-confirmation/:orderNumber" element={<Private><OrderConfirmationPage /></Private>} />
                <Route path="/track-order" element={<TrackOrderPage />} />
                <Route path="/about" element={<HomePage />} />
                <Route path="/makers" element={<MakersPage />} />
                <Route path="/wishlist" element={<Private><WishlistPage /></Private>} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/forgot-password" element={<PasswordRecoveryPage key="request" />} />
                <Route path="/reset-password" element={<PasswordRecoveryPage key="confirm" confirm />} />
                <Route path="/register" element={<AuthPage register />} />
                <Route path="/account" element={<Private><AccountPage /></Private>} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </StoreProvider>
        </BrowserRouter>
      </ToastProvider>
    </HelmetProvider>
  );
}

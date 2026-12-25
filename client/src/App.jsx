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
import HomePage from './pages/customer/HomePage';
import ProductDetailPage from './pages/customer/ProductDetailPage';
import CustomOrderPage from './pages/customer/CustomOrderPage';
import ServicesPage from './pages/customer/ServicesPage';
import CartCheckoutPage from './pages/customer/CartCheckoutPage';
import OrderConfirmationPage from './pages/customer/OrderConfirmationPage';
import TrackOrderPage from './pages/customer/TrackOrderPage';
import MakersPage from './pages/customer/MakersPage';
import WishlistPage from './pages/customer/WishlistPage';
import AccountPage from './pages/customer/AccountPage';

function CustomerLayout() {
  const { activePath, headerRef } = useActiveNavigation();
  const { pathname } = useLocation();
  const preserveBackground = pathname === '/' || matchPath('/contact', pathname);
  return (
    <div className="min-h-screen flex flex-col bg-porcelain text-midnight overflow-x-clip">
      <Navbar activePath={activePath} headerRef={headerRef} />
      <main className={preserveBackground ? 'flex-1' : 'flex-1 internal-page'}>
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
        <StoreProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<CustomerLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/contact" element={<HomePage />} />
                <Route path="/shop/:categorySlug?" element={<HomePage />} />
                <Route path="/product/:slug" element={<ProductDetailPage />} />
                <Route path="/custom-order" element={<CustomOrderPage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/cart" element={<CartCheckoutPage />} />
                <Route path="/checkout" element={<CartCheckoutPage />} />
                <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
                <Route path="/track-order" element={<TrackOrderPage />} />
                <Route path="/about" element={<MakersPage />} />
                <Route path="/makers" element={<MakersPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </StoreProvider>
      </ToastProvider>
    </HelmetProvider>
  );
}

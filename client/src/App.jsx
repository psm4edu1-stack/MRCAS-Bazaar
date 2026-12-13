import { useEffect } from 'react';
import { BrowserRouter, Link, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { StoreProvider } from './context/StoreContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import FloatingActions from './components/layout/FloatingActions';
import MobileBottomNav from './components/layout/MobileBottomNav';

// Customer pages (strictly separated from Admin Portal)
import HomePage from './pages/customer/HomePage';
import ShopPage from './pages/customer/ShopPage';
import ProductDetailPage from './pages/customer/ProductDetailPage';
import CustomOrderPage from './pages/customer/CustomOrderPage';
import ServicesPage from './pages/customer/ServicesPage';
import CartCheckoutPage from './pages/customer/CartCheckoutPage';
import OrderConfirmationPage from './pages/customer/OrderConfirmationPage';
import TrackOrderPage from './pages/customer/TrackOrderPage';
import MakersPage from './pages/customer/MakersPage';
import WishlistPage from './pages/customer/WishlistPage';
import AccountPage from './pages/customer/AccountPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function CustomerLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50/40 overflow-x-hidden">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <FloatingActions />
      <MobileBottomNav />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="text-3xl font-bold text-navy-950">Page not found</h1>
      <p className="text-sm text-slate-600">
        The page you requested does not exist on MRCAS Bazaar.
      </p>
      <Link
        to="/"
        className="inline-block px-6 py-3 rounded-xl bg-navy-800 text-white text-sm font-semibold"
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
            <ScrollToTop />
            <Routes>
              <Route element={<CustomerLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/shop" element={<ShopPage />} />
                <Route path="/shop/:categorySlug" element={<ShopPage />} />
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

import AuthPage from './pages/customer/AuthPage';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, matchPath, useLocation } from 'react-router-dom';
import { CustomerAuthProvider, CustomerOnly } from './context/CustomerAuth';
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
import CartCheckoutPage from './pages/customer/CartCheckoutPage';
import OrderConfirmationPage from './pages/customer/OrderConfirmationPage';
import TrackOrderPage from './pages/customer/TrackOrderPage';
import MakersPage from './pages/customer/MakersPage';
import WishlistPage from './pages/customer/WishlistPage';
import AccountPage from './pages/customer/AccountPage';

import { STAGING_PREVIEW } from './config/constants';
import { useStore } from './context/StoreContext';

function PreviewUnavailablePage({ title, message }) {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <p className="eyebrow">Staging preview</p>
      <h1 className="text-2xl sm:text-3xl font-semibold text-midnight">{title}</h1>
      <p className="text-sm text-charcoal leading-relaxed">{message}</p>
      <Link
        to="/shop"
        className="inline-block px-6 py-3 rounded-xl bg-midnight text-white text-sm font-semibold"
      >
        Browse Collection
      </Link>
    </div>
  );
}

function PurchasesGate({ children }) {
  const { purchasesDisabled } = useStore();
  if (STAGING_PREVIEW || purchasesDisabled) {
    return (
      <PreviewUnavailablePage
        title="Purchasing unavailable in preview"
        message="Checkout, cart, payments, and order tracking are disabled during this private staging preview. You can continue browsing products and services."
      />
    );
  }
  return children;
}

function SubmissionsGate({ children }) {
  const { submissionsDisabled } = useStore();
  if (STAGING_PREVIEW || submissionsDisabled) {
    return (
      <PreviewUnavailablePage
        title="Submissions unavailable in preview"
        message="Custom order requests and booking submissions are disabled during this private staging preview. You can browse the collection in read-only mode."
      />
    );
  }
  return children;
}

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
        <BrowserRouter>
          <CustomerAuthProvider>
          <StoreProvider>
            <Routes>
              <Route element={<CustomerLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/contact" element={<HomePage />} />
                <Route path="/shop/:categorySlug?" element={<HomePage />} />
                <Route path="/product/:slug" element={<ProductDetailPage />} />

                <Route
                  path="/custom-order"
                  element={<SubmissionsGate><CustomOrderPage /></SubmissionsGate>}
                />

                <Route path="/services" element={<HomePage />} />

                <Route
                  path="/cart"
                  element={<PurchasesGate><CustomerOnly><CartCheckoutPage /></CustomerOnly></PurchasesGate>}
                />

                <Route
                  path="/checkout"
                  element={<PurchasesGate><CustomerOnly><CartCheckoutPage /></CustomerOnly></PurchasesGate>}
                />

                <Route
                  path="/order-confirmation/:orderNumber"
                  element={<PurchasesGate><CustomerOnly><OrderConfirmationPage /></CustomerOnly></PurchasesGate>}
                />

                <Route
                  path="/track-order"
                  element={<PurchasesGate><TrackOrderPage /></PurchasesGate>}
                />
                <Route path="/about" element={<HomePage />} />
                <Route path="/makers" element={<MakersPage />} />
                <Route
  path="/wishlist"
  element={STAGING_PREVIEW ? <Navigate to="/shop" replace /> : <CustomerOnly><WishlistPage /></CustomerOnly>}
/>
                <Route path="/account" element={<CustomerOnly><AccountPage /></CustomerOnly>} />
                <Route path="/login" element={<AuthPage key="login" mode="login" />} />
                <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
                <Route path="/forgot-password" element={<AuthPage key="forgot" mode="forgot" />} />
                <Route path="/reset-password" element={<AuthPage key="reset" mode="reset" />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </StoreProvider>
          </CustomerAuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </HelmetProvider>
  );
}

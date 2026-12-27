import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { ToastProvider } from './context/ToastContext';
import useActiveNavigation from './components/layout/useActiveNavigation';
import Home, { Footer, Header } from './pages/customer/HomePage';
import Product from './pages/customer/ProductDetailPage';
import Cart from './pages/customer/CartCheckoutPage';
import Wishlist from './pages/customer/WishlistPage';
import AccountPage from './pages/customer/AccountPage';
import Makers from './pages/customer/MakersPage';
import CustomOrderPage from './pages/customer/CustomOrderPage';
import {ContactPage,PoliciesPage} from './pages/customer/InformationPage';
import Auth from './pages/customer/AuthPage';

const HOME_ROUTES = ['/', '/shop', '/services', '/about'];

function Layout() {
  const { activePath, headerRef } = useActiveNavigation();
  const { pathname } = useLocation();
  const isHomeRoute = HOME_ROUTES.includes(pathname) || pathname.startsWith('/shop/');
  return (
    <div className="bazaar">
      <Header activePath={activePath} headerRef={headerRef} />
      <main id="main">
        <Routes>
          {['/','/shop/:categorySlug?','/services','/about'].map((path) => (
            <Route key={path} path={path} element={<Home />} />
          ))}
          <Route path="/product/:slug" element={<Product />} />
          <Route path="/makers" element={<Makers />} />
          <Route path="/checkout" element={<Cart />} />
          <Route path="/contact" element={<ContactPage/>}/>
          <Route path="/policies" element={<PoliciesPage/>}/>
          <Route path="/custom-order" element={<CustomOrderPage preview/>}/>
          <Route path="/track-order" element={<section className="customer-space"><h1>Track order</h1><p>The demo does not place or track real orders.</p><Link to="/account">Preview account</Link></section>}/>
          <Route path="/cart" element={<Cart />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/account" element={<AccountPage preview />} />
          <Route path="/register" element={<Auth register />} />
          <Route
            path="*"
            element={
              <div className="wrap py-14">
                <h1>Page not found</h1>
                <p>Check the address or return to the shop.</p>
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

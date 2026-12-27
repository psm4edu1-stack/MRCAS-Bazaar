import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { ToastProvider } from './context/ToastContext';
import useActiveNavigation from './components/layout/useActiveNavigation';
import Home, { Footer, Header } from './pages/customer/HomePage';
import Product from './pages/customer/ProductDetailPage';
import Cart from './pages/customer/CartCheckoutPage';
import Wishlist from './pages/customer/WishlistPage';
import WhatsApp from './WhatsApp';
import { useStore } from './context/StoreContext';
import Auth from './pages/customer/AuthPage';

const HOME_ROUTES = ['/', '/shop', '/services', '/contact', '/about'];

function Makers() {
  const {products, categories} = useStore();
  return <section className="wrap py-14 space-y-5">
    <h1>Meet the makers</h1>
    <p>Students at Manikam Ramaswami College of Arts & Science make the accessories and home decor in this collection. They also offer campus styling services, from mehendi to hair styling.</p>
    <div className="grid gap-6 sm:grid-cols-2">
      {categories.map(category => {
        const product = products.find(p=>p.status==='active' && p.categorySlug===category.slug);
        return product && <Link key={category.slug} to={'/shop/'+category.slug}>
          <img className="rounded-xl w-full h-64 object-contain" src={product.image} alt={product.name}/>
          <h2>{category.name}</h2>
          <p>{product.name}</p>
        </Link>;
      })}
    </div>
    <Link className="button secondary" to="/services">Meet the styling team on campus</Link>
  </section>;
}

function Layout() {
  const { activePath, headerRef } = useActiveNavigation();
  const { pathname } = useLocation();
  const isHomeRoute = HOME_ROUTES.includes(pathname) || pathname.startsWith('/shop/');
  return (
    <div className="bazaar">
      <Header activePath={activePath} headerRef={headerRef} />
      <main id="main">
        <Routes>
          {['/','/shop/:categorySlug?','/services','/contact','/about'].map((path) => (
            <Route key={path} path={path} element={<Home />} />
          ))}
          <Route path="/product/:slug" element={<Product />} />
          <Route path="/makers" element={<Makers />} />
          <Route path="/checkout" element={<Cart />} />
          <Route path="/custom-order" element={<section className="wrap py-14 space-y-4">
            <h1>Custom requests</h1>
            <p>Include the item, colours, quantity and date you need it by.</p>
            <WhatsApp message="MRCAS Bazaar custom request: ">Ask on WhatsApp</WhatsApp>
          </section>} />
          <Route path="/track-order" element={<section className="wrap py-14 space-y-4">
            <h1>Track order</h1>
            <p>For an update, reply in your original WhatsApp conversation with the team.</p>
            <Link className="button secondary" to="/contact">College contact</Link>
          </section>} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/account" element={<Auth />} />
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

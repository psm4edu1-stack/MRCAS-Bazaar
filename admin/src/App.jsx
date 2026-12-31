import ResetPassword from './pages/ResetPassword';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { ToastProvider } from './context/ToastContext';
import CustomRequestsPage from './pages/CustomRequestsPage';
import { ADMIN_NAV_ITEMS } from './config/roles';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './components/AdminLayout';
import LoginPage from './pages/LoginPage';
import OverviewPage from './pages/OverviewPage';
import OrdersPage from './pages/OrdersPage';
import ProductsPage from './pages/ProductsPage';
import {
  CategoriesPage,
  InventoryPage,
  PricingPage,
  VariantsPage,
} from './pages/CatalogExtrasPages';
import OffersPage from './pages/OffersPage';
import BookingsPage from './pages/BookingsPage';
import {
  BannersAdminPage,
  CouponsAdminPage,
  MakersAdminPage,
  ReviewsAdminPage,
  SeoAdminPage,
} from './pages/MarketingSuitePages';
import {
  AuditLogsPage,
  CustomersPage,
  ReportsPage,
  SettingsAdminPage,
  UsersRolesPage,
} from './pages/GovernancePages';

function rolesFor(id) {
  return ADMIN_NAV_ITEMS.find((item) => item.id === id)?.roles || ['super_admin'];
}

export default function App() {
  return (
    <ToastProvider>
      <AdminAuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/login" element={<LoginPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('overview')}>
                    <OverviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('orders')}>
                    <OrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/products"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('products')}>
                    <ProductsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/categories"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('categories')}>
                    <CategoriesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/variants"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('variants')}>
                    <VariantsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/pricing"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('pricing')}>
                    <PricingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventory"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('inventory')}>
                    <InventoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/offers"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('offers')}>
                    <OffersPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/bookings"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('bookings')}>
                    <BookingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/makers"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('makers')}>
                    <MakersAdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/banners"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('banners')}>
                    <BannersAdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seo"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('seo')}>
                    <SeoAdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/coupons"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('coupons')}>
                    <CouponsAdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reviews"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('reviews')}>
                    <ReviewsAdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/customers"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('customers')}>
                    <CustomersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('reports')}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/custom-requests" element={<ProtectedRoute allowedRoles={rolesFor('custom-requests')}><CustomRequestsPage /></ProtectedRoute>}/>
              <Route
                path="/users"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('users')}>
                    <UsersRolesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('settings')}>
                    <SettingsAdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/audit-logs"
                element={
                  <ProtectedRoute allowedRoles={rolesFor('audit-logs')}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AdminAuthProvider>
    </ToastProvider>
  );
}

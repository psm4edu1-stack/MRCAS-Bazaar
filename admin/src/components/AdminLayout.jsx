import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Boxes,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderTree,
  Globe,
  Image,
  IndianRupee,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  Percent,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { ADMIN_NAV_ITEMS, CUSTOMER_URL, ROLE_BADGES, hasRoleAccess } from '../config/roles';
import { useAdminAuth } from '../context/AdminAuthContext';

const ICONS = {
  overview: LayoutDashboard,
  orders: ShoppingBag,
  products: Package,
  categories: FolderTree,
  variants: Layers,
  pricing: IndianRupee,
  inventory: Boxes,
  offers: Percent,
  'custom-requests': Sparkles,
  bookings: Calendar,
  makers: Award,
  banners: Image,
  seo: Globe,
  coupons: Tag,
  reviews: MessageSquareQuote,
  customers: Users,
  reports: BarChart3,
  users: ShieldCheck,
  settings: Settings,
  'audit-logs': Activity,
};

export default function AdminLayout() {
  const { admin, dataMode, logout } = useAdminAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  // Hide nonessential JSON-only modules in live Supabase mode to prevent dead 503 screens.
  const DEMO_ONLY_IDS = new Set(['offers', 'banners', 'coupons', 'reviews', 'customers', 'reports', 'users', 'audit-logs']);
  const visibleNav = ADMIN_NAV_ITEMS.filter((item) =>
    hasRoleAccess(admin?.role, item.roles) &&
    !(dataMode === 'supabase' && DEMO_ONLY_IDS.has(item.id))
  );
  const roleMeta = ROLE_BADGES[admin?.role] || {
    label: admin?.role,
    dept: admin?.department,
    color: 'bg-slate-100 text-slate-800',
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="px-2 py-4 border-b border-white/10 flex items-center justify-between gap-2">
        <div className={`flex items-center gap-2.5 min-w-0 ${collapsed && !isMobile ? 'justify-center w-full' : ''}`}>
          <img className="max-h-14 min-w-0 rounded-md bg-ivory p-1 object-contain"
            src={collapsed && !isMobile ? '/brand/mrcas-bazaar-icon.png' : '/brand/mrcas-bazaar-logo-full.png'}
            alt="MRCAS Bazaar" />
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-white/80 hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-ivory hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Role-Filtered Navigation */}
      <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon = ICONS[item.id] || LayoutDashboard;
          return (
            <NavLink
              key={item.id}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white/10 text-white shadow-[inset_3px_0_var(--color-gold)]'
                    : 'text-ivory hover:bg-white/10 hover:text-white'
                } ${collapsed && !isMobile ? 'justify-center' : ''}`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Storefront Link & Sign Out */}
      <div className="p-3 border-t border-white/10 space-y-2">
        {CUSTOMER_URL && <a
          href={CUSTOMER_URL}
          target="_blank"
          rel="noreferrer"
          className={`flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors ${
            collapsed && !isMobile ? 'px-2' : ''
          }`}
          title="Open Customer Storefront"
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          {(!collapsed || isMobile) && <span>Open Storefront</span>}
        </a>}

        <button
          type="button"
          onClick={handleSignOut}
          className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-ivory text-xs font-semibold transition-colors"
          title="Sign Out"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block bg-navy-950 text-white shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 bg-navy-950 text-white h-full shadow-2xl">
            {renderSidebarContent(true)}
          </div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-3 sm:px-6 h-16 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border truncate ${
                dataMode === 'supabase'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              {dataMode === 'supabase'
                ? (import.meta.env.MODE === 'staging' ? 'Supabase Staging' : 'Supabase Live Database')
                : 'Demo Data Store (Backend Synced)'}
            </span>
          </div>

          {/* Authenticated Admin Identity */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="text-right hidden sm:block min-w-0">
              <p className="text-sm font-bold text-navy-950 truncate">{admin?.fullName}</p>
              <p className="text-[11px] text-slate-500 truncate">{admin?.department}</p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold truncate ${roleMeta.color}`}
            >
              {roleMeta.label}
            </span>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  FolderTree,
  IndianRupee,
  Package,
  Percent,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useAdminAuth } from '../context/AdminAuthContext';
import { formatINR } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';

export default function OverviewPage() {
  const { admin } = useAdminAuth();
  const [data, setData] = useState(null);
  const [notice,setNotice]=useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    adminRequest('/admin/overview')
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => { if(active)setData(null); })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loading && !data) return <p role="alert">Dashboard unavailable. Check the API connection and reload.</p>;
  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Loading role-specific dashboard...
      </div>
    );
  }

  const { kpis, lowStockProducts, categoryBreakdown, recentOrders, recentActivity } = data;
  const maxCount = Math.max(1, ...categoryBreakdown.map((c) => c.productCount));

  const cards = [
    { label: 'Total Products', value: kpis.totalProducts, icon: Package, show: true },
    { label: 'Categories', value: kpis.totalCategories, icon: FolderTree, show: true },
    {
      label: 'Total Orders',
      value: kpis.totalOrders,
      icon: ShoppingBag,
      show: kpis.totalOrders !== null,
    },
    {
      label: data.dataMode==='supabase'?'COD collected':'Gross order value',
      value: kpis.totalRevenue !== null ? formatINR(kpis.totalRevenue) : null,
      icon: IndianRupee,
      show: kpis.totalRevenue !== null,
      accent: 'text-emerald-700',
    },
    {
      label: 'Pending Orders',
      value: kpis.pendingOrders,
      icon: ShoppingBag,
      show: kpis.pendingOrders !== null,
    },
    {
      label: 'Pending Custom Requests',
      value: kpis.pendingCustomRequests,
      icon: Sparkles,
      show: kpis.pendingCustomRequests !== null,
    },
    {
      label: 'Upcoming Bookings',
      value: kpis.upcomingBookings,
      icon: Calendar,
      show: kpis.upcomingBookings !== null,
    },
    { label: 'Low-Stock Items', value: kpis.lowStockCount, icon: AlertTriangle, show: true },
    { label: 'Active Offers', value: kpis.activeOffers, icon: Percent, show: true },
  ].filter((c) => c.show);

  return (
    <div className="space-y-6">
      {data.technical && <section className="bg-white border rounded-xl p-5 text-sm">
        <h2 className="font-bold">System monitoring</h2>
        <p>API uptime {data.technical.uptimeMinutes} minutes | Auth {data.technical.authentication} | Storage {data.technical.storage}</p>
        <p>Purchase guard {data.technical.purchasesBlocked?'on':'off'} | Submission guard {data.technical.submissionsBlocked?'on':'off'}</p>
        <button onClick={()=>window.location.reload()} className="underline">Refresh status</button>
        {!admin.viewOnly&&<button className="ml-4 underline" onClick={()=>adminRequest('/admin/technical/refresh',{method:'POST'})
          .then(()=>setNotice('Storefront refresh requested.')).catch(e=>setNotice(e.message))}>Refresh connected storefronts</button>}
        <p role="status">{notice}</p>
      </section>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">
            Welcome back, {admin?.fullName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {admin?.department} &bull; Role-tailored overview and pending tasks
          </p>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-slate-200 border-t-2 border-t-gold rounded-xl p-4 sm:p-5 space-y-3 shadow-2xs"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span className="truncate pr-1">{card.label}</span>
                <Icon className="h-4 w-4 text-navy-800 shrink-0" />
              </div>
              <p className={`text-xl sm:text-2xl font-semibold tabular-nums text-navy-950 ${card.accent || ''}`}>
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Role-Specific Recent Orders */}
      {recentOrders.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-bold text-base text-navy-950">Recent Orders</h2>
            <Link
              to="/orders"
              className="text-xs font-semibold text-navy-800 hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Order ID</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-semibold text-navy-950">
                      {ord.orderNumber}
                    </td>
                    <td className="px-5 py-3">{ord.customerName}</td>
                    <td className="px-5 py-3 font-semibold">{formatINR(ord.total)}</td>
                    <td className="px-5 py-3">
                      <StatusBadge label={ord.paymentStatus} />
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge label={ord.orderStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Charts + Low Stock + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-base text-navy-950">Catalogue by Category</h2>
          <div className="space-y-3">
            {categoryBreakdown.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>{item.name}</span>
                  <span>{item.productCount}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-navy-800"
                    style={{ width: `${(item.productCount / maxCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-navy-950">Low Stock Alerts</h2>
            {['super_admin', 'cdft_admin'].includes(admin?.role) && (
              <Link to="/inventory" className="text-xs font-semibold text-navy-800 hover:underline">
                Manage stock
              </Link>
            )}
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="text-sm text-slate-500">All ready-stock products have healthy levels.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockProducts.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 truncate pr-2">{p.name}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold shrink-0">
                    {p.stockQty} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-navy-800" />
            <h2 className="font-bold text-base text-navy-950">Recent Activity</h2>
          </div>
          <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
            {recentActivity.map((act) => (
              <div key={act.id} className="text-xs border-l-2 border-navy-700 pl-3 py-0.5">
                <p className="font-medium text-slate-800">{act.summary}</p>
                <p className="text-[11px] text-slate-400">
                  {act.adminEmail} &bull; {new Date(act.createdAt).toLocaleTimeString('en-IN')}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

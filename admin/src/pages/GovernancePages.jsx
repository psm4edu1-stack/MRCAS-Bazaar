import { useEffect, useState } from 'react';
import { Download, RotateCcw, ShieldCheck, UserPlus } from 'lucide-react';
import { adminRequest, getStoredToken } from '../services/apiClient';
import { API_URL } from '../config/roles';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';

export function CustomersPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    adminRequest('/admin/customers')
      .then((res) => setData(res))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  if (!data) return <div className="py-10 text-sm text-slate-500">Loading customers...</div>;

  if (data.anonymised) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Anonymised Customer Statistics</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Marketing role sees aggregate counts only (customer phone/email PII is protected).
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <span className="text-xs text-slate-500">Unique Customers</span>
            <p className="text-2xl font-bold text-navy-950 mt-1">{data.stats.uniqueCustomers}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <span className="text-xs text-slate-500">Repeat Customers</span>
            <p className="text-2xl font-bold text-navy-950 mt-1">{data.stats.repeatCustomers}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <span className="text-xs text-slate-500">Campus Pick-ups</span>
            <p className="text-2xl font-bold text-navy-950 mt-1">
              {data.stats.campusPickupOrders}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <span className="text-xs text-slate-500">Local Deliveries</span>
            <p className="text-2xl font-bold text-navy-950 mt-1">{data.stats.deliveryOrders}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Customer Directory</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Guest checkout customers aggregated from orders.
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Orders</th>
                <th className="px-5 py-3">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.customers.map((c) => (
                <tr key={c.phone}>
                  <td className="px-5 py-3.5 font-semibold text-navy-950">
                    {c.name}
                    {c.email && <span className="block text-xs text-slate-400">{c.email}</span>}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs">{c.phone}</td>
                  <td className="px-5 py-3.5">{c.ordersCount}</td>
                  <td className="px-5 py-3.5 font-semibold">{formatINR(c.totalSpent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ReportsPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [report, setReport] = useState(null);

  useEffect(() => {
    adminRequest('/admin/reports')
      .then((res) => setReport(res))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const exportCsv = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/orders/export/csv`, {
        headers: { Authorization: `Bearer ${getStoredToken()}` },
      });
      if (!res.ok) throw new Error('CSV export is restricted to Accounts and Super Admin.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mrcas-bazaar-financial-report.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Financial CSV downloaded');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (!report) return <div className="py-10 text-sm text-slate-500">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Analytics &amp; Reports</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {report.canSeeFinancials
              ? 'Full revenue, collection, and category performance reports.'
              : 'Operational volume & category metrics (revenue figures restricted to Accounts & Super Admin).'}
          </p>
        </div>
        {['super_admin', 'accounts_admin'].includes(admin?.role) && (
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 text-white text-sm font-semibold"
          >
            <Download className="h-4 w-4" /> Export Orders CSV
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <span className="text-xs text-slate-500">Total Orders</span>
          <p className="text-2xl font-bold text-navy-950 mt-1">{report.summary.totalOrders}</p>
        </div>
        {report.canSeeFinancials && (
          <>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <span className="text-xs text-slate-500">Gross Revenue</span>
              <p className="text-2xl font-bold text-navy-950 mt-1">
                {formatINR(report.summary.grossRevenue)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <span className="text-xs text-slate-500">Collected (Paid)</span>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                {formatINR(report.summary.collectedRevenue)}
              </p>
            </div>
          </>
        )}
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <span className="text-xs text-slate-500">Service Bookings</span>
          <p className="text-2xl font-bold text-navy-950 mt-1">
            {report.summary.serviceBookingsCount}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Listings</th>
                <th className="px-5 py-3">Units Sold</th>
                {report.canSeeFinancials && <th className="px-5 py-3">Revenue</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.byCategory.map((row) => (
                <tr key={row.category}>
                  <td className="px-5 py-3.5 font-semibold text-navy-950">{row.category}</td>
                  <td className="px-5 py-3.5">{row.prodCount}</td>
                  <td className="px-5 py-3.5">{row.unitsSold}</td>
                  {report.canSeeFinancials && (
                    <td className="px-5 py-3.5 font-semibold">{formatINR(row.revenue)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function UsersRolesPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'cdft_admin',
  });

  useEffect(() => {
    adminRequest('/admin/users')
      .then((res) => setUsers(res.users || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setUsers((prev) => [...prev, res.user]);
      setForm({ fullName: '', email: '', password: '', role: 'cdft_admin' });
      showToast(`Created administrator "${res.user.email}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateUser = async (user, patch) => {
    try {
      const res = await adminRequest(`/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      showToast(`Updated ${user.email}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Users &amp; Role Governance</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Only Super Admin (Computer Science) can create administrator accounts, assign roles, or
          deactivate access.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 text-sm"
      >
        <input
          type="text"
          required
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          placeholder="Full name"
          className="px-3 py-2 border border-slate-200 rounded-xl"
        />
        <input
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="name@mrcas.edu.in"
          className="px-3 py-2 border border-slate-200 rounded-xl"
        />
        <input
          type="password"
          required
          minLength={6}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          placeholder="Password (min 6)"
          className="px-3 py-2 border border-slate-200 rounded-xl"
        />
        <select
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
          className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
        >
          <option value="super_admin">Super Admin (CS)</option>
          <option value="cdft_admin">CDFT Admin</option>
          <option value="viscom_admin">VisCom Admin</option>
          <option value="marketing_admin">Marketing Admin</option>
          <option value="accounts_admin">Accounts Admin</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-navy-800 text-white font-semibold"
        >
          <UserPlus className="h-4 w-4" /> Create Admin
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Administrator</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Assigned Role</th>
                <th className="px-5 py-3 text-right">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-navy-950">{u.fullName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">{u.department}</td>
                  <td className="px-5 py-3.5">
                    <select
                      value={u.role}
                      disabled={u.id === admin?.id}
                      onChange={(e) => updateUser(u, { role: e.target.value })}
                      className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white disabled:opacity-60"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="cdft_admin">CDFT Admin</option>
                      <option value="viscom_admin">VisCom Admin</option>
                      <option value="marketing_admin">Marketing Admin</option>
                      <option value="accounts_admin">Accounts Admin</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      disabled={u.id === admin?.id}
                      onClick={() => updateUser(u, { isActive: !u.isActive })}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border disabled:opacity-50 ${
                        u.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function SettingsAdminPage() {
  const { dataMode } = useAdminAuth();
  const { showToast } = useToast();
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    adminRequest('/admin/settings')
      .then((res) => setSettings(res.settings))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      showToast('Store settings saved');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleResetDemo = async () => {
    try {
      const res = await adminRequest('/admin/demo-reset', { method: 'POST' });
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (!settings) return <div className="py-10 text-sm text-slate-500">Loading settings...</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Platform Settings</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Configure campus pick-up desk label, Madurai delivery fee, UPI ID, and WhatsApp number.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-sm"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number</label>
          <input
            type="text"
            value={settings.whatsappNumber}
            onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">College UPI ID</label>
          <input
            type="text"
            value={settings.upiId}
            onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Madurai Delivery Fee (₹)
          </label>
          <input
            type="number"
            min="0"
            value={settings.deliveryFee}
            onChange={(e) => setSettings({ ...settings, deliveryFee: e.target.value })}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Campus Pick-up Desk Label
          </label>
          <input
            type="text"
            value={settings.campusPickupLabel}
            onChange={(e) => setSettings({ ...settings, campusPickupLabel: e.target.value })}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-navy-800 text-white font-semibold"
        >
          Save Settings
        </button>
      </form>

      {dataMode === 'demo_store' && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="text-xs text-amber-900">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" /> Presentation Demo Store Reset
            </p>
            <p className="mt-1">
              Restore the shared backend demo store back to initial sample products and orders.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-900 text-white text-xs font-semibold shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
          </button>
        </div>
      )}
    </div>
  );
}

export function AuditLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    adminRequest('/admin/audit-logs')
      .then((res) => setLogs(res.auditLogs || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Security Audit Logs</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Chronological record of logins, order updates, product changes, and role governance.
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-5 py-3">
                    <span className="font-medium text-navy-950 block">{log.adminEmail}</span>
                    <span className="text-[11px] text-slate-400">{log.adminRole}</span>
                  </td>
                  <td className="px-5 py-3 font-mono font-semibold text-navy-800">{log.action}</td>
                  <td className="px-5 py-3 text-slate-700">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

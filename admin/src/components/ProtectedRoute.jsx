import { Navigate, Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { hasRoleAccess } from '../config/roles';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { admin, loading } = useAdminAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-600">Verifying administrator session...</div>
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !hasRoleAccess(admin.role, allowedRoles)) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-8 max-w-xl mx-auto my-10 text-center space-y-4 shadow-xs">
        <div className="h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-navy-950">Access Restricted (403)</h1>
        <p className="text-sm text-slate-600">
          Your department role (<strong>{admin.roleLabel || admin.role}</strong>) is not authorized
          to view or modify this module.
        </p>
        <Link
          to="/dashboard"
          className="inline-block px-5 py-2.5 rounded-xl bg-navy-800 text-white text-sm font-semibold hover:bg-navy-700"
        >
          Return to Overview
        </Link>
      </div>
    );
  }

  return children;
}

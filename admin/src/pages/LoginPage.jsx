import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';
import { adminRequest } from '../services/apiClient';

export default function LoginPage() {
  const { admin, authMode, login } = useAdminAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [demoAccounts, setDemoAccounts] = useState([]);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotReply, setForgotReply] = useState('');

  useEffect(() => {
    if (authMode === 'demo') {
      adminRequest('/admin/auth/demo-accounts')
        .then((res) => setDemoAccounts(res.accounts || []))
        .catch(() => setDemoAccounts([]));
    }
  }, [authMode]);

  if (admin) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const signedIn = await login({ email, password, rememberMe });
      showToast(`Welcome, ${signedIn.fullName} (${signedIn.roleLabel})`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail }),
      });
      setForgotReply(res.message);
    } catch (err) {
      setForgotReply(err.message || 'Could not process reset request.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 flex items-center justify-center p-4">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl overflow-hidden shadow-2xl border border-white/10">
        {/* Left VelvetAura-inspired Executive Panel */}
        <div className="lg:col-span-5 bg-navy-950 text-white p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-gold-500 text-navy-950 font-extrabold text-sm flex items-center justify-center">
                MB
              </div>
              <div>
                <span className="font-bold text-lg block leading-tight">MRCAS Bazaar</span>
                <span className="text-[11px] text-gold-100/80 uppercase tracking-wider">
                  Administration Portal
                </span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight pt-2">
              MRCAS Bazaar – Administration Portal
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Role-based campus enterprise management for Manikam Ramaswami College of Arts &amp;
              Science, Madurai.
            </p>
          </div>

          <div className="space-y-2.5 text-xs text-slate-300 border-t border-white/10 pt-5">
            <div className="flex items-center gap-2 text-white font-semibold">
              <ShieldCheck className="h-4 w-4 text-gold-500" />
              Authorised Personnel Only
            </div>
            <p>
              Roles are assigned strictly by Super Admin (Computer Science). Public administrator
              registration is disabled.
            </p>
          </div>
        </div>

        {/* Right Login Form + Optional Presentation Demo Accounts */}
        <div className="lg:col-span-7 p-6 sm:p-10 space-y-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-navy-950">Sign in to your account</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Your department role and permissions are verified automatically by the server.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@mrcas.edu.in"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs sm:text-sm">
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="accent-navy-800 h-4 w-4"
                />
                Remember me
              </label>

              <button
                type="button"
                onClick={() => {
                  setForgotEmail(email);
                  setForgotReply('');
                  setForgotOpen(true);
                }}
                className="font-semibold text-navy-800 hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-navy-800 hover:bg-navy-700 disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition-colors"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Clearly Labelled Demo Accounts (Only shown when live Supabase Auth is not configured) */}
          {authMode === 'demo' && demoAccounts.length > 0 && (
            <div className="border border-amber-200 bg-amber-50/70 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Demo Accounts (Presentation Mode Only — Not Production Auth)
              </div>
              <p className="text-[11px] text-amber-800">
                Click any department account below to populate its individual login credentials:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.demoPassword);
                    }}
                    className="text-left p-2.5 rounded-xl bg-white border border-amber-200/80 hover:border-navy-700 transition-colors"
                  >
                    <p className="text-xs font-bold text-navy-950">{acc.roleLabel}</p>
                    <p className="text-[11px] text-slate-600 truncate">{acc.email}</p>
                    <p className="text-[10px] text-slate-400 font-mono">Pass: {acc.demoPassword}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-navy-950">Reset Administrator Password</h3>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleForgotSubmit} className="space-y-3">
              <input
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="Enter your administrator email"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
              />
              {forgotReply && (
                <p className="text-xs text-navy-900 bg-navy-50 border border-navy-100 rounded-xl p-3">
                  {forgotReply}
                </p>
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-navy-800 text-white text-sm font-semibold"
              >
                Request Reset
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

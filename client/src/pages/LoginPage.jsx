import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ErrorBanner } from '../components/Feedback';
import { getErrorMessage } from '../services/api';

const LOGIN_TABS = {
  customer: {
    role: 'customer',
    label: 'Customer Login',
    subtitle: 'Order from nearby shops with live stock & instant tracking',
    icon: ShoppingBag,
    demoLabel: 'Sign in as Demo Customer',
    demoEmail: 'customer@vendorpulse.local',
    demoPassword: 'customer123',
    placeholder: 'customer@example.com',
  },
  vendor: {
    role: 'vendor',
    label: 'Vendor Login',
    subtitle: 'Manage your store, live inventory & incoming orders',
    icon: Store,
    demoLabel: 'Sign in as Demo Vendor',
    demoEmail: 'vendor@vendorpulse.local',
    demoPassword: 'vendor123',
    placeholder: 'vendor@example.com',
  },
};

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [activeRole, setActiveRole] = useState('customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const tab = LOGIN_TABS[activeRole];
  const TabIcon = tab.icon;

  const redirectAfterLogin = (user) => {
    if (user.role === 'vendor') {
      navigate('/dashboard', { replace: true });
      return;
    }
    if (location.state?.from && location.state.from !== '/dashboard') {
      navigate(location.state.from, { replace: true });
      return;
    }
    navigate('/', { replace: true });
  };

  const handleSwitchTab = (nextRole) => {
    if (nextRole === activeRole) return;
    setActiveRole(nextRole);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const user = await login(email.trim(), password, activeRole);
      toast.success(`Welcome back, ${user.name}!`);
      redirectAfterLogin(user);
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    if (submitting || demoLoading) return;
    setEmail(tab.demoEmail);
    setPassword(tab.demoPassword);
    setError('');
    setDemoLoading(true);

    try {
      const user = await login(tab.demoEmail, tab.demoPassword, activeRole);
      toast.success(`Signed in as ${user.name} (${user.role}).`);
      redirectAfterLogin(user);
    } catch (err) {
      setError(getErrorMessage(err, `Failed to sign in as demo ${activeRole}.`));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center px-4 py-10 sm:px-6">
      <div className="grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-5">
        {/* Left Brand Panel */}
        <div className="relative hidden flex-col justify-between bg-slate-900 p-10 text-white lg:col-span-2 lg:flex">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              Hyperlocal Quick Commerce
            </span>
            <h2 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight">
              {activeRole === 'vendor'
                ? 'Run your neighborhood storefront in real time.'
                : 'Essentials from nearby shops, in minutes.'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {activeRole === 'vendor'
                ? 'Manage live stock levels, process Blinkit-style packing timelines, and track daily revenue.'
                : 'Live neighborhood inventory, instant ordering, and real-time order tracking from packing to doorstep.'}
            </p>
          </div>

          <div className="space-y-3 border-t border-white/10 pt-6 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <User className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Role-verified Customer &amp; Vendor access</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Server-verified pricing &amp; transactional stock checks</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-6 sm:p-10 lg:col-span-3">
          <div className="mx-auto max-w-md">
            {/* Two-Tab Role Switcher */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1.5">
              {Object.values(LOGIN_TABS).map((item) => {
                const Icon = item.icon;
                const active = activeRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleSwitchTab(item.role)}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all sm:text-sm ${
                      active
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Active Tab Heading */}
            <div className="mt-6 flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-900">
                <TabIcon className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                  {tab.label}
                </h1>
                <p className="mt-0.5 text-xs text-slate-600">{tab.subtitle}</p>
              </div>
            </div>

            {/* Single Matching Demo Quick-Fill Button */}
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Demo Account
                  </p>
                  <p className="truncate font-mono text-xs text-slate-700">{tab.demoEmail}</p>
                  <p className="font-mono text-[11px] text-slate-500">
                    Password: {tab.demoPassword}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={submitting || demoLoading}
                  onClick={handleDemoLogin}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 shadow-xs transition hover:border-slate-300 hover:bg-slate-100 disabled:opacity-60"
                >
                  {demoLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  ) : (
                    <TabIcon className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  {demoLoading ? 'Signing in...' : tab.demoLabel}
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <ErrorBanner message={error} onDismiss={() => setError('')} />

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={tab.placeholder}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || demoLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    {tab.label}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-semibold text-slate-900 underline underline-offset-2 hover:text-emerald-700"
              >
                Create account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

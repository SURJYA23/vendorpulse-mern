import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  KeyRound,
  Lock,
  Mail,
  ShoppingBag,
  Store,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/Feedback';
import { getErrorMessage } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'customer',
    inviteCode: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        inviteCode: form.inviteCode.trim(),
      });
      navigate(user.role === 'vendor' ? '/dashboard' : '/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center px-4 py-10 sm:px-6">
      <div className="grid w-full overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm lg:grid-cols-5">
        {/* Left Brand Panel */}
        <div className="relative hidden flex-col justify-between bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 p-10 text-white lg:col-span-2 lg:flex">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
              Get Started in Seconds
            </span>
            <h2 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight">
              One platform for shoppers &amp; local stores.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-50/90">
              Create a customer account to order essentials instantly, or sign up as a vendor to
              publish live inventory and fulfill nearby orders.
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 p-4 text-xs text-emerald-50 backdrop-blur-xs">
            <p className="font-semibold text-white">Tip for vendors</p>
            <p className="mt-1 text-emerald-50/90">
              After registering, you can add your shop location and start listing products right
              from your Vendor Dashboard.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 lg:col-span-3">
          <div className="mx-auto max-w-md">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Create your account
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Choose your role and start using VendorPulse.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <ErrorBanner message={error} onDismiss={() => setError('')} />

              {/* Role Toggle */}
              <div>
                <span className="block text-sm font-medium text-slate-700">I am joining as</span>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {[
                    {
                      value: 'customer',
                      title: 'Customer',
                      desc: 'Order from local shops',
                      icon: ShoppingBag,
                    },
                    {
                      value: 'vendor',
                      title: 'Vendor',
                      desc: 'Sell & manage inventory',
                      icon: Store,
                    },
                  ].map((option) => {
                    const active = form.role === option.value;
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, role: option.value }))}
                        className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? 'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-500/20'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-bold ${
                              active ? 'text-emerald-900' : 'text-slate-900'
                            }`}
                          >
                            {option.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-tight text-slate-500">
                            {option.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Priya Sharma"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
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
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>
              </div>

              {form.role === 'vendor' && (
                <div>
                  <p className="mb-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    New shop owners can register directly in demo mode to create a store and manage
                    inventory.
                  </p>
                  <label htmlFor="inviteCode" className="block text-sm font-medium text-slate-700">
                    Invite Code{' '}
                    <span className="text-xs font-normal text-slate-500">
                      (optional in demo mode)
                    </span>
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="inviteCode"
                      name="inviteCode"
                      type="text"
                      value={form.inviteCode}
                      onChange={handleChange}
                      placeholder="Only required when invite enforcement is enabled"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Creating account...' : 'Create account'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

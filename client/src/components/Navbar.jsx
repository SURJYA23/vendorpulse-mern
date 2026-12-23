import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Clock,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  ShoppingBag,
  Store,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCartBadge } from '../context/CartContext';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { cartCount, activeVendorId } = useCartBadge();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 ${
      isActive
        ? 'bg-emerald-50 text-emerald-700 shadow-xs ring-1 ring-emerald-200/70'
        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand Logo + Location & ETA Pill */}
        <div className="flex items-center gap-3.5">
          <Link
            to="/"
            className="group flex items-center gap-2.5 font-extrabold tracking-tight text-slate-900"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-500/25 transition-transform duration-200 group-hover:scale-105">
              <Zap className="h-4.5 w-4.5 fill-white" strokeWidth={2.2} />
            </span>
            <span className="text-lg leading-none">
              Vendor<span className="text-emerald-600">Pulse</span>
            </span>
          </Link>

          <div className="hidden items-center gap-2 rounded-full border border-emerald-200/70 bg-emerald-50/80 px-3 py-1 text-xs font-medium text-emerald-800 md:inline-flex">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Clock className="h-3.5 w-3.5 text-emerald-600" />
              Delivering in 15–25 mins
            </span>
            <span className="text-emerald-300">•</span>
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <MapPin className="h-3 w-3" />
              Indiranagar
            </span>
          </div>
        </div>

        {/* Nav Items + Cart + Role Pill + Logout */}
        <nav className="flex items-center gap-1 sm:gap-1.5">
          <NavLink to="/" className={navLinkClass} end>
            <Home className="h-4 w-4" />
            <span className="hidden sm:inline">Home</span>
          </NavLink>

          {isAuthenticated && user.role === 'customer' && (
            <>
              <NavLink to="/orders" className={navLinkClass}>
                <Package className="h-4 w-4" />
                <span className="hidden sm:inline">My Orders</span>
              </NavLink>

              <Link
                to={activeVendorId ? `/vendor/${activeVendorId}` : '/'}
                className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-sm font-medium text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50/60 hover:text-emerald-700"
                title="Cart"
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="hidden md:inline">Cart</span>
                {cartCount > 0 && (
                  <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white">
                    {cartCount}
                  </span>
                )}
              </Link>
            </>
          )}

          {isAuthenticated && user.role === 'vendor' && (
            <NavLink to="/dashboard" className={navLinkClass}>
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </NavLink>
          )}

          <div className="ml-1 flex items-center gap-2 border-l border-slate-200/80 pl-2 sm:ml-2 sm:pl-3">
            {isAuthenticated ? (
              <>
                <div className="hidden items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-1 sm:inline-flex">
                  {user.role === 'vendor' ? (
                    <Store className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-sky-600" />
                  )}
                  <span className="text-xs font-semibold text-slate-800">{user.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      user.role === 'vendor'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  title="Logout"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden md:inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

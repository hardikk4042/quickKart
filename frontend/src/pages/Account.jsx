// src/pages/Account.jsx
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Package, Heart, Bell, UserCheck, LogOut, ChevronRight } from 'lucide-react';
import useAuthStore from '@store/authStore';
import { useAuth } from '@hooks/useAuth';
import { userAPI } from '@services/user.api';
import { formatDate } from '@utils/format';

const MENU = [
  { icon: MapPin,    label: 'Addresses',      to: '/account/addresses', sub: 'Manage delivery addresses' },
  { icon: Package,   label: 'My Orders',      to: '/orders',            sub: 'Track & manage orders' },
  { icon: Heart,     label: 'Wishlist',       to: '/wishlist',          sub: 'Saved products' },
  { icon: Bell,      label: 'Notifications',  to: '/notifications',     sub: 'Live order activity alerts' },
  { icon: UserCheck, label: 'Edit Profile',   to: '/account/edit',      sub: 'Update name, phone & avatar' },
];

export default function Account() {
  const { isLoggedIn, user, updateUser } = useAuthStore();
  const { logout } = useAuth();

  useEffect(() => {
    document.title = 'My Account — QuickKart';
    if (isLoggedIn) {
      userAPI.getMe().then((u) => updateUser(u)).catch(() => {});
    }
  }, [isLoggedIn, updateUser]);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8">
      <h1 className="text-2xl font-bold text-dark-900 mb-6">My Account</h1>

      {isLoggedIn && user ? (
        <div className="bg-gradient-to-br from-dark-900 to-dark-800 rounded-3xl p-6 mb-6 text-white shadow-card">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-brand-500 rounded-2xl flex items-center justify-center text-2xl font-extrabold text-dark-900 flex-shrink-0">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover rounded-2xl" />
              ) : (
                user.name?.[0]?.toUpperCase() || '?'
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold truncate">{user.name}</h2>
              <p className="text-dark-300 text-sm truncate">{user.email}</p>
              <p className="text-dark-300 text-sm">{user.phone || 'No phone added'}</p>
            </div>
            <Link to="/account/edit" className="flex-shrink-0 px-3.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-semibold transition-colors">
              Edit
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-4 mt-5 pt-5 border-t border-white/10">
            {[
              { label: 'Orders',       value: user.totalOrders ?? 0 },
              { label: 'Role',         value: user.role || 'CUSTOMER' },
              { label: 'Member since', value: user.createdAt ? formatDate(user.createdAt) : '—' },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-sm font-bold text-brand-400 truncate">{s.value}</p>
                <p className="text-xs text-dark-300">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-brand-50 border border-brand-200 rounded-2xl p-5 mb-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-dark-900">Sign in to QuickKart</h2>
            <p className="text-xs text-dark-600 mt-0.5">Access your saved addresses, live orders, and wishlist.</p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Link to="/register" className="btn-secondary text-xs px-3.5 py-2">Register</Link>
            <Link to="/login" className="btn-primary text-xs px-4 py-2">Login</Link>
          </div>
        </div>
      )}

      {/* Menu */}
      <div className="bg-white rounded-3xl shadow-card overflow-hidden mb-4 border border-dark-100">
        {MENU.map((item, i) => (
          <Link
            key={item.label}
            to={item.to}
            className={`flex items-center gap-4 px-5 py-4 hover:bg-dark-50 transition-colors
                        ${i < MENU.length - 1 ? 'border-b border-dark-50' : ''}`}
          >
            <div className="w-10 h-10 bg-dark-50 rounded-xl flex items-center justify-center flex-shrink-0">
              <item.icon size={18} className="text-dark-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-dark-900 text-sm">{item.label}</p>
              <p className="text-xs text-dark-400">{item.sub}</p>
            </div>
            <ChevronRight size={16} className="text-dark-300 flex-shrink-0" />
          </Link>
        ))}
      </div>

      {/* Logout */}
      {isLoggedIn && (
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl border-2 border-error/30
                     text-error hover:bg-red-50 font-semibold text-sm transition-all"
        >
          <LogOut size={16} /> Logout
        </button>
      )}
    </div>
  );
}

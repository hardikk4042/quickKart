// src/admin/AdminLayout.jsx
import { useState } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Package, Grid3x3, Store, Layers,
  ShoppingBag, Tag, Truck, BarChart2, Settings, Zap, LogOut, Menu, X, ChevronRight
} from 'lucide-react';
import useAuthStore from '@store/authStore';

const NAV = [
  { to: '/admin',              icon: LayoutDashboard, label: 'Dashboard'        },
  { to: '/admin/orders',       icon: ShoppingBag,     label: 'Orders'           },
  { to: '/admin/products',     icon: Package,         label: 'Products'         },
  { to: '/admin/categories',   icon: Grid3x3,         label: 'Categories'       },
  { to: '/admin/users',        icon: Users,           label: 'Users'            },
  { to: '/admin/inventory',    icon: Layers,          label: 'Inventory'        },
  { to: '/admin/coupons',      icon: Tag,             label: 'Coupons'          },
  { to: '/admin/stores',       icon: Store,           label: 'Stores'           },
  { to: '/admin/delivery',     icon: Truck,           label: 'Delivery'         },
  { to: '/admin/analytics',    icon: BarChart2,       label: 'Analytics'        },
  { to: '/admin/settings',     icon: Settings,        label: 'Settings'         },
];

export default function AdminLayout() {
  const { pathname } = useLocation();
  const { user, clearUser } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const logout = () => { clearUser(); localStorage.removeItem('qk_token'); navigate('/login'); };

  const isActive = (to) => to === '/admin' ? pathname === '/admin' : pathname.startsWith(to);

  const Sidebar = () => (
    <aside className="w-64 bg-[#0D0D0D] h-screen flex flex-col border-r border-white/10">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-white/10">
        <div className="w-9 h-9 bg-[#C7F249] rounded-xl flex items-center justify-center flex-shrink-0">
          <Zap size={18} fill="currentColor" className="text-[#0D0D0D]" />
        </div>
        <div>
          <p className="font-display font-bold text-white text-sm leading-tight">QuickKart</p>
          <p className="font-mono-num text-[#C7F249] text-[10px] uppercase tracking-widest">Admin HQ</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {NAV.map(({ to, icon: Icon, label }) => (
          <Link key={to} to={to}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm font-semibold transition-all duration-200
                        ${isActive(to) ? 'bg-[#C7F249] text-[#0D0D0D]' : 'text-white/65 hover:bg-white/10 hover:text-white'}`}
          >
            <Icon size={16} />
            {label}
          </Link>
        ))}
      </nav>

      {/* User */}
      <div className="p-4 border-t border-dark-700">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 bg-brand-100 rounded-lg flex items-center justify-center font-bold text-brand-700 text-sm">
            {user?.name?.[0]?.toUpperCase() || 'A'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-semibold truncate">{user?.name || 'Admin'}</p>
            <p className="text-dark-400 text-xs truncate">{user?.email}</p>
          </div>
        </div>
        <button onClick={logout} className="w-full flex items-center gap-2 px-3 py-2 text-dark-400 hover:text-white hover:bg-dark-700 rounded-xl text-xs font-medium transition-colors">
          <LogOut size={14} /> Logout
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-white">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-shrink-0">
        <Sidebar />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50">
            <Sidebar />
          </div>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white/85 backdrop-blur-xl border-b border-black/[0.06] px-4 sm:px-6 h-14 flex items-center justify-between flex-shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 hover:bg-black/[0.04] rounded-xl">
            <Menu size={20} />
          </button>
          <nav className="hidden sm:flex items-center gap-1.5 font-mono-num text-xs text-dark-400">
            <span>ADMIN</span>
            <ChevronRight size={12} />
            <span className="text-dark-900 font-bold uppercase">
              {pathname.split('/').pop() || 'Dashboard'}
            </span>
          </nav>
          <div className="flex items-center gap-2 ml-auto">
            <Link to="/" target="_blank" className="text-xs font-bold text-dark-900 hover:bg-[#0D0D0D] hover:text-white border border-black/[0.1] px-3.5 py-1.5 rounded-full transition-colors">
              View Store ↗
            </Link>
          </div>
        </header>

        {/* Content */}
        <main key={pathname} className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white page-enter">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

// Finalized admin panel components

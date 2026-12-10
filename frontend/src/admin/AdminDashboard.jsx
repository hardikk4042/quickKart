// src/admin/AdminDashboard.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag, Users, TrendingUp, AlertTriangle, ArrowUpRight, ArrowDownRight, Package,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { adminAPI } from '@services/admin.api';
import { statusColor, statusLabel, timeAgo } from '@utils/format';

function StatCard({ stat }) {
  const { label, value, sub, icon: Icon, trend, color, iconColor } = stat;
  return (
    <div className="spotlight-card bg-white rounded-[24px] border border-black/[0.07] p-5 flex items-start gap-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:-translate-y-0.5 transition-transform duration-300">
      <div className={`${color} p-3 rounded-2xl flex-shrink-0`}>
        <Icon size={20} className={iconColor} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-mono-num text-2xl font-bold text-dark-900">{value}</p>
        <p className="font-display text-sm font-semibold text-dark-600">{label}</p>
        <div className={`flex items-center gap-1 text-xs mt-1 font-medium ${trend === 'up' ? 'text-green-600' : 'text-amber-600'}`}>
          {trend === 'up' ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {sub}
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Admin Dashboard — QuickKart';
    adminAPI.getDashboardStats()
      .then(setDashboard)
      .catch(() => setDashboard(null))
      .finally(() => setLoading(false));
  }, []);

  const stats = dashboard?.stats || {
    totalOrders: 0,
    todayRevenueRupees: 0,
    weeklyRevenueRupees: 0,
    activeUsers: 0,
    totalProducts: 0,
    lowStockItems: 0,
  };

  const cards = [
    {
      label: 'Total Orders',
      value: loading ? '—' : stats.totalOrders.toLocaleString('en-IN'),
      sub: 'Live database orders',
      icon: ShoppingBag,
      trend: 'up',
      color: 'bg-blue-50',
      iconColor: 'text-blue-500',
    },
    {
      label: 'Weekly Revenue',
      value: loading ? '—' : `₹${stats.weeklyRevenueRupees.toLocaleString('en-IN')}`,
      sub: `Today: ₹${stats.todayRevenueRupees.toLocaleString('en-IN')}`,
      icon: TrendingUp,
      trend: 'up',
      color: 'bg-green-50',
      iconColor: 'text-green-500',
    },
    {
      label: 'Active Users',
      value: loading ? '—' : stats.activeUsers.toLocaleString('en-IN'),
      sub: `${stats.totalProducts} active catalog SKUs`,
      icon: Users,
      trend: 'up',
      color: 'bg-purple-50',
      iconColor: 'text-purple-500',
    },
    {
      label: 'Low Stock Alerts',
      value: loading ? '—' : stats.lowStockItems,
      sub: stats.lowStockItems > 0 ? 'Needs restocking' : 'All inventory healthy',
      icon: AlertTriangle,
      trend: stats.lowStockItems > 0 ? 'down' : 'up',
      color: 'bg-amber-50',
      iconColor: 'text-amber-500',
    },
  ];

  const revenueSeries = dashboard?.revenueSeries || [];
  const categoryBreakdown = dashboard?.categoryBreakdown || [];
  const recentOrders = dashboard?.recentOrders || [];

  return (
    <div className="space-y-6 page-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">CONTROL CENTER</p>
          <h1 className="font-display text-3xl font-bold text-dark-900">
            Admin <span className="font-serif-italic font-normal text-4xl text-dark-700">Overview</span>
          </h1>
          <p className="text-dark-400 text-sm mt-1">Real-time store metrics, revenue velocity &amp; order pulse from Neon PostgreSQL.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/users" className="btn-secondary text-xs px-4 py-2">Manage Users</Link>
          <Link to="/admin/orders" className="btn-primary text-xs px-4 py-2">View Orders</Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((s) => <StatCard key={s.label} stat={s} />)}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-[24px] border border-black/[0.07] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <h2 className="font-bold text-dark-900 mb-4">7-Day Revenue &amp; Orders</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={revenueSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#888' }} />
              <YAxis tick={{ fontSize: 11, fill: '#888' }} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                formatter={(v, n) => [n === 'revenue' ? `₹${Number(v).toLocaleString('en-IN')}` : v, n === 'revenue' ? 'Revenue' : 'Orders']}
              />
              <Line type="monotone" dataKey="revenue" stroke="#0D0D0D" strokeWidth={3} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="orders" stroke="#22C55E" strokeWidth={2} dot={false} strokeDasharray="4 2" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-[24px] border border-black/[0.07] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <h2 className="font-bold text-dark-900 mb-4">Top Categories by SKU Count</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={categoryBreakdown} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                {categoryBreakdown.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip formatter={(v) => [`${v} SKUs`, 'Catalog']} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Live Recent Orders */}
      <div className="bg-white rounded-[24px] border border-black/[0.07] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-dark-900 flex items-center gap-2">
            <Package size={16} /> Recent Orders
          </h2>
          <Link to="/admin/orders" className="text-xs font-bold text-dark-700 hover:underline">View all →</Link>
        </div>
        {recentOrders.length === 0 ? (
          <p className="text-sm text-dark-400 py-6 text-center">No orders placed yet.</p>
        ) : (
          <div className="divide-y divide-black/[0.05]">
            {recentOrders.map((o) => (
              <div key={o.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-mono-num font-bold text-dark-900">#{o.orderNumber}</p>
                  <p className="text-xs text-dark-400">{o.customerName} · {timeAgo(o.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusColor(o.status)}`}>
                    {statusLabel(o.status)}
                  </span>
                  <span className="font-mono-num font-bold text-dark-900">₹{o.amountRupees}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

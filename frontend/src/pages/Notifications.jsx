// src/pages/Notifications.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Package } from 'lucide-react';
import { orderAPI } from '@services/order.api';
import useAuthStore from '@store/authStore';
import { statusLabel, timeAgo } from '@utils/format';
import EmptyState from '@components/common/EmptyState';

export default function Notifications() {
  const { isLoggedIn } = useAuthStore();
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Notifications — QuickKart';
    if (!isLoggedIn) {
      setNotifs([]);
      return;
    }

    let active = true;
    setLoading(true);
    orderAPI.getOrders()
      .then((res) => {
        if (!active) return;
        const orders = res?.orders || [];
        const items = orders.map((order) => ({
          id: order.id,
          title: `Order #${order.orderNumber} — ${statusLabel(order.status)}`,
          body: `${order.items?.length || 1} item(s) · Total ₹${order.pricing?.total ?? order.total ?? 0}`,
          time: order.updatedAt || order.createdAt,
          to: `/track/${order.id}`,
          read: ['DELIVERED', 'CANCELLED'].includes(order.status),
        }));
        setNotifs(items);
      })
      .catch(() => {
        if (active) setNotifs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [isLoggedIn]);

  const markAllRead = () => setNotifs((n) => n.map((x) => ({ ...x, read: true })));
  const markRead = (id) => setNotifs((n) => n.map((x) => (x.id === id ? { ...x, read: true } : x)));
  const unread = notifs.filter((n) => !n.read).length;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-dark-900 flex items-center gap-2">
          <Bell size={22} /> Notifications
          {unread > 0 && (
            <span className="text-xs bg-error text-white px-2.5 py-0.5 rounded-full font-semibold">
              {unread}
            </span>
          )}
        </h1>
        {unread > 0 && (
          <button
            onClick={markAllRead}
            className="flex items-center gap-1.5 text-sm text-brand-600 font-semibold hover:text-brand-700"
          >
            <Check size={14} /> Mark all read
          </button>
        )}
      </div>

      {!isLoggedIn ? (
        <EmptyState
          type="notif"
          title="Sign in for order alerts"
          subtitle="Live order packing and delivery notifications appear here once you sign in."
          actionHref="/login"
          actionLabel="Login"
        />
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-dark-100 animate-pulse" />
          ))}
        </div>
      ) : notifs.length === 0 ? (
        <EmptyState type="notif" title="No notifications yet" subtitle="Your live order updates will appear here." />
      ) : (
        <div className="space-y-2">
          {notifs.map((n) => (
            <Link
              key={n.id}
              to={n.to}
              onClick={() => markRead(n.id)}
              className={`w-full flex items-start gap-4 p-4 rounded-2xl text-left transition-all border ${
                n.read ? 'bg-white border-dark-100' : 'bg-brand-50/70 border-brand-200'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${n.read ? 'bg-dark-100 text-dark-600' : 'bg-brand-100 text-dark-900'}`}>
                <Package size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-semibold ${n.read ? 'text-dark-700' : 'text-dark-900'}`}>{n.title}</p>
                <p className="text-xs text-dark-500 mt-0.5 leading-relaxed">{n.body}</p>
                {n.time && <p className="text-xs text-dark-400 mt-1">{timeAgo(n.time)}</p>}
              </div>
              {!n.read && <div className="w-2 h-2 bg-brand-500 rounded-full flex-shrink-0 mt-1.5" />}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

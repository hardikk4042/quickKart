/**
 * @file StoreDashboard.jsx
 * @description Store Manager Overview Dashboard component.
 * Displays assigned store info, live store order statistics, and incoming store orders.
 */
import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Clock, CheckCircle, AlertTriangle, Store, Navigation } from 'lucide-react';
import LocationPickerModal from '@components/maps/LocationPickerModal';
import { statusColor, statusLabel } from '@utils/format';
import { storeService } from '@services/store.api';
import { orderAPI } from '@services/order.api';
import toast from 'react-hot-toast';

const NEXT_STEP = {
  CONFIRMED:        { status: 'PACKING',          label: 'Mark Packing' },
  PACKING:          { status: 'READY_FOR_PICKUP', label: 'Ready for Pickup' },
  READY_FOR_PICKUP: { status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  OUT_FOR_DELIVERY: { status: 'DELIVERED',        label: 'Mark Delivered' },
};

export default function StoreDashboard() {
  const [store, setStore] = useState(null);
  const [allStores, setAllStores] = useState(false);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [storeRes, ordersRes] = await Promise.all([
        storeService.getStores(),
        orderAPI.getStoreOrders().catch(() => ({ orders: [], store: null })),
      ]);

      const resolvedStore =
        ordersRes.store ||
        (storeRes.stores && storeRes.stores.length > 0 ? storeRes.stores[0] : null);
      setStore(resolvedStore);
      setAllStores(Boolean(ordersRes.allStores));
      setOrders(ordersRes.orders || []);
    } catch {
      toast.error('Failed to load store information');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Store Dashboard — QuickKart';
    fetchData();
  }, [fetchData]);

  const handleAdvance = async (order, nextStatus) => {
    setUpdatingId(order.id);
    try {
      const updated = await orderAPI.updateStoreOrderStatus(order.id, { status: nextStatus });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      toast.success(`Order #${updated.orderNumber} → ${statusLabel(updated.status)}`);
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  const stats = [
    { label: 'Total Store Orders', value: orders.length, icon: ShoppingBag, color: 'bg-blue-50 text-blue-600' },
    { label: 'New / Confirmed', value: orders.filter((o) => o.status === 'CONFIRMED').length, icon: Clock, color: 'bg-amber-50 text-amber-600' },
    { label: 'Packing / Ready', value: orders.filter((o) => ['PACKING', 'READY_FOR_PICKUP'].includes(o.status)).length, icon: ShoppingBag, color: 'bg-purple-50 text-purple-600' },
    { label: 'Delivered', value: orders.filter((o) => o.status === 'DELIVERED').length, icon: CheckCircle, color: 'bg-green-50 text-green-600' },
  ];

  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status));

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">OPERATIONS</p>
          <h1 className="font-display text-3xl font-bold text-dark-900">
            Store <span className="font-serif-italic font-normal text-4xl text-dark-700">Dashboard</span>
          </h1>
        </div>
        <Link to="/store/orders" className="btn-primary text-xs px-4 py-2.5">
          Manage All Store Orders
        </Link>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-5 text-center">Loading store data...</div>
      ) : store ? (
        <div className="bg-white rounded-2xl shadow-card p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border border-dark-100">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Store size={24} />
            </div>
            <div>
              <h2 className="font-bold text-lg text-dark-900">
                {allStores ? 'All Stores Order Management' : store.name}
              </h2>
              {allStores ? (
                <p className="text-sm text-dark-500">Viewing and managing orders across all QuickKart stores</p>
              ) : store.addressLine && (
                <p className="text-sm text-dark-500">
                  {store.addressLine}, {store.city}, {store.state} - {store.pincode}
                </p>
              )}
            </div>
          </div>
          {store.latitude && store.longitude && (
            <button
              onClick={() => setShowMap(true)}
              className="btn-secondary flex items-center gap-2 text-brand-700 hover:text-brand-800"
            >
              <Navigation size={16} /> View Location
            </button>
          )}
        </div>
      ) : (
        <div className="bg-red-50 text-red-600 p-5 rounded-2xl shadow-card border border-red-100 flex items-center gap-3">
          <AlertTriangle size={20} />
          <p className="font-semibold text-sm">You are not assigned to any store yet. Please contact the administrator.</p>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-2xl shadow-card p-4">
            <div className={`inline-flex p-2.5 rounded-xl mb-3 ${s.color}`}>
              <s.icon size={18} />
            </div>
            <p className="text-2xl font-extrabold text-dark-900">{s.value}</p>
            <p className="text-xs text-dark-500 font-medium">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl shadow-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-dark-900">Active Incoming Orders</h2>
          <Link to="/store/orders" className="text-xs font-semibold text-brand-600 hover:underline">
            View all →
          </Link>
        </div>

        {activeOrders.length === 0 ? (
          <p className="text-sm text-dark-400 py-4 text-center">No active orders waiting at this store.</p>
        ) : (
          <div className="space-y-3">
            {activeOrders.slice(0, 8).map((o) => {
              const next = NEXT_STEP[o.status];
              return (
                <div key={o.id} className="flex items-center gap-4 p-3 bg-dark-50 rounded-xl">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-dark-900 text-sm">#{o.orderNumber}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${statusColor(o.status)}`}>
                        {statusLabel(o.status)}
                      </span>
                    </div>
                    <p className="text-xs text-dark-500">
                      {o.customer?.name || 'Customer'} · {o.items?.length} item(s) · ₹{o.pricing?.total}
                    </p>
                  </div>
                  {next && (
                    <button
                      type="button"
                      disabled={updatingId === o.id}
                      onClick={() => handleAdvance(o, next.status)}
                      className="btn-primary text-xs px-3 py-1.5 flex-shrink-0 disabled:opacity-50"
                    >
                      {updatingId === o.id ? '...' : next.label}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showMap && (
        <LocationPickerModal
          isOpen={showMap}
          onClose={() => setShowMap(false)}
          readOnly={true}
          initialValues={{ latitude: store?.latitude, longitude: store?.longitude }}
        />
      )}
    </div>
  );
}

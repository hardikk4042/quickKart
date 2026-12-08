// src/storeManager/StoreOrders.jsx
import { useEffect, useState, useCallback } from 'react';
import { Eye, Search, RefreshCw, Store, X } from 'lucide-react';
import { orderAPI } from '@services/order.api';
import { formatDate, formatTime, statusLabel, statusColor } from '@utils/format';
import toast from 'react-hot-toast';

const NEXT_TRANSITIONS = {
  CREATED:          ['CONFIRMED', 'CANCELLED'],
  PAYMENT_PENDING:  ['CONFIRMED', 'CANCELLED'],
  CONFIRMED:        ['PACKING', 'CANCELLED'],
  PACKING:          ['READY_FOR_PICKUP', 'CANCELLED'],
  READY_FOR_PICKUP: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED:        [],
  CANCELLED:        [],
  PAYMENT_FAILED:   [],
  REFUNDED:         [],
};

const ACTION_LABELS = {
  CONFIRMED:        'Confirm',
  PACKING:          'Mark Packing',
  READY_FOR_PICKUP: 'Ready for Pickup',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED:        'Mark Delivered',
  CANCELLED:        'Cancel',
};

export default function StoreOrders() {
  const [orders, setOrders] = useState([]);
  const [store, setStore] = useState(null);
  const [allStores, setAllStores] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await orderAPI.getStoreOrders({
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(query.trim() ? { q: query.trim() } : {}),
      });
      setOrders(data.orders);
      setStore(data.store);
      setAllStores(Boolean(data.allStores));
    } catch (err) {
      setError(err.message || 'Failed to load store orders');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, query]);

  useEffect(() => {
    document.title = 'Store Orders — QuickKart';
    loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (order, nextStatus) => {
    setUpdatingId(order.id);
    try {
      const updated = await orderAPI.updateStoreOrderStatus(order.id, { status: nextStatus });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      if (selectedOrder?.id === updated.id) setSelectedOrder(updated);
      toast.success(`Order #${updated.orderNumber} updated to ${statusLabel(updated.status)}`);
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-dark-900">Store Orders</h1>
          {allStores ? (
            <p className="text-xs text-dark-500 flex items-center gap-1.5 mt-1">
              <Store size={13} className="text-brand-600" />
              Managing orders across <strong className="text-dark-800">all stores</strong>
            </p>
          ) : store && (
            <p className="text-xs text-dark-500 flex items-center gap-1.5 mt-1">
              <Store size={13} className="text-brand-600" />
              Managing orders for <strong className="text-dark-800">{store.name}</strong> ({store.city})
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="btn-secondary text-xs px-3 py-2 flex items-center gap-1.5"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order #, customer, or item..."
            className="input pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input w-48 text-sm"
          aria-label="Filter store orders by status"
        >
          <option value="">All Statuses</option>
          {['CONFIRMED', 'PACKING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
      </div>

      {error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-sm text-red-700">
          {error}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-dark-100 bg-dark-50">
                  {['Order #', 'Store', 'Customer', 'Items', 'Amount', 'Status', 'Date', 'Update Status', 'Details'].map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-3.5 text-xs font-semibold text-dark-500 uppercase tracking-wide whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-10 text-center text-dark-400">
                      Loading store orders...
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-10 text-center text-dark-400">
                      No orders placed at this store yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => {
                    const nextOptions = NEXT_TRANSITIONS[o.status] || [];
                    const isUpdating = updatingId === o.id;

                    return (
                      <tr key={o.id} className="border-b border-dark-50 last:border-0 hover:bg-dark-50 transition-colors">
                        <td className="px-4 py-4">
                          <span className="font-mono font-bold text-dark-900">#{o.orderNumber}</span>
                        </td>
                        <td className="px-4 py-4 text-xs font-medium text-dark-700">
                          {o.store?.name || '—'}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-dark-800 text-xs">{o.customer?.name || 'Customer'}</p>
                          <p className="text-[11px] text-dark-400">{o.customer?.email}</p>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <div className="flex -space-x-1">
                              {o.items?.slice(0, 2).map((i) => (
                                <img key={i.id} src={i.image} alt="" className="w-8 h-8 rounded-lg object-cover border-2 border-white" />
                              ))}
                            </div>
                            <span className="text-dark-500 text-xs">{o.items?.length} item(s)</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 font-bold text-dark-900">
                          ₹{o.pricing?.total}
                          <p className="text-[10px] font-normal text-dark-400">{o.payment?.method}</p>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${statusColor(o.status)}`}>
                            {statusLabel(o.status)}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-dark-500 text-xs whitespace-nowrap">
                          {formatDate(o.createdAt)}
                        </td>
                        <td className="px-4 py-4">
                          {nextOptions.length === 0 ? (
                            <span className="text-xs text-dark-400">Terminal state</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {nextOptions.map((nextStatus) => (
                                <button
                                  key={nextStatus}
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => handleStatusChange(o, nextStatus)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
                                    nextStatus === 'CANCELLED'
                                      ? 'bg-red-50 text-red-600 hover:bg-red-100'
                                      : 'bg-brand-500 text-dark-900 hover:bg-brand-600'
                                  }`}
                                >
                                  {isUpdating ? '...' : ACTION_LABELS[nextStatus] || nextStatus}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(o)}
                            className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-colors"
                            aria-label={`View details for ${o.orderNumber}`}
                          >
                            <Eye size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order detail modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono font-bold text-lg text-dark-900">
                Order #{selectedOrder.orderNumber}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-xl hover:bg-dark-100 text-dark-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-sm space-y-1">
              <p><span className="font-semibold">Store:</span> {selectedOrder.store?.name || '—'}</p>
              <p><span className="font-semibold">Customer:</span> {selectedOrder.customer?.name} ({selectedOrder.customer?.email})</p>
              <p><span className="font-semibold">Address:</span> {selectedOrder.address?.label} — {selectedOrder.address?.line}</p>
              <p><span className="font-semibold">Payment:</span> {selectedOrder.payment?.label}</p>
            </div>

            <div className="border-t border-dark-100 pt-3">
              <p className="text-xs font-bold uppercase text-dark-400 mb-2">Items</p>
              <div className="space-y-2">
                {selectedOrder.items.map((i) => (
                  <div key={i.id} className="flex justify-between text-sm">
                    <span>{i.name} ×{i.quantity}</span>
                    <span className="font-semibold">₹{i.totalPrice ?? i.price * i.quantity}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-dark-900 border-t border-dark-100 pt-2">
                  <span>Total</span>
                  <span>₹{selectedOrder.pricing?.total}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-dark-100 pt-3">
              <p className="text-xs font-bold uppercase text-dark-400 mb-2">Status History</p>
              <div className="space-y-2">
                {selectedOrder.statusHistory?.map((h) => (
                  <div key={h.id} className="flex justify-between text-xs">
                    <span className="font-semibold text-dark-800">{statusLabel(h.status)}</span>
                    <span className="text-dark-400">{formatDate(h.changedAt)} {formatTime(h.changedAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


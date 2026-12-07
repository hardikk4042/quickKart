// src/pages/OrderDetails.jsx
import { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Package, CreditCard, XCircle } from 'lucide-react';
import { orderAPI } from '@services/order.api';
import { ErrorState } from '@components/common/EmptyState';
import { formatDate, formatTime, statusLabel, statusColor } from '@utils/format';
import toast from 'react-hot-toast';

const CANCELLABLE_STATUSES = ['CREATED', 'PAYMENT_PENDING', 'CONFIRMED', 'PACKING'];

export default function OrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadOrder = useCallback(() => {
    setLoading(true);
    setError(null);
    orderAPI.getOrder(id)
      .then((o) => {
        setOrder(o);
        document.title = `Order #${o.orderNumber} — QuickKart`;
      })
      .catch((err) => setError(err.message || 'Unable to load order'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleCancel = async () => {
    if (!window.confirm('Cancel this order? Reserved items will be released.')) return;
    setCancelling(true);
    try {
      const updated = await orderAPI.cancelOrder(order.id, 'Cancelled by customer');
      setOrder(updated);
      toast.success('Order cancelled');
    } catch (err) {
      toast.error(err.message || 'Failed to cancel order');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <ErrorState message={error || 'Order not found'} onRetry={loadOrder} />
      </div>
    );
  }

  const canCancel = CANCELLABLE_STATUSES.includes(order.status);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8 space-y-5">
      <div className="flex items-center justify-between">
        <Link to="/orders" className="flex items-center gap-1.5 text-dark-500 hover:text-dark-900 text-sm font-medium">
          <ArrowLeft size={16} /> Back to My Orders
        </Link>
        <button type="button" onClick={() => navigate(`/track/${order.id}`)} className="btn-primary text-xs px-4 py-2">
          Track Live Status
        </button>
      </div>

      {/* Header */}
      <div className="bg-white rounded-3xl shadow-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="font-mono text-xl font-extrabold text-dark-900">#{order.orderNumber}</h1>
            <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${statusColor(order.status)}`}>
              {statusLabel(order.status)}
            </span>
          </div>
          <p className="text-xs text-dark-400">
            Placed on {formatDate(order.createdAt)} at {formatTime(order.createdAt)}
          </p>
        </div>
        {canCancel && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelling}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold disabled:opacity-50"
          >
            <XCircle size={14} /> {cancelling ? 'Cancelling...' : 'Cancel Order'}
          </button>
        )}
      </div>

      {/* Items */}
      <div className="bg-white rounded-3xl shadow-card p-6">
        <h2 className="font-bold text-dark-900 mb-4 flex items-center gap-2">
          <Package size={16} className="text-brand-500" /> Items ({order.items.length})
        </h2>
        <div className="divide-y divide-dark-50">
          {order.items.map((item) => (
            <div key={item.id} className="py-3 flex items-center gap-3">
              <img src={item.image} alt={item.name} className="w-12 h-12 rounded-xl object-cover bg-dark-50" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-dark-900 truncate">{item.name}</p>
                <p className="text-xs text-dark-400">₹{item.price} × {item.quantity}</p>
              </div>
              <span className="font-bold text-sm text-dark-900">₹{item.totalPrice ?? item.price * item.quantity}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-dark-100 mt-4 pt-4 space-y-2 text-sm">
          <div className="flex justify-between text-dark-600"><span>Subtotal</span><span>₹{order.pricing.subtotal}</span></div>
          <div className="flex justify-between text-dark-600">
            <span>Delivery Fee</span>
            <span>{order.pricing.deliveryFee === 0 ? 'FREE' : `₹${order.pricing.deliveryFee}`}</span>
          </div>
          {order.pricing.discount > 0 && (
            <div className="flex justify-between text-green-600"><span>Discount</span><span>-₹{order.pricing.discount}</span></div>
          )}
          <div className="flex justify-between font-bold text-dark-900 text-base pt-2 border-t border-dark-100">
            <span>Total</span><span>₹{order.pricing.total}</span>
          </div>
        </div>
      </div>

      {/* Delivery & Payment */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-3xl shadow-card p-6">
          <h2 className="font-bold text-dark-900 mb-2 flex items-center gap-2 text-sm">
            <MapPin size={15} className="text-brand-500" /> Delivery Address
          </h2>
          <p className="text-sm font-semibold text-dark-800">{order.address?.label}</p>
          <p className="text-sm text-dark-500 mt-0.5">{order.address?.line}</p>
        </div>
        <div className="bg-white rounded-3xl shadow-card p-6">
          <h2 className="font-bold text-dark-900 mb-2 flex items-center gap-2 text-sm">
            <CreditCard size={15} className="text-brand-500" /> Payment
          </h2>
          <p className="text-sm font-semibold text-dark-800">{order.payment?.label}</p>
          <p className="text-xs text-dark-400 mt-1">
            {order.payment?.status === 'SUCCESS' ? 'Payment collected' : 'Pay cash or UPI on delivery'}
          </p>
        </div>
      </div>

      {/* Status history */}
      <div className="bg-white rounded-3xl shadow-card p-6">
        <h2 className="font-bold text-dark-900 mb-4 text-sm">Status History</h2>
        <div className="space-y-3">
          {order.statusHistory?.map((entry) => (
            <div key={entry.id} className="flex items-start justify-between gap-4 text-sm border-l-2 border-brand-400 pl-3">
              <div>
                <p className="font-semibold text-dark-900">{statusLabel(entry.status)}</p>
                {entry.note && <p className="text-xs text-dark-500">{entry.note}</p>}
              </div>
              <span className="text-xs text-dark-400 whitespace-nowrap">
                {formatDate(entry.changedAt)} {formatTime(entry.changedAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


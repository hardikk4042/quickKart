// src/pages/OrderTracking.jsx
import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Phone, Star, ArrowLeft, MapPin, RefreshCw, XCircle } from 'lucide-react';
import { orderAPI } from '@services/order.api';
import { useOrderPolling } from '@hooks/useSocket';
import { ErrorState } from '@components/common/EmptyState';
import { formatDate, formatTime, statusLabel, statusColor } from '@utils/format';

const STATUS_STEPS = ['CONFIRMED', 'PACKING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const TERMINAL_STATUSES = new Set(['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED', 'REFUNDED']);

const STEP_LABELS = {
  CONFIRMED:        'Order Confirmed',
  PACKING:          'Being Packed',
  READY_FOR_PICKUP: 'Ready for Pickup',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED:        'Delivered',
};

const STEP_EMOJIS = {
  CONFIRMED:        '✅',
  PACKING:          '📦',
  READY_FOR_PICKUP: '🏪',
  OUT_FOR_DELIVERY: '🛵',
  DELIVERED:        '🏠',
};

export default function OrderTracking() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchTracking = useCallback(async () => {
    try {
      const data = await orderAPI.trackOrder(id);
      setOrder(data);
      setError(null);
      if (data?.orderNumber) {
        document.title = `Tracking Order #${data.orderNumber} — QuickKart`;
      }
    } catch (err) {
      setError(err.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    fetchTracking();
  }, [fetchTracking]);

  // Poll every 6s while order is active; automatically stops on unmount or terminal state
  useOrderPolling(order?.id, order?.status, (latest) => {
    setOrder(latest);
  });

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
        <ErrorState message={error || 'Order not found'} onRetry={fetchTracking} />
      </div>
    );
  }

  const currentStatus = order.status;
  const isTerminal = TERMINAL_STATUSES.has(currentStatus);
  const isCancelled = currentStatus === 'CANCELLED';
  const currentIdx = STATUS_STEPS.indexOf(currentStatus);
  const partner = order.delivery?.partner;

  // Map saved OrderStatusHistory entries by status (keeping earliest/latest recorded timestamp)
  const historyByStatus = new Map();
  for (const entry of order.statusHistory || []) {
    historyByStatus.set(entry.status, entry);
  }

  const etaText =
    currentStatus === 'DELIVERED'
      ? 'Delivered'
      : isCancelled
        ? 'Cancelled'
        : `${Math.max(4, 16 - Math.max(0, currentIdx) * 3)} min`;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8">
      {/* Back */}
      <div className="flex items-center justify-between mb-6">
        <Link to="/orders" className="flex items-center gap-1.5 text-dark-500 hover:text-dark-900 text-sm font-medium transition-colors">
          <ArrowLeft size={16} /> Back to Orders
        </Link>
        <button
          type="button"
          onClick={fetchTracking}
          className="flex items-center gap-1.5 text-xs font-semibold text-dark-500 hover:text-dark-900 px-3 py-1.5 rounded-xl bg-white border border-dark-100"
        >
          <RefreshCw size={12} /> Refresh
        </button>
      </div>

      {/* Header */}
      <div className="bg-dark-900 rounded-3xl p-6 mb-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-dark-400 text-xs font-medium">Order</p>
            <p className="font-mono font-bold text-lg">#{order.orderNumber}</p>
          </div>
          <div className="text-right">
            <p className="text-dark-400 text-xs">{isTerminal ? 'Status' : 'Estimated arrival'}</p>
            <p className="font-bold text-brand-400 text-lg">{etaText}</p>
          </div>
        </div>

        <div className="bg-dark-800 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div>
            <span className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${statusColor(currentStatus)}`}>
              {statusLabel(currentStatus)}
            </span>
            <p className="text-xs text-dark-300 mt-2">
              {isTerminal
                ? 'Order tracking complete.'
                : 'Auto-updating every 6 seconds from store status.'}
            </p>
          </div>
          <div className="text-3xl">
            {isCancelled ? '❌' : STEP_EMOJIS[currentStatus] || '📦'}
          </div>
        </div>
      </div>

      {/* Cancelled banner if applicable */}
      {isCancelled && (
        <div className="bg-red-50 border border-red-200 rounded-3xl p-5 mb-6 flex items-start gap-3">
          <XCircle size={20} className="text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-red-800 text-sm">This order was cancelled</p>
            {historyByStatus.get('CANCELLED') && (
              <p className="text-xs text-red-600 mt-1">
                {historyByStatus.get('CANCELLED').note || 'Cancelled'} ·{' '}
                {formatDate(historyByStatus.get('CANCELLED').changedAt)} at{' '}
                {formatTime(historyByStatus.get('CANCELLED').changedAt)}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Status timeline from saved OrderStatusHistory */}
      <div className="bg-white rounded-3xl shadow-card p-6 mb-6">
        <h2 className="font-bold text-dark-900 mb-6">Order Progress</h2>
        <div className="space-y-0">
          {STATUS_STEPS.map((status, i) => {
            const historyEntry = historyByStatus.get(status);
            const isDone = currentIdx >= 0 && i <= currentIdx;
            const isCurrent = status === currentStatus;

            return (
              <div key={status} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-base flex-shrink-0 transition-all
                      ${isDone ? 'bg-green-500 text-white' : 'bg-dark-100 text-dark-400'}`}
                  >
                    {isDone ? '✓' : STEP_EMOJIS[status]}
                  </div>
                  {i < STATUS_STEPS.length - 1 && (
                    <div className={`w-0.5 h-10 my-1 transition-all ${isDone && i < currentIdx ? 'bg-green-500' : 'bg-dark-100'}`} />
                  )}
                </div>
                <div className="pb-8 pt-1">
                  <p className={`font-semibold text-sm ${isDone ? 'text-dark-900' : 'text-dark-400'}`}>
                    {STEP_LABELS[status]}
                  </p>
                  {historyEntry?.changedAt && (
                    <p className="text-xs text-dark-500 mt-0.5">
                      {formatDate(historyEntry.changedAt)} · {formatTime(historyEntry.changedAt)}
                    </p>
                  )}
                  {historyEntry?.note && isDone && (
                    <p className="text-xs text-dark-400 mt-0.5">{historyEntry.note}</p>
                  )}
                  {isCurrent && (
                    <span className="inline-block text-xs bg-brand-100 text-brand-700 font-semibold px-2 py-0.5 rounded-full mt-1">
                      Current status
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delivery partner */}
      {partner && currentStatus === 'OUT_FOR_DELIVERY' && (
        <div className="bg-white rounded-3xl shadow-card p-6 mb-6">
          <h2 className="font-bold text-dark-900 mb-4">Delivery Partner</h2>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-brand-100 rounded-2xl flex items-center justify-center text-2xl">
              {partner.image ? (
                <img src={partner.image} alt={partner.name} className="w-full h-full rounded-2xl object-cover" />
              ) : '👤'}
            </div>
            <div className="flex-1">
              <p className="font-bold text-dark-900">{partner.name}</p>
              <div className="flex items-center gap-1 mt-0.5">
                <Star size={12} className="text-brand-500 fill-brand-500" />
                <span className="text-xs font-medium text-dark-600">{partner.rating}</span>
                <span className="text-xs text-dark-400">· {partner.totalDeliveries?.toLocaleString()} deliveries</span>
              </div>
            </div>
            {partner.phone && (
              <a
                href={`tel:${partner.phone}`}
                className="p-3 bg-brand-500 rounded-2xl hover:bg-brand-600 transition-colors"
                aria-label="Call delivery partner"
              >
                <Phone size={18} className="text-dark-900" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Delivery address & Payment */}
      <div className="bg-white rounded-3xl shadow-card p-6 mb-6 space-y-3">
        <div>
          <h2 className="font-bold text-dark-900 mb-1 flex items-center gap-2 text-sm">
            <MapPin size={16} className="text-brand-500" /> Delivering to
          </h2>
          <p className="text-sm font-semibold text-dark-900">{order.address?.label}</p>
          <p className="text-sm text-dark-500">{order.address?.line}</p>
        </div>
        <div className="pt-3 border-t border-dark-50 flex items-center justify-between text-sm">
          <span className="text-dark-500">{order.payment?.label}</span>
          <span className="font-bold text-dark-900">₹{order.pricing?.total}</span>
        </div>
      </div>

      {/* Actions */}
      {currentStatus === 'DELIVERED' ? (
        <Link to={`/review/${order.id}`} className="btn-primary w-full py-3 text-center text-base block">
          Rate Your Experience ⭐
        </Link>
      ) : (
        <Link to="/orders" className="btn-secondary w-full py-3 text-center block">View All Orders</Link>
      )}
    </div>
  );
}

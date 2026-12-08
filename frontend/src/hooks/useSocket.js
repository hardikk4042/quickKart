// src/hooks/useSocket.js
// Real-time order status polling hook (replaces the earlier mock auto-advance timer).
// Polls the backend every 6 seconds while the order is active and stops on unmount or terminal state.
import { useEffect, useRef } from 'react';
import { orderAPI } from '@services/order.api';

const TERMINAL_STATUSES = new Set(['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED', 'REFUNDED']);
const POLL_INTERVAL_MS = 6000;

export const useOrderPolling = (orderId, currentStatus, onOrderUpdate) => {
  const onUpdateRef = useRef(onOrderUpdate);
  onUpdateRef.current = onOrderUpdate;

  useEffect(() => {
    if (!orderId) return undefined;
    if (currentStatus && TERMINAL_STATUSES.has(currentStatus)) return undefined;

    const timer = setInterval(async () => {
      try {
        const latest = await orderAPI.trackOrder(orderId);
        if (latest) {
          onUpdateRef.current?.(latest);
        }
      } catch {
        // Ignore transient polling errors; next tick will retry
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [orderId, currentStatus]);
};

// Keep useSocket export name for backwards compatibility, without any mock auto-advance timer.
export const useSocket = () => null;

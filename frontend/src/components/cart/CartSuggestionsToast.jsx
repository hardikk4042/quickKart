// src/components/cart/CartSuggestionsToast.jsx
// Floating mini "Goes well with" bar triggered after adding an item to cart

import { useEffect, useState, useRef } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Sparkles, X, Plus, Check, ShoppingBag } from 'lucide-react';
import useUiStore from '@store/uiStore';
import { useCart } from '@hooks/useCart';
import { aiAPI } from '@services/ai.api';

export default function CartSuggestionsToast() {
  const { cartSuggestionTrigger, clearCartSuggestion } = useUiStore();
  const { items, subtotal, addToCart, isInCart } = useCart();
  const location = useLocation();

  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef(null);

  const isCartPage = location.pathname === '/cart';

  useEffect(() => {
    if (!cartSuggestionTrigger?.product || isCartPage) return;

    let cancelled = false;
    setLoading(true);

    const currentIds = items.map((i) => i.id);
    const currentNames = items.map((i) => i.name);

    aiAPI
      .getCartSuggestions({
        productIds: currentIds.length ? currentIds : [cartSuggestionTrigger.product.id],
        productNames: currentNames.length ? currentNames : [cartSuggestionTrigger.product.name],
        subtotal,
        limit: 3,
      })
      .then((res) => {
        if (!cancelled) {
          setSuggestions(res.suggestions || []);
        }
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cartSuggestionTrigger?.timestamp, isCartPage]);

  useEffect(() => {
    if (!cartSuggestionTrigger || paused || isCartPage) return;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      clearCartSuggestion();
    }, 9000);
    return () => clearTimeout(timerRef.current);
  }, [cartSuggestionTrigger, paused, isCartPage, clearCartSuggestion]);

  if (!cartSuggestionTrigger || isCartPage) return null;
  if (!loading && suggestions.length === 0) return null;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="fixed bottom-24 md:bottom-6 left-3 right-3 md:left-auto md:right-6 md:w-[440px] z-40
                 glass rounded-3xl shadow-[0_20px_48px_rgba(0,0,0,0.14)] p-3.5 animate-slide-up"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-brand-100 text-brand-700 flex-shrink-0">
            <Sparkles size={13} />
          </span>
          <p className="text-xs font-bold text-dark-900 truncate">
            Added {cartSuggestionTrigger.product.name} · <span className="text-brand-600">Goes well with</span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            to="/cart"
            onClick={clearCartSuggestion}
            className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1"
          >
            <ShoppingBag size={11} /> Cart
          </Link>
          <button
            type="button"
            onClick={clearCartSuggestion}
            aria-label="Dismiss suggestions"
            className="p-1 text-dark-400 hover:text-dark-700 rounded-lg hover:bg-dark-50"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-dark-50 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {suggestions.map(({ product, reason }) => {
            const added = isInCart(product.id);
            return (
              <div
                key={product.id}
                className="border border-dark-100 rounded-xl p-2 flex flex-col justify-between bg-dark-50/40"
              >
                <div className="flex items-center gap-1.5 mb-1.5">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-8 h-8 rounded-lg object-cover bg-white flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-dark-900 line-clamp-1">{product.name}</p>
                    <p className="text-[10px] text-dark-400">₹{product.price}</p>
                  </div>
                </div>
                <p className="text-[10px] text-dark-400 line-clamp-1 mb-1.5" title={reason}>
                  {reason}
                </p>
                <button
                  type="button"
                  disabled={added}
                  onClick={() => addToCart(product, { showSuggestions: false })}
                  className={`w-full py-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors
                    ${added
                      ? 'bg-green-100 text-green-700 cursor-default'
                      : 'bg-brand-500 hover:bg-brand-600 text-dark-900'}`}
                >
                  {added ? <><Check size={11} /> Added</> : <><Plus size={11} /> Add</>}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

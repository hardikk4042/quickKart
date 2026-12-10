// src/pages/Cart.jsx
// Futuristic Editorial Cart with Free-Delivery Progress Bar, AI Complete Your Basket, and Obsidian Summary Dock

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Trash2, Tag, ChevronRight, AlertCircle, Plus, Minus, Heart,
  Sparkles, Check, RefreshCw, Zap, ShieldCheck, ArrowUpRight,
} from 'lucide-react';
import { useCart } from '@hooks/useCart';
import useWishlistStore from '@store/wishlistStore';
import { couponAPI } from '@services/coupon.api';
import { aiAPI } from '@services/ai.api';
import EmptyState from '@components/common/EmptyState';
import toast from 'react-hot-toast';

const FREE_DELIVERY_THRESHOLD = 399;
const MINIMUM_ORDER = 99;

function CartItem({ item, onIncrease, onDecrease, onRemove, onSaveLater }) {
  return (
    <div className="flex gap-4 py-4 border-b border-black/[0.06] last:border-0 items-center">
      <Link
        to={`/product/${item.id}`}
        className="flex-shrink-0 w-20 h-20 rounded-2xl bg-neutral-50 border border-black/[0.06] p-1.5 flex items-center justify-center relative overflow-hidden group"
      >
        <img
          src={item.image}
          alt={item.name}
          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
        />
      </Link>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/product/${item.id}`} className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-dark-900 line-clamp-1 hover:underline">
              {item.name}
            </h3>
          </Link>
          <span className="font-mono-num text-sm sm:text-base font-bold text-dark-900 flex-shrink-0">
            ₹{item.price * item.quantity}
          </span>
        </div>

        <p className="font-mono-num text-[11px] text-dark-400 mt-0.5 mb-2.5">
          {item.weight || '1 unit'} · ₹{item.price} each
        </p>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center bg-[#0D0D0D] text-white rounded-full h-8 px-1">
              <button
                type="button"
                onClick={onDecrease}
                aria-label="Decrease quantity"
                className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors"
              >
                <Minus size={12} strokeWidth={2.5} />
              </button>
              <span className="font-mono-num text-xs font-bold px-2.5">{item.quantity}</span>
              <button
                type="button"
                onClick={onIncrease}
                aria-label="Increase quantity"
                className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors"
              >
                <Plus size={12} strokeWidth={2.5} />
              </button>
            </div>

            <button
              type="button"
              onClick={onSaveLater}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-dark-400 hover:text-red-500 px-2.5 py-1 rounded-full hover:bg-red-50 transition-colors"
            >
              <Heart size={12} /> Save
            </button>
          </div>

          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove item"
            className="p-1.5 text-dark-300 hover:text-error hover:bg-red-50 rounded-full transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Cart() {
  const {
    items, subtotal, deliveryFee, total, coupon, couponDiscount, isFreeDelivery,
    isInCart, addToCart, updateQty, removeFromCart, clearCart, applyCoupon, removeCoupon,
  } = useCart();
  const wishlistAdd = useWishlistStore.getState().addItem;

  const [couponInput, setCouponInput]         = useState('');
  const [couponLoading, setCouponLoading]     = useState(false);
  const [aiSuggestions, setAiSuggestions]     = useState([]);
  const [aiLoading, setAiLoading]             = useState(false);
  const [freeDeliveryGap, setFreeDeliveryGap] = useState(0);
  const [aiRefreshTick, setAiRefreshTick]     = useState(0);

  useEffect(() => {
    document.title = 'Your Cart — QuickKart';
  }, []);

  useEffect(() => {
    if (!items.length) {
      setAiSuggestions([]);
      return;
    }
    let cancelled = false;
    if (aiSuggestions.length === 0) setAiLoading(true);
    aiAPI
      .getCartSuggestions({
        productIds: items.map((i) => i.id),
        productNames: items.map((i) => i.name),
        subtotal,
        limit: 6,
      })
      .then((res) => {
        if (!cancelled) {
          setAiSuggestions(res.suggestions || []);
          setFreeDeliveryGap(res.freeDeliveryGap ?? 0);
        }
      })
      .catch(() => {
        if (!cancelled && aiSuggestions.length === 0) setAiSuggestions([]);
      })
      .finally(() => {
        if (!cancelled) setAiLoading(false);
      });
    return () => { cancelled = true; };
  }, [aiRefreshTick, items.length === 0]);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    try {
      const result = await couponAPI.validate(couponInput.trim(), subtotal);
      if (result.valid) {
        applyCoupon(result.coupon.code, result.discountAmount, result.isFreeDelivery);
        toast.success(`Coupon applied! Saved ₹${result.discountAmount || 0}`);
        setCouponInput('');
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error('Failed to apply coupon');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleSaveLater = (item) => {
    wishlistAdd(item);
    removeFromCart(item);
    toast.success('Moved to wishlist');
  };

  const belowMin = subtotal > 0 && subtotal < MINIMUM_ORDER;
  const remainingForFree = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100));

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10 pb-24">
        <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">CHECKOUT BAG</p>
        <h1 className="font-display text-3xl font-bold text-dark-900 mb-8">
          Your <span className="font-serif-italic font-normal text-4xl text-dark-700">Cart</span>
        </h1>
        <EmptyState
          type="cart"
          title="Your cart is empty"
          subtitle="Add groceries, snacks, or try AI Recipe Search — delivered in 12 minutes!"
          actionHref="/"
          actionLabel="Start Shopping"
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">12-MIN EXPRESS DROP</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-dark-900 leading-none">
            Your <span className="font-serif-italic font-normal text-4xl sm:text-5xl text-dark-700">Cart</span>
          </h1>
        </div>
        <Link
          to="/"
          className="text-xs font-bold text-dark-700 hover:text-dark-900 border border-black/[0.1] px-4 py-2 rounded-full inline-flex items-center gap-1"
        >
          Continue Shopping <ArrowUpRight size={13} />
        </Link>
      </div>

      {/* Futuristic Free-Delivery Progress Bar */}
      <div className="bg-white rounded-[24px] border border-black/[0.07] p-4 mb-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-dark-900">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center ${remainingForFree === 0 || isFreeDelivery ? 'bg-[#C7F249] text-dark-900' : 'bg-[#0D0D0D] text-[#C7F249]'}`}>
              <Zap size={12} fill="currentColor" />
            </span>
            {remainingForFree === 0 || isFreeDelivery ? (
              <span>Unlocked <span className="text-green-600">FREE Express Delivery</span> on this order!</span>
            ) : (
              <span>Add <span className="font-mono-num text-brand-700">₹{remainingForFree}</span> more to unlock <span className="underline">FREE delivery</span></span>
            )}
          </div>
          <span className="font-mono-num text-xs font-bold text-dark-500">{isFreeDelivery ? '100%' : `${progressPct}%`}</span>
        </div>
        <div className="h-2 w-full bg-neutral-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              width: `${isFreeDelivery ? 100 : progressPct}%`,
              background: remainingForFree === 0 || isFreeDelivery
                ? 'linear-gradient(90deg, #22C55E, #C7F249)'
                : 'linear-gradient(90deg, #0D0D0D, #F6C90E)',
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Items & AI Basket Suggestions (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {belowMin && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
              <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 font-semibold">
                Add items worth ₹{MINIMUM_ORDER - subtotal} more to place an order (minimum ₹{MINIMUM_ORDER}).
              </p>
            </div>
          )}

          {/* Cart Items */}
          <div className="bg-white rounded-[28px] border border-black/[0.07] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.06]">
              <h2 className="font-display font-bold text-dark-900 text-lg">
                Basket Items <span className="font-mono-num text-xs text-dark-400 ml-1">({items.length})</span>
              </h2>
              <button onClick={clearCart} className="text-xs font-semibold text-dark-400 hover:text-error transition-colors">
                Clear all
              </button>
            </div>
            {items.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                onIncrease={() => updateQty(item.id, item.quantity + 1)}
                onDecrease={() => updateQty(item.id, item.quantity - 1)}
                onRemove={() => removeFromCart(item)}
                onSaveLater={() => handleSaveLater(item)}
              />
            ))}
          </div>

          {/* AI Complete Your Basket */}
          {(aiLoading || aiSuggestions.length > 0) && (
            <div className="bg-white rounded-[28px] border border-black/[0.07] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-2xl bg-[#0D0D0D] text-[#C7F249]">
                    <Sparkles size={15} />
                  </span>
                  <div>
                    <h2 className="font-display font-bold text-dark-900 text-base">
                      Complete Your <span className="font-serif-italic font-normal text-xl text-dark-700">Basket</span>
                    </h2>
                    <p className="text-xs text-dark-400">AI-paired essentials for your current items</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {freeDeliveryGap > 0 && (
                    <span className="font-mono-num text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full">
                      +₹{freeDeliveryGap} → FREE SHIP
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => { setAiSuggestions([]); setAiRefreshTick((t) => t + 1); }}
                    title="Refresh suggestions"
                    className="p-2 rounded-full border border-black/[0.08] text-dark-500 hover:text-dark-900 hover:bg-neutral-50 transition-colors"
                  >
                    <RefreshCw size={13} />
                  </button>
                </div>
              </div>

              {aiLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="h-36 rounded-2xl bg-neutral-100 animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {aiSuggestions.map(({ product, reason }) => {
                    const added = isInCart(product.id);
                    return (
                      <div
                        key={product.id}
                        className="group border border-black/[0.07] hover:border-black/[0.16] rounded-2xl p-3 flex flex-col justify-between bg-white hover:shadow-md transition-all"
                      >
                        <Link to={`/product/${product.id}`} className="block mb-2">
                          <div className="h-20 bg-neutral-50/70 rounded-xl p-2 flex items-center justify-center mb-2 relative overflow-hidden">
                            <img
                              src={product.image}
                              alt={product.name}
                              className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <p className="font-display text-xs font-bold text-dark-900 line-clamp-2 leading-snug">
                            {product.name}
                          </p>
                          <p className="text-[10px] text-dark-400 font-mono-num mt-0.5">{product.weight}</p>
                        </Link>
                        <div>
                          <p className="text-[10px] text-amber-700 font-semibold line-clamp-1 mb-2" title={reason}>
                            ✨ {reason}
                          </p>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-sm font-bold text-dark-900">₹{product.price}</span>
                            <button
                              type="button"
                              disabled={added}
                              onClick={() => addToCart(product, { showSuggestions: false })}
                              className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors ${
                                added
                                  ? 'bg-green-100 text-green-700 cursor-default'
                                  : 'bg-[#0D0D0D] hover:bg-brand-500 text-white hover:text-dark-900'
                              }`}
                            >
                              {added ? <><Check size={11} /> Added</> : <><Plus size={11} /> Add</>}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Futuristic Obsidian Summary Dock (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="lg:sticky lg:top-24 space-y-4">
            {/* Coupon card */}
            <div className="bg-white rounded-[28px] border border-black/[0.07] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-5">
              <h3 className="font-display font-bold text-dark-900 mb-3 flex items-center gap-2 text-sm">
                <Tag size={15} className="text-brand-600" /> Promo &amp; Coupons
              </h3>
              {coupon ? (
                <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-2xl px-3.5 py-2.5">
                  <div>
                    <span className="font-mono-num text-xs font-bold text-green-800 bg-green-200 px-2 py-0.5 rounded-full">
                      {coupon}
                    </span>
                    <p className="text-xs text-green-700 font-medium mt-1">
                      {isFreeDelivery ? 'Free express delivery unlocked' : `₹${couponDiscount} instant discount applied`}
                    </p>
                  </div>
                  <button onClick={removeCoupon} className="text-dark-400 hover:text-error p-1">
                    <Trash2 size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === 'Enter' && handleApplyCoupon()}
                      placeholder="Enter promo code"
                      className="input flex-1 text-xs uppercase font-mono-num"
                    />
                    <button
                      onClick={handleApplyCoupon}
                      disabled={couponLoading || !couponInput}
                      className="btn-primary text-xs px-5 disabled:opacity-40"
                    >
                      Apply
                    </button>
                  </div>
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {['WELCOME50', 'FREESHIP', 'SAVE20'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCouponInput(c)}
                        className="font-mono-num text-[11px] border border-dashed border-black/20 text-dark-700 px-2.5 py-1 rounded-full hover:bg-[#0D0D0D] hover:text-[#C7F249] hover:border-[#0D0D0D] transition-colors font-bold"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Obsidian Checkout Card */}
            <div className="bg-[#0D0D0D] text-white rounded-[28px] p-6 relative overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.16)]">
              <div
                aria-hidden="true"
                className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-brand-500/20 blur-3xl pointer-events-none"
              />
              <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-[#C7F249] mb-1">
                ORDER SUMMARY
              </p>
              <h3 className="font-display text-xl font-bold mb-5">
                Bill <span className="font-serif-italic font-normal text-2xl text-white/80">Breakdown</span>
              </h3>

              <div className="space-y-3 text-sm relative z-10">
                <div className="flex justify-between text-white/70">
                  <span>Items Subtotal ({items.length})</span>
                  <span className="font-mono-num font-semibold text-white">₹{subtotal}</span>
                </div>
                <div className="flex justify-between text-white/70">
                  <span>12-Min Express Delivery</span>
                  <span className={`font-mono-num font-bold ${deliveryFee === 0 ? 'text-[#C7F249]' : 'text-white'}`}>
                    {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                  </span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-[#C7F249] font-medium">
                    <span>Coupon Savings</span>
                    <span className="font-mono-num font-bold">-₹{couponDiscount}</span>
                  </div>
                )}
                <div className="flex justify-between pt-4 mt-2 border-t border-white/15 font-display font-bold text-lg">
                  <span>Grand Total</span>
                  <span className="font-mono-num text-2xl text-[#C7F249]">₹{total}</span>
                </div>
              </div>

              <Link
                to="/checkout"
                className={`mt-6 w-full py-3.5 rounded-full bg-[#C7F249] hover:bg-brand-400 text-[#0D0D0D] font-display font-bold text-sm
                            flex items-center justify-center gap-2 transition-all active:scale-95
                            ${belowMin ? 'opacity-45 pointer-events-none' : ''}`}
              >
                Proceed to Checkout · ₹{total} <ChevronRight size={17} />
              </Link>

              {belowMin ? (
                <p className="text-[11px] text-amber-300 text-center mt-2.5">
                  Add ₹{MINIMUM_ORDER - subtotal} more to unlock checkout
                </p>
              ) : (
                <p className="text-[11px] text-white/45 text-center mt-3 flex items-center justify-center gap-1.5">
                  <ShieldCheck size={12} className="text-[#C7F249]" /> UPI, Cards, Wallets, NetBanking &amp; COD supported
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

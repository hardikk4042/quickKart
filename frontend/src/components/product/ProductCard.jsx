// src/components/product/ProductCard.jsx
// Awwwards-grade pure-white card with rotating multi-image preview, blooming aura, and glowing white circle-out portal

import { useState, useRef, useEffect } from 'react';
import { Plus, Heart } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '@hooks/useCart';
import useWishlistStore from '@store/wishlistStore';
import useUiStore from '@store/uiStore';
import QuantityControl from '@components/common/QuantityControl';

const CATEGORY_GLOW = {
  'fruits-vegetables': 'rgba(139, 196, 92, 0.72)',
  'dairy-breakfast':   'rgba(89, 126, 209, 0.65)',
  'snacks':            'rgba(239, 189, 81, 0.75)',
  'snacks-munchies':   'rgba(239, 189, 81, 0.75)',
  'beverages':         'rgba(102, 166, 255, 0.70)',
  'chocolates-sweets': 'rgba(231, 47, 99, 0.60)',
  'bakery':            'rgba(255, 190, 90, 0.72)',
  'instant-food':      'rgba(249, 115, 22, 0.66)',
  'ice-cream-frozen':  'rgba(56, 189, 248, 0.70)',
  'tea-coffee':        'rgba(217, 119, 6, 0.62)',
};

export default function ProductCard({ product }) {
  const { isInCart, getItem, addToCart, updateQty, removeFromCart } = useCart();
  const { isInWishlist, toggleItem } = useWishlistStore();
  const navigate = useNavigate();

  const cardImages = (Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : [product.image]
  ).filter(Boolean).slice(0, 3);

  const [imgIdx, setImgIdx] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [failedUrls, setFailedUrls] = useState({});
  const [adding, setAdding] = useState(false);
  const cardRef = useRef(null);

  const inCart    = isInCart(product.id);
  const cartItem  = getItem(product.id);
  const inWish    = isInWishlist(product.id);
  const glowColor = CATEGORY_GLOW[product.category] || 'rgba(246, 201, 14, 0.45)';

  // Rotate through 2–3 product images smoothly when hovered (Blinkit-style, smoother)
  useEffect(() => {
    if (!hovered || cardImages.length <= 1) return;
    const timer = setInterval(() => {
      setImgIdx((prev) => (prev + 1) % cardImages.length);
    }, 1150);
    return () => clearInterval(timer);
  }, [hovered, cardImages.length]);

  const handleMouseMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const handleOpenProduct = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const { startPortal, fadePortal, clearPortal } = useUiStore.getState();
    startPortal(e.clientX || window.innerWidth / 2, e.clientY || window.innerHeight / 2);
    setTimeout(() => {
      navigate(`/product/${product.id}`);
      fadePortal();
    }, 240);
    setTimeout(() => {
      clearPortal();
    }, 560);
  };

  const handleAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.inStock) return;
    setAdding(true);
    addToCart(product);
    setTimeout(() => setAdding(false), 350);
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleItem(product);
  };

  const currentSrc = cardImages[imgIdx] || product.image;
  const allFailed = failedUrls[currentSrc];

  return (
    <Link
      ref={cardRef}
      to={`/product/${product.id}`}
      onClick={handleOpenProduct}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); setImgIdx(0); }}
      onMouseMove={handleMouseMove}
      style={{ '--glow': glowColor }}
      className="group spotlight-card bg-white rounded-[24px] border border-black/[0.07]
                 hover:border-black/[0.18] shadow-[0_4px_16px_rgba(0,0,0,0.03)]
                 hover:shadow-[0_24px_60px_-10px_var(--glow),0_16px_36px_rgba(0,0,0,0.08)] hover:-translate-y-2
                 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]
                 overflow-hidden block relative"
    >
      {/* Pure White Stage + High-Intensity Blooming Aura */}
      <div className="relative bg-white aspect-square overflow-hidden flex items-center justify-center p-3 z-[1]">
        <div
          aria-hidden="true"
          className="absolute inset-2 rounded-full blur-2xl opacity-50 group-hover:opacity-100 group-hover:scale-125
                     transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
          style={{ background: `radial-gradient(circle, ${glowColor} 0%, transparent 68%)` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-6 rounded-full blur-xl opacity-0 group-hover:opacity-80 group-hover:scale-110
                     transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
          style={{ background: `radial-gradient(circle, ${glowColor} 0%, transparent 60%)` }}
        />

        {!allFailed ? (
          <img
            key={currentSrc}
            src={currentSrc}
            alt={product.name}
            onError={() => setFailedUrls((f) => ({ ...f, [currentSrc]: true }))}
            decoding="async"
            className="relative z-[1] w-full h-full object-contain rounded-xl drop-shadow-[0_8px_18px_rgba(0,0,0,0.08)]
                       group-hover:scale-[1.09] group-hover:drop-shadow-[0_16px_28px_rgba(0,0,0,0.14)]
                       transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] animate-fade-in"
            loading="lazy"
          />
        ) : (
          <div className="relative z-[1] w-full h-full flex items-center justify-center text-4xl">🛍️</div>
        )}

        {/* Rotating Image Indicator Dots */}
        {cardImages.length > 1 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-[2] flex items-center gap-1 bg-white/80 backdrop-blur-md px-2 py-0.5 rounded-full border border-black/[0.06]">
            {cardImages.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`View image ${i + 1}`}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setImgIdx(i); }}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === imgIdx ? 'w-3.5 bg-[#0D0D0D]' : 'w-1.5 bg-dark-300 hover:bg-dark-500'
                }`}
              />
            ))}
          </div>
        )}

        {/* Discount badge */}
        {product.discount > 0 && (
          <span className="absolute top-2.5 left-2.5 z-[2] bg-[#0D0D0D] text-[#C7F249] font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-full">
            -{product.discount}%
          </span>
        )}
        {product.isNew && !product.discount && (
          <span className="absolute top-2.5 left-2.5 z-[2] bg-brand-500 text-dark-900 font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-full">
            NEW
          </span>
        )}
        {!product.inStock && (
          <div className="absolute inset-0 z-[2] bg-white/80 backdrop-blur-[2px] flex items-center justify-center">
            <span className="badge-out text-xs font-semibold px-3 py-1 rounded-full">Out of Stock</span>
          </div>
        )}

        {/* Wishlist button */}
        <button
          onClick={handleWishlist}
          aria-label={inWish ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-2.5 right-2.5 z-[2] p-1.5 bg-white/85 backdrop-blur-md border border-black/[0.06] rounded-full
                     transition-all duration-200 hover:scale-110
                     ${inWish ? 'opacity-100 shadow-sm' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'}`}
        >
          <Heart size={13} className={inWish ? 'fill-red-500 text-red-500' : 'text-dark-500'} />
        </button>
      </div>

      {/* Info */}
      <div className="p-3.5 pt-1 relative z-[1]">
        <div className="flex items-center justify-between gap-1 mb-0.5">
          <p className="text-[10px] uppercase tracking-wider text-dark-400 font-bold truncate">{product.brand}</p>
          <p className="text-[10px] font-mono-num text-dark-400 flex-shrink-0">{product.weight}</p>
        </div>
        <h3 className="font-display text-sm font-bold text-dark-900 line-clamp-2 leading-snug min-h-[2.4rem] mb-2.5">
          {product.name}
        </h3>

        {/* Price + Pill CTA */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono-num text-base font-bold text-dark-900">₹{product.price}</span>
            {product.originalPrice > product.price && (
              <span className="font-mono-num text-[11px] text-dark-300 line-through ml-1.5">₹{product.originalPrice}</span>
            )}
          </div>

          {product.inStock ? (
            inCart ? (
              <QuantityControl
                quantity={cartItem?.quantity || 1}
                min={0}
                onIncrease={(e) => { e?.preventDefault?.(); e?.stopPropagation?.(); updateQty(product.id, (cartItem?.quantity || 1) + 1); }}
                onDecrease={(e) => {
                  e?.preventDefault?.(); e?.stopPropagation?.();
                  const qty = (cartItem?.quantity || 1) - 1;
                  if (qty <= 0) removeFromCart(product);
                  else updateQty(product.id, qty);
                }}
                size="sm"
              />
            ) : (
              <button
                onClick={handleAdd}
                className={`flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[11px] font-bold
                            bg-[#0D0D0D] text-white hover:bg-brand-500 hover:text-dark-900
                            transition-all duration-200 active:scale-90
                            ${adding ? 'scale-90' : ''}`}
              >
                <Plus size={12} strokeWidth={3} />
                ADD
              </button>
            )
          ) : null}
        </div>
      </div>
    </Link>
  );
}

// src/pages/ProductDetails.jsx
// Blinkit-inspired centered product showcase with glowing white pedestal, rotating gallery,
// product highlights & nutritional info, AI pairings, and similar product suggestions.

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronRight, Heart, Share2, Truck, Clock, ShieldCheck, Plus, Sparkles, Info, Check } from 'lucide-react';
import { productAPI } from '@services/product.api';
import { aiAPI } from '@services/ai.api';
import { useCart } from '@hooks/useCart';
import useWishlistStore from '@store/wishlistStore';
import StarRating from '@components/common/StarRating';
import QuantityControl from '@components/common/QuantityControl';
import ProductSection from '@components/product/ProductSection';
import { ErrorState } from '@components/common/EmptyState';
import SkeletonBox from '@components/common/SkeletonLoader';

function ProductDetailSkeleton() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <SkeletonBox className="h-80 max-w-md mx-auto rounded-[32px]" />
      <div className="max-w-xl mx-auto space-y-3">
        <SkeletonBox className="h-5 w-1/4 mx-auto" />
        <SkeletonBox className="h-8 w-2/3 mx-auto" />
        <SkeletonBox className="h-12 w-full rounded-full" />
      </div>
    </div>
  );
}

const DEFAULT_NUTRITION_BY_CATEGORY = {
  'dairy-breakfast':   { Energy: '62 kcal', Protein: '3.2 g', Carbs: '4.8 g', Fat: '3.5 g' },
  'bakery':            { Energy: '265 kcal', Protein: '8.5 g', Carbs: '49 g', Fibre: '3.2 g' },
  'fruits-vegetables': { Energy: '42 kcal', Fibre: '2.8 g', 'Vitamin C': '18 mg', Sugar: '4.1 g' },
  'snacks':            { Energy: '490 kcal', Protein: '6.2 g', Carbs: '56 g', Fat: '26 g' },
  'snacks-munchies':   { Energy: '490 kcal', Protein: '6.2 g', Carbs: '56 g', Fat: '26 g' },
  'chocolates-sweets': { Energy: '530 kcal', Protein: '7.1 g', Carbs: '59 g', Fat: '29 g' },
  'beverages':         { Energy: '44 kcal', Carbs: '10.8 g', Sugar: '10 g', Sodium: '12 mg' },
  'instant-food':      { Energy: '385 kcal', Protein: '8.4 g', Carbs: '61 g', Fat: '12 g' },
  'breakfast-sauces':  { Energy: '140 kcal', Protein: '2.1 g', Carbs: '29 g', Sodium: '480 mg' },
  'ice-cream-frozen':  { Energy: '215 kcal', Protein: '3.8 g', Carbs: '24 g', Fat: '11 g' },
};

export default function ProductDetails() {
  const { id } = useParams();
  const [product, setProduct]         = useState(null);
  const [similar, setSimilar]         = useState([]);
  const [pairings, setPairings]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [imgIdx, setImgIdx]           = useState(0);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [failedUrls, setFailedUrls]   = useState({});

  const { isInCart, getItem, addToCart, updateQty, removeFromCart } = useCart();
  const { isInWishlist, toggleItem } = useWishlistStore();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setLoading(true);
    setError(null);
    setPairings([]);
    setFailedUrls({});
    setImgIdx(0);

    let cancelled = false;
    (async () => {
      try {
        const [p, s] = await Promise.all([productAPI.getProduct(id), productAPI.getSimilar(id)]);
        if (cancelled) return;
        setProduct(p);
        setSimilar(s);
        document.title = `${p.name} — QuickKart`;

        // Fetch AI complementary suggestions for this item ("Goes well with")
        aiAPI
          .getCartSuggestions({ productIds: [p.id], productNames: [p.name], subtotal: p.price, limit: 6 })
          .then((res) => {
            if (!cancelled) setPairings(res.suggestions || []);
          })
          .catch(() => {});
      } catch (e) {
        if (!cancelled) setError(e.message || 'Product not found');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [id]);

  // Compute images safely before conditional returns so hook order never changes
  const images = product
    ? (Array.isArray(product.images) && product.images.length > 0 ? product.images : [product.image]).filter(Boolean)
    : [];

  useEffect(() => {
    if (images.length <= 1 || galleryPaused) return;
    const t = setInterval(() => {
      setImgIdx((i) => (i + 1) % images.length);
    }, 2800);
    return () => clearInterval(t);
  }, [images.length, galleryPaused, product?.id]);

  if (loading) return <ProductDetailSkeleton />;
  if (error)   return <div className="max-w-2xl mx-auto px-4 py-16"><ErrorState message={error} /></div>;
  if (!product) return null;

  const inCart   = isInCart(product.id);
  const cartItem = getItem(product.id);
  const inWish   = isInWishlist(product.id);

  const categorySlug = typeof product.category === 'string'
    ? product.category
    : (product.category?.slug || '');
  const categoryLabel = categorySlug ? categorySlug.replace(/-/g, ' ') : 'Category';

  const currentImg = images[imgIdx] || product.image;
  const imgFailed = failedUrls[currentImg];
  const nutritionData = product.nutrition || DEFAULT_NUTRITION_BY_CATEGORY[categorySlug] || null;

  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12 space-y-10">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-xs text-dark-400" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-dark-900 font-medium">Home</Link>
          <ChevronRight size={12} />
          <Link to={`/category/${categorySlug}`} className="hover:text-dark-900 capitalize font-medium">{categoryLabel}</Link>
          <ChevronRight size={12} />
          <span className="text-dark-900 font-semibold truncate max-w-[220px]">{product.name}</span>
        </nav>

        {/* 1. Centered Blinkit-Style Hero Pedestal */}
        <section className="max-w-3xl mx-auto">
          <div
            onMouseEnter={() => setGalleryPaused(true)}
            onMouseLeave={() => setGalleryPaused(false)}
            className="bg-white border border-black/[0.07] rounded-[36px] p-6 sm:p-10 shadow-[0_18px_56px_rgba(0,0,0,0.05)] relative overflow-hidden"
          >
            {/* Radiant Halo Behind Centered Product */}
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full blur-3xl opacity-70 pointer-events-none"
              style={{ background: 'radial-gradient(circle, rgba(246,201,14,0.42) 0%, rgba(139,196,92,0.28) 52%, transparent 74%)' }}
            />

            {/* Top Floating Badges */}
            <div className="relative z-10 flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {product.discount > 0 && (
                  <span className="bg-[#0D0D0D] text-[#C7F249] font-mono-num text-xs font-bold px-3 py-1 rounded-full">
                    -{product.discount}% OFF
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 bg-green-50 border border-green-200 text-green-700 font-mono-num text-[11px] font-bold px-3 py-1 rounded-full">
                  <Clock size={12} /> 12 MIN DROP
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleItem(product)}
                  aria-label="Wishlist"
                  className={`p-2.5 rounded-full border transition-all ${
                    inWish ? 'bg-red-50 border-red-200 text-red-500' : 'bg-white/90 border-black/[0.08] text-dark-500 hover:border-red-300'
                  }`}
                >
                  <Heart size={16} fill={inWish ? 'currentColor' : 'none'} />
                </button>
                <button
                  onClick={() => { if (navigator.share) navigator.share({ title: product.name, url: window.location.href }); }}
                  aria-label="Share"
                  className="p-2.5 rounded-full border bg-white/90 border-black/[0.08] text-dark-500 hover:border-dark-400 transition-colors"
                >
                  <Share2 size={16} />
                </button>
              </div>
            </div>

            {/* Centered Product Image */}
            <div className="relative z-10 h-64 sm:h-80 flex items-center justify-center my-2">
              {!imgFailed ? (
                <img
                  key={currentImg}
                  src={currentImg}
                  alt={product.name}
                  onError={() => setFailedUrls((f) => ({ ...f, [currentImg]: true }))}
                  className="max-h-full max-w-full object-contain drop-shadow-[0_22px_36px_rgba(0,0,0,0.14)] animate-fade-in"
                />
              ) : (
                <div className="text-7xl" role="img" aria-label="Image unavailable">🛍️</div>
              )}

              {!product.inStock && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center rounded-2xl">
                  <span className="badge-out text-base font-bold px-5 py-2 rounded-full">Out of Stock</span>
                </div>
              )}
            </div>

            {/* Rotating Thumbnails */}
            {images.length > 1 && (
              <div className="relative z-10 flex items-center justify-center gap-2.5 mt-4">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setImgIdx(i)}
                    className={`w-14 h-14 rounded-2xl overflow-hidden border-2 bg-white p-1 transition-all duration-200 ${
                      i === imgIdx ? 'border-[#0D0D0D] scale-105 shadow-md' : 'border-black/[0.08] opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            )}

            {/* Centered Product Title, Price & Primary CTA */}
            <div className="relative z-10 text-center mt-6 pt-6 border-t border-black/[0.06]">
              <p className="font-mono-num text-[11px] uppercase tracking-widest text-dark-400 font-bold mb-1">
                {product.brand || categoryLabel} · {product.weight || 'Standard Pack'}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-dark-900 leading-tight max-w-xl mx-auto">
                {product.name}
              </h1>

              <div className="flex items-center justify-center gap-3 mt-3">
                <StarRating rating={product.rating} count={product.reviewCount} size={15} />
              </div>

              <div className="flex items-baseline justify-center gap-3 mt-4 mb-6">
                <span className="font-mono-num text-3xl sm:text-4xl font-bold text-dark-900">₹{product.price}</span>
                {product.originalPrice > product.price && (
                  <span className="font-mono-num text-lg text-dark-300 line-through">₹{product.originalPrice}</span>
                )}
              </div>

              <div className="max-w-sm mx-auto">
                {product.inStock ? (
                  inCart ? (
                    <div className="flex items-center justify-center gap-3">
                      <QuantityControl
                        quantity={cartItem?.quantity || 1}
                        min={0}
                        onIncrease={() => updateQty(product.id, (cartItem?.quantity || 1) + 1)}
                        onDecrease={() => {
                          const qty = (cartItem?.quantity || 1) - 1;
                          if (qty <= 0) removeFromCart(product);
                          else updateQty(product.id, qty);
                        }}
                      />
                      <Link to="/cart" className="btn-primary flex-1 text-center">
                        View Cart →
                      </Link>
                    </div>
                  ) : (
                    <button
                      onClick={() => addToCart(product)}
                      className="btn-primary w-full py-3.5 text-base flex items-center justify-center gap-2 shadow-lg"
                    >
                      <Plus size={18} strokeWidth={2.5} /> Add to Cart · ₹{product.price}
                    </button>
                  )
                ) : (
                  <button disabled className="w-full py-3.5 rounded-full font-bold text-dark-400 bg-dark-100 cursor-not-allowed">
                    Out of Stock
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-dark-500 mt-5">
                <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-green-600" /> 100% Authentic</span>
                <span className="flex items-center gap-1.5"><Truck size={14} className="text-blue-600" /> Free delivery ₹399+</span>
                <span className="flex items-center gap-1.5"><Clock size={14} className="text-amber-600" /> Quality checked</span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Product Details & Nutritional Information (Blinkit-style below) */}
        <section className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Highlights & Description */}
          <div className="bg-white rounded-[28px] border border-black/[0.07] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">
              SPECIFICATIONS
            </p>
            <h2 className="font-display text-xl font-bold text-dark-900 mb-3 flex items-center gap-2">
              <Info size={18} className="text-brand-600" /> Product Details
            </h2>
            <p className="text-dark-600 text-sm leading-relaxed mb-4">
              {product.description || `${product.name} delivered fresh and sealed directly from QuickKart's temperature-controlled dark store in 12 minutes.`}
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-neutral-50 rounded-2xl p-3 border border-black/[0.04]">
                <p className="text-dark-400">Brand</p>
                <p className="font-bold text-dark-900 mt-0.5">{product.brand || 'QuickKart Verified'}</p>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3 border border-black/[0.04]">
                <p className="text-dark-400">Pack Size</p>
                <p className="font-mono-num font-bold text-dark-900 mt-0.5">{product.weight || '1 Unit'}</p>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3 border border-black/[0.04]">
                <p className="text-dark-400">Category</p>
                <p className="font-bold text-dark-900 capitalize mt-0.5">{categoryLabel}</p>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3 border border-black/[0.04]">
                <p className="text-dark-400">Availability</p>
                <p className="font-bold text-green-600 mt-0.5">{product.stockStatus || 'In Stock'}</p>
              </div>
            </div>
          </div>

          {/* Nutritional Information */}
          <div className="bg-white rounded-[28px] border border-black/[0.07] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">
              PER 100G / SERVING
            </p>
            <h2 className="font-display text-xl font-bold text-dark-900 mb-3">
              Nutritional <span className="font-serif-italic font-normal text-2xl text-dark-700">Value</span>
            </h2>
            {nutritionData ? (
              <div className="grid grid-cols-2 gap-3 mt-4">
                {Object.entries(nutritionData).map(([k, v]) => (
                  <div key={k} className="bg-neutral-50 rounded-2xl p-3.5 border border-black/[0.04] flex items-center justify-between">
                    <span className="text-xs font-semibold text-dark-500 capitalize">{k}</span>
                    <span className="font-mono-num text-sm font-bold text-dark-900">{v}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5 mt-4 text-xs text-dark-600">
                <div className="flex items-center justify-between bg-neutral-50 rounded-2xl p-3 border border-black/[0.04]">
                  <span>Quality Standard</span>
                  <span className="font-bold text-dark-900">100% Genuine</span>
                </div>
                <div className="flex items-center justify-between bg-neutral-50 rounded-2xl p-3 border border-black/[0.04]">
                  <span>Storage</span>
                  <span className="font-bold text-dark-900">Cool &amp; Dry Place</span>
                </div>
                <div className="flex items-center justify-between bg-neutral-50 rounded-2xl p-3 border border-black/[0.04]">
                  <span>Dispatch Time</span>
                  <span className="font-mono-num font-bold text-green-600">Under 3 Mins</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 3. AI "Goes Well With" Pairings */}
        {pairings.length > 0 && (
          <section>
            <div className="flex items-end justify-between mb-4">
              <div>
                <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-600 mb-1 flex items-center gap-1">
                  <Sparkles size={11} /> AI PAIRINGS
                </p>
                <h2 className="font-display text-2xl font-bold text-dark-900">
                  Pairs <span className="font-serif-italic font-normal text-3xl text-dark-700">effortlessly</span> with
                </h2>
              </div>
            </div>
            <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2 snap-row">
              {pairings.map(({ product: p, reason }) => {
                const added = isInCart(p.id);
                return (
                  <div
                    key={p.id}
                    className="flex-shrink-0 w-44 sm:w-48 snap-card bg-white rounded-[22px] border border-black/[0.07] p-3 flex flex-col justify-between shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
                  >
                    <Link to={`/product/${p.id}`} className="block mb-2">
                      <div className="h-28 flex items-center justify-center bg-neutral-50/70 rounded-xl p-2 mb-2">
                        <img src={p.image} alt={p.name} className="max-h-full max-w-full object-contain" />
                      </div>
                      <p className="font-display text-xs font-bold text-dark-900 line-clamp-2">{p.name}</p>
                      <p className="text-[11px] text-amber-700 font-medium line-clamp-1 mt-1">✨ {reason}</p>
                    </Link>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono-num text-sm font-bold text-dark-900">₹{p.price}</span>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => addToCart(p, { showSuggestions: false })}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors ${
                          added ? 'bg-green-100 text-green-700' : 'bg-[#0D0D0D] text-white hover:bg-brand-500 hover:text-dark-900'
                        }`}
                      >
                        {added ? <><Check size={11} /> Added</> : <><Plus size={11} /> Add</>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. Similar Products */}
        {similar.length > 0 && (
          <ProductSection
            indexTag="MORE LIKE THIS"
            title="Similar"
            accentWord="picks"
            subtitle={`More from ${categoryLabel}`}
            products={similar}
          />
        )}
      </div>
    </div>
  );
}

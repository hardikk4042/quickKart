// src/pages/Home.jsx
// Awwwards + MANA-inspired Editorial Storefront on Pure White Canvas

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { productAPI, categoryAPI } from '@services/product.api';
import CategoryCard from '@components/common/CategoryCard';
import HeroBanner from '@components/common/HeroBanner';
import ProductSection from '@components/product/ProductSection';

const CATEGORY_STYLE_FALLBACKS = {
  'fruits-vegetables':       { icon: '🥦', bg: '#EBF8DF' },
  'dairy-breakfast':         { icon: '🥛', bg: '#E6F0FF' },
  'snacks':                  { icon: '🍿', bg: '#FFF4D6' },
  'beverages':               { icon: '🧃', bg: '#EDE9FE' },
  'instant-food':            { icon: '🍜', bg: '#FFE8E8' },
  'personal-care':           { icon: '🧴', bg: '#FCE7F3' },
  'household':               { icon: '🧹', bg: '#E0F7FA' },
  'bakery':                  { icon: '🍞', bg: '#FFF0DB' },
  'stationery':              { icon: '📝', bg: '#E8ECFF' },
  'electronics':             { icon: '🔌', bg: '#F1F5F9' },
  'atta-rice-dals':          { icon: '🌾', bg: '#FEF9C3' },
  'oil-ghee-masala':         { icon: '🫙', bg: '#FEF3C7' },
  'biscuits-cookies':        { icon: '🍪', bg: '#FEF3C7' },
  'chocolates-sweets':       { icon: '🍫', bg: '#FDE8FF' },
  'breakfast-sauces':        { icon: '🥣', bg: '#F0FDF4' },
  'packaged-food':           { icon: '📦', bg: '#F1F5F9' },
  'tea-coffee':              { icon: '☕', bg: '#FEF3C7' },
  'ice-cream-frozen':        { icon: '🍦', bg: '#E0F2FE' },
  'meat-seafood':            { icon: '🍗', bg: '#FEE2E2' },
  'baby-care':               { icon: '👶', bg: '#FEF9C3' },
  'home-kitchen':            { icon: '🏠', bg: '#F0FDF4' },
  'pet-care':                { icon: '🐾', bg: '#FEF3C7' },
  'pooja-festive':           { icon: '🪔', bg: '#FEF9C3' },
  'adult-personal-wellness': { icon: '💊', bg: '#F1F5F9' },
  'other-essentials':        { icon: '🛡️', bg: '#F3F4F6' },
};

function enrichCategory(cat) {
  const fallback = CATEGORY_STYLE_FALLBACKS[cat.slug] || { icon: '🛍️', bg: '#F3F4F6' };
  return {
    ...cat,
    icon:  fallback.icon,
    bg:    fallback.bg,
    count: cat._count?.products ?? 0,
  };
}

const MARQUEE_ITEMS = [
  '⚡ 12-MIN EXPRESS DROP',
  '✨ AI RECIPE BUNDLER',
  '🥑 FARM-FRESH PRODUCE',
  '🍦 FROST-READY DELIVERY',
  '🚫 ZERO SURGE DRAMA',
  '🛒 SMART CART PAIRINGS',
];

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [sections, setSections] = useState({ trending: [], bestSellers: [], deals: [], fresh: [] });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'QuickKart — Groceries, faster than your cravings.';
    (async () => {
      try {
        const [cats, trending, bestSellers, deals, fresh] = await Promise.all([
          categoryAPI.getCategories(),
          productAPI.getTrending(),
          productAPI.getBestSellers(),
          productAPI.getTopDeals(),
          productAPI.getFreshPicks(),
        ]);
        setCategories(cats.map(enrichCategory));
        setSections({ trending, bestSellers, deals, fresh });
      } catch (e) {
        console.error('Home data load error:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12 space-y-12">
        {/* Asymmetric Awwwards Bento Hero */}
        <HeroBanner />

        {/* Kinetic Editorial Marquee */}
        <div className="overflow-hidden border-y border-black/[0.07] py-3 -mx-4 sm:mx-0 sm:rounded-2xl sm:border sm:bg-neutral-50/60">
          <div className="animate-marquee flex items-center gap-8">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span key={idx} className="font-mono-num text-xs font-bold tracking-wider text-dark-800 whitespace-nowrap flex items-center gap-8">
                {item}
                <span className="text-dark-300">/</span>
              </span>
            ))}
          </div>
        </div>

        {/* Category Dock */}
        <section>
          <div className="flex items-end justify-between mb-6">
            <div>
              <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">
                00 / AISLES
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-dark-900 leading-none">
                Shop by <span className="font-serif-italic font-normal text-3xl sm:text-4xl text-dark-700">craving</span>
              </h2>
            </div>
            <button
              onClick={() => navigate('/category')}
              className="text-xs font-bold text-dark-900 hover:bg-[#0D0D0D] hover:text-white border border-black/[0.1] px-3.5 py-2 rounded-full transition-colors flex items-center gap-1"
            >
              All 25 aisles <ArrowUpRight size={13} />
            </button>
          </div>
          {loading ? (
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-3 sm:gap-4">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="flex flex-col items-center gap-2">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-neutral-100 animate-pulse" />
                  <div className="h-3 w-14 bg-neutral-100 animate-pulse rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-3 sm:gap-4">
              {categories.slice(0, 10).map((cat) => (
                <CategoryCard key={cat.id} category={cat} />
              ))}
            </div>
          )}
        </section>

        {/* Product Showcases */}
        <ProductSection
          indexTag="01 / TRENDING"
          title="Most"
          accentWord="obsessed-over"
          subtitle="What your neighbourhood is ordering right now"
          products={sections.trending}
          isLoading={loading}
          seeAllHref="/search?sort=trending"
        />

        <ProductSection
          indexTag="02 / CROWD FAVORITES"
          title="All-time"
          accentWord="bestsellers"
          subtitle="Top-rated staples that never miss"
          products={sections.bestSellers}
          isLoading={loading}
          seeAllHref="/search?sort=popular"
        />

        <ProductSection
          indexTag="03 / FARM DROP"
          title="Crisp &"
          accentWord="garden-fresh"
          subtitle="Picked this morning, delivered in minutes"
          products={sections.fresh}
          isLoading={loading}
          seeAllHref="/category/fruits-vegetables"
        />

        <ProductSection
          indexTag="04 / STEALS"
          title="Today's"
          accentWord="price drops"
          subtitle="Up to 40% off across essentials"
          products={sections.deals}
          isLoading={loading}
          seeAllHref="/search?sort=discount"
        />

        {/* Editorial Sassy Manifesto Banner */}
        <section className="relative rounded-[32px] bg-[#0D0D0D] text-white p-8 sm:p-14 overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-brand-500/25 blur-3xl pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute -left-20 -bottom-20 w-72 h-72 rounded-full bg-[#C7F249]/15 blur-3xl pointer-events-none"
          />
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-end justify-between gap-8">
            <div className="max-w-xl">
              <span className="inline-block font-mono-num text-[11px] font-bold uppercase tracking-widest text-[#C7F249] mb-3">
                THE QUICKKART STANDARD
              </span>
              <h2 className="font-display text-3xl sm:text-5xl font-bold leading-[1.05]">
                Life&apos;s too short for{' '}
                <span className="font-serif-italic font-normal text-brand-400 text-4xl sm:text-6xl">
                  45-minute
                </span>{' '}
                grocery queues.
              </h2>
              <p className="text-white/65 text-sm mt-4 max-w-md leading-relaxed">
                AI-powered recipe bundles, smart basket pairings, and dark-store dispatch in 12 minutes flat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/search?q=breakfast+combo&ai=1')}
              className="px-6 py-3.5 rounded-full bg-[#C7F249] text-dark-900 font-display font-bold text-sm
                         hover:bg-brand-400 transition-colors flex items-center gap-2 flex-shrink-0"
            >
              Try AI Bundle Builder <ArrowUpRight size={16} />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

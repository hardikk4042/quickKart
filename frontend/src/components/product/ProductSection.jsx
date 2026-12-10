// src/components/product/ProductSection.jsx
import { useRef } from 'react';
import { ChevronRight, ChevronLeft, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProductCard from './ProductCard';
import { ProductCardSkeleton } from '@components/common/SkeletonLoader';

export default function ProductSection({ indexTag, title, accentWord, subtitle, products = [], isLoading, seeAllHref }) {
  const scrollRef = useRef(null);

  const scroll = (dir) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: dir * 260, behavior: 'smooth' });
  };

  return (
    <section className="relative">
      {/* Editorial Header */}
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          {indexTag && (
            <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">
              {indexTag}
            </p>
          )}
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-dark-900 leading-none">
            {title}{' '}
            {accentWord && (
              <span className="font-serif-italic font-normal text-3xl sm:text-4xl text-dark-700">
                {accentWord}
              </span>
            )}
          </h2>
          {subtitle && <p className="text-xs sm:text-sm text-dark-400 font-medium mt-1.5">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => scroll(-1)}
            aria-label="Scroll left"
            className="hidden sm:flex w-9 h-9 items-center justify-center rounded-full border border-black/[0.08] bg-white hover:bg-[#0D0D0D] hover:text-white transition-colors"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => scroll(1)}
            aria-label="Scroll right"
            className="hidden sm:flex w-9 h-9 items-center justify-center rounded-full border border-black/[0.08] bg-white hover:bg-[#0D0D0D] hover:text-white transition-colors"
          >
            <ChevronRight size={16} />
          </button>
          {seeAllHref && (
            <Link
              to={seeAllHref}
              className="text-xs font-bold text-dark-900 hover:bg-[#0D0D0D] hover:text-white border border-black/[0.1] px-3.5 py-2 rounded-full transition-colors flex items-center gap-1"
            >
              View all <ArrowUpRight size={13} />
            </Link>
          )}
        </div>
      </div>

      {/* Adaptive snap-scroll row */}
      <div ref={scrollRef} className="flex gap-3.5 overflow-x-auto no-scrollbar pb-3 snap-row edge-fade-x">
        {isLoading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex-shrink-0 w-44 sm:w-48 snap-card">
                <ProductCardSkeleton />
              </div>
            ))
          : products.map((product) => (
              <div key={product.id} className="flex-shrink-0 w-44 sm:w-48 snap-card cv-card">
                <ProductCard product={product} />
              </div>
            ))}
      </div>
    </section>
  );
}

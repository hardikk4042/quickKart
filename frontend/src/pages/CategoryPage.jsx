// src/pages/CategoryPage.jsx
import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { productAPI, categoryAPI } from '@services/product.api';
import ProductCard from '@components/product/ProductCard';
import { ProductGridSkeleton } from '@components/common/SkeletonLoader';
import EmptyState, { ErrorState } from '@components/common/EmptyState';

const CATEGORY_STYLE_FALLBACKS = {
  'fruits-vegetables':       { icon: '🥦', bg: '#DCFCE7' },
  'dairy-breakfast':         { icon: '🥛', bg: '#DBEAFE' },
  'snacks':                  { icon: '🍿', bg: '#FEF3C7' },
  'beverages':               { icon: '🧃', bg: '#EDE9FE' },
  'instant-food':            { icon: '🍜', bg: '#FEE2E2' },
  'personal-care':           { icon: '🧴', bg: '#FCE7F3' },
  'household':               { icon: '🧹', bg: '#CFFAFE' },
  'bakery':                  { icon: '🍞', bg: '#FEF3C7' },
  'stationery':              { icon: '📝', bg: '#E0E7FF' },
  'electronics':             { icon: '🔌', bg: '#F3F4F6' },
  'atta-rice-dals':          { icon: '🌾', bg: '#FEF9C3' },
  'oil-ghee-masala':         { icon: '🫙', bg: '#FEF3C7' },
  'biscuits-cookies':        { icon: '🍪', bg: '#FEF3C7' },
  'chocolates-sweets':       { icon: '🍫', bg: '#FDE8FF' },
  'breakfast-sauces':        { icon: '🥣', bg: '#F0FDF4' },
  'packaged-food':           { icon: '📦', bg: '#F1F5F9' },
  'tea-coffee':              { icon: '☕', bg: '#FEF3C7' },
  'ice-cream-frozen':        { icon: '🍦', bg: '#EDE9FE' },
  'meat-seafood':            { icon: '🍗', bg: '#FEE2E2' },
  'baby-care':               { icon: '👶', bg: '#FEF9C3' },
  'home-kitchen':            { icon: '🏠', bg: '#F0FDF4' },
  'pet-care':                { icon: '🐾', bg: '#FEF3C7' },
  'pooja-festive':           { icon: '🪔', bg: '#FEF9C3' },
  'adult-personal-wellness': { icon: '💊', bg: '#F1F5F9' },
  'other-essentials':        { icon: '🛡️', bg: '#F3F4F6' },
};

const SORT_OPTIONS = [
  { value: 'newest',     label: 'Featured / Newest' },
  { value: 'price_asc',  label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating',     label: 'Top Rated' },
  { value: 'discount',   label: 'Biggest Discount' },
];

const PAGE_LIMIT = 20;

function validateRupeeRange(minStr, maxStr) {
  const minTrim = minStr.trim();
  const maxTrim = maxStr.trim();
  let minNum;
  let maxNum;

  if (minTrim !== '') {
    minNum = Number(minTrim);
    if (!Number.isFinite(minNum) || minNum < 0) {
      return 'Minimum price must be 0 or greater.';
    }
  }
  if (maxTrim !== '') {
    maxNum = Number(maxTrim);
    if (!Number.isFinite(maxNum) || maxNum < 0) {
      return 'Maximum price must be 0 or greater.';
    }
  }
  if (minNum !== undefined && maxNum !== undefined && minNum > maxNum) {
    return 'Minimum price cannot be greater than maximum price.';
  }
  return null;
}

export default function CategoryPage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();

  const subSlug  = params.get('sub') || '';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const sort     = params.get('sort') || 'newest';
  const page     = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);

  const [category, setCategory]     = useState(null);
  const [products, setProducts]     = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading]       = useState(true);
  const [notFound, setNotFound]     = useState(false);
  const [error, setError]           = useState(null);

  const [minInput, setMinInput]     = useState(minPrice);
  const [maxInput, setMaxInput]     = useState(maxPrice);
  const [priceError, setPriceError] = useState(null);

  useEffect(() => {
    setMinInput(minPrice);
    setMaxInput(maxPrice);
    setPriceError(validateRupeeRange(minPrice, maxPrice));
  }, [minPrice, maxPrice]);

  // Load category metadata when slug changes
  useEffect(() => {
    let active = true;
    setNotFound(false);
    setError(null);
    categoryAPI.getCategoryBySlug(slug)
      .then((cat) => {
        if (!active) return;
        if (!cat) {
          setNotFound(true);
          setCategory(null);
          return;
        }
        const fallback = CATEGORY_STYLE_FALLBACKS[cat.slug] || { icon: '🛍️', bg: '#F3F4F6' };
        setCategory({ ...cat, icon: fallback.icon, bg: cat.imageUrl ? undefined : fallback.bg });
        document.title = `${cat.name} — QuickKart`;
      })
      .catch((err) => {
        if (!active) return;
        if (err?.error?.code === 'NOT_FOUND' || err?.message?.toLowerCase().includes('not found')) {
          setNotFound(true);
        } else {
          setError(err.message || 'Failed to load category');
        }
      });
    return () => { active = false; };
  }, [slug]);

  const loadProducts = useCallback(async () => {
    if (notFound) return;
    const validationErr = validateRupeeRange(minPrice, maxPrice);
    if (validationErr) {
      setPriceError(validationErr);
      setProducts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await productAPI.getProducts({
        categorySlug: subSlug || slug,
        minPrice: minPrice !== '' ? minPrice : undefined,
        maxPrice: maxPrice !== '' ? maxPrice : undefined,
        sort,
        page,
        limit: PAGE_LIMIT,
      });
      setProducts(res.products || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: res.total || 0 });
    } catch (err) {
      setProducts([]);
      setError(err.message || 'Failed to load category products');
    } finally {
      setLoading(false);
    }
  }, [slug, subSlug, minPrice, maxPrice, sort, page, notFound]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const updateParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(params);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    if (resetPage) next.delete('page');
    setParams(next);
  };

  const applyPriceFilter = (e) => {
    e.preventDefault();
    const errMsg = validateRupeeRange(minInput, maxInput);
    if (errMsg) {
      setPriceError(errMsg);
      return;
    }
    setPriceError(null);
    updateParams({
      minPrice: minInput.trim(),
      maxPrice: maxInput.trim(),
    });
  };

  const resetFilters = () => {
    setMinInput('');
    setMaxInput('');
    setPriceError(null);
    setParams(new URLSearchParams());
  };

  const subs = category?.children ?? [];
  const totalCount = pagination?.total ?? products.length;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const hasFilters = Boolean(subSlug || minPrice !== '' || maxPrice !== '' || sort !== 'newest');

  if (!loading && notFound) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <EmptyState title="Category not found" actionHref="/" actionLabel="Go Home" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-dark-400 mb-5">
        <Link to="/" className="hover:text-dark-700">Home</Link>
        <ChevronRight size={12} />
        <Link to="/category" className="hover:text-dark-700">Categories</Link>
        <ChevronRight size={12} />
        <span className="text-dark-700 font-medium">{category?.name || '…'}</span>
      </nav>

      {/* Category banner */}
      {!category && loading ? (
        <div className="rounded-3xl bg-dark-100 animate-pulse h-28 mb-6" />
      ) : category && (
        <div
          className="rounded-3xl p-6 sm:p-8 mb-6 flex items-center gap-4 sm:gap-6"
          style={{ backgroundColor: category.bg || '#F3F4F6' }}
        >
          {category.imageUrl
            ? <img src={category.imageUrl} alt={category.name} className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl object-cover" />
            : <span className="text-5xl sm:text-7xl">{category.icon}</span>
          }
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-dark-900">{category.name}</h1>
            {category.description && (
              <p className="text-dark-500 text-sm mt-1">{category.description}</p>
            )}
            <p className="text-dark-400 text-sm mt-1">
              {loading ? 'Loading products...' : `${totalCount} product${totalCount === 1 ? '' : 's'} available`}
            </p>
          </div>
        </div>
      )}

      {/* Subcategory chips */}
      {subs.length > 0 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 mb-4">
          <button
            type="button"
            onClick={() => updateParams({ sub: '' })}
            className={`chip flex-shrink-0 ${!subSlug ? 'chip-active' : 'chip-inactive'}`}
          >
            All
          </button>
          {subs.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => updateParams({ sub: s.slug })}
              className={`chip flex-shrink-0 ${subSlug === s.slug ? 'chip-active' : 'chip-inactive'}`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      {/* Filter & Sort bar */}
      <div className="bg-white rounded-2xl shadow-card p-4 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <form onSubmit={applyPriceFilter} className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-dark-600 mr-1">Price (₹):</span>
          <input
            type="number"
            min="0"
            step="1"
            value={minInput}
            onChange={(e) => setMinInput(e.target.value)}
            placeholder="Min ₹"
            aria-label="Minimum price in rupees"
            className="input w-24 text-xs py-1.5"
          />
          <span className="text-dark-300 text-xs">–</span>
          <input
            type="number"
            min="0"
            step="1"
            value={maxInput}
            onChange={(e) => setMaxInput(e.target.value)}
            placeholder="Max ₹"
            aria-label="Maximum price in rupees"
            className="input w-24 text-xs py-1.5"
          />
          <button type="submit" className="btn-primary text-xs px-3 py-1.5">
            Apply
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="flex items-center gap-1 text-xs font-medium text-dark-500 hover:text-dark-900 px-2.5 py-1.5 border border-dark-200 rounded-xl"
            >
              <RotateCcw size={12} /> Reset
            </button>
          )}
          {priceError && (
            <span className="text-xs text-error w-full lg:w-auto" role="alert">{priceError}</span>
          )}
        </form>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => updateParams({ sort: opt.value === 'newest' ? '' : opt.value })}
              className={`chip flex-shrink-0 ${sort === opt.value ? 'chip-active' : 'chip-inactive'}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products */}
      {loading ? (
        <ProductGridSkeleton count={12} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProducts} />
      ) : products.length > 0 ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-8">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateParams({ page: page - 1 }, false)}
                className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm font-medium text-dark-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: page + 1 }, false)}
                className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          type="products"
          title="No products found"
          subtitle={hasFilters ? 'No active products match these filters.' : "Check back soon — we're stocking up."}
          actionLabel={hasFilters ? 'Reset Filters' : 'Continue Shopping'}
          action={hasFilters ? resetFilters : undefined}
          actionHref={hasFilters ? undefined : '/'}
        />
      )}
    </div>
  );
}

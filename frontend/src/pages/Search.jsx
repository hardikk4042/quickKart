// src/pages/Search.jsx
// Product search & discovery screen with URL-synced category, rupee price range, sorting, and pagination

import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, RotateCcw, Sparkles, ShoppingBag } from 'lucide-react';
import { productAPI, categoryAPI } from '@services/product.api';
import { aiAPI } from '@services/ai.api';
import { useCart } from '@hooks/useCart';
import ProductCard from '@components/product/ProductCard';
import { ProductGridSkeleton } from '@components/common/SkeletonLoader';
import EmptyState, { ErrorState } from '@components/common/EmptyState';
import toast from 'react-hot-toast';

const SORT_OPTIONS = [
  { value: 'relevance',  label: 'Relevance' },
  { value: 'price_asc',  label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating',     label: 'Top Rated' },
  { value: 'discount',   label: 'Biggest Discount' },
];

const PAGE_LIMIT = 20;

function looksLikeNaturalLanguage(q) {
  if (!q) return false;
  const lower = q.toLowerCase();
  if (/(ingredients|recipe|combo|under|below|less than|breakfast|chai time|movie|party|healthy|sick|cold|cough|sandwich)/i.test(lower)) {
    return true;
  }
  return q.trim().split(/\s+/).length >= 3;
}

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

export default function Search() {
  const [params, setParams] = useSearchParams();
  const query    = (params.get('q') || '').trim();
  const category = params.get('category') || '';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const sort     = params.get('sort') || 'relevance';
  const page     = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const aiParam  = params.get('ai');
  const isAiMode = aiParam === '1' || (aiParam !== '0' && looksLikeNaturalLanguage(query));

  const { addToCart } = useCart();

  const [categories, setCategories]     = useState([]);
  const [results, setResults]           = useState([]);
  const [pagination, setPagination]     = useState({ page: 1, totalPages: 1, total: 0 });
  const [aiMeta, setAiMeta]             = useState(null);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState(null);
  const [showFilter, setShowFilter]     = useState(true);

  const [minInput, setMinInput]         = useState(minPrice);
  const [maxInput, setMaxInput]         = useState(maxPrice);
  const [priceError, setPriceError]     = useState(null);

  // Keep draft inputs in sync with URL on browser back/forward or reset
  useEffect(() => {
    setMinInput(minPrice);
    setMaxInput(maxPrice);
    setPriceError(validateRupeeRange(minPrice, maxPrice));
  }, [minPrice, maxPrice]);

  // Load active categories once for the category filter
  useEffect(() => {
    categoryAPI.getCategories()
      .then((cats) => setCategories(cats.filter((c) => c.isActive !== false && !c.parentId)))
      .catch(() => setCategories([]));
  }, []);

  const hasActiveFilters = Boolean(
    query || category || minPrice !== '' || maxPrice !== '' || sort !== 'relevance'
  );

  const fetchProducts = useCallback(async () => {
    if (!hasActiveFilters) {
      setResults([]);
      setPagination({ page: 1, totalPages: 1, total: 0 });
      setAiMeta(null);
      setError(null);
      return;
    }

    const validationErr = validateRupeeRange(minPrice, maxPrice);
    if (validationErr) {
      setPriceError(validationErr);
      setResults([]);
      setAiMeta(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (isAiMode && query && !category && minPrice === '' && maxPrice === '') {
        const aiRes = await aiAPI.smartSearch(query, PAGE_LIMIT);
        setResults(aiRes.products || []);
        setPagination({ page: 1, totalPages: 1, total: (aiRes.products || []).length });
        setAiMeta({
          intentSummary: aiRes.intentSummary,
          keywords: aiRes.keywords || [],
          maxPriceRupees: aiRes.maxPriceRupees,
        });
      } else {
        setAiMeta(null);
        const res = await productAPI.search(query, {
          categorySlug: category || undefined,
          minPrice: minPrice !== '' ? minPrice : undefined,
          maxPrice: maxPrice !== '' ? maxPrice : undefined,
          sort,
          page,
          limit: PAGE_LIMIT,
        });
        setResults(res.products || []);
        setPagination(res.pagination || { page: 1, totalPages: 1, total: res.total || 0 });
      }
    } catch (err) {
      setResults([]);
      setAiMeta(null);
      setError(err.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [query, category, minPrice, maxPrice, sort, page, hasActiveFilters, isAiMode]);

  useEffect(() => {
    document.title = query ? `"${query}" — QuickKart Search` : 'Search & Discover — QuickKart';
    fetchProducts();
  }, [fetchProducts, query]);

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
    e?.preventDefault();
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

  const resetAllFilters = () => {
    setMinInput('');
    setMaxInput('');
    setPriceError(null);
    setParams(new URLSearchParams());
  };

  const totalCount = pagination?.total ?? results.length;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          {query ? (
            <>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-dark-900">
                Results for <span className="font-serif-italic font-normal text-3xl sm:text-4xl text-dark-700">"{query}"</span>
              </h1>
              <p className="text-sm text-dark-400">
                {loading ? 'Searching...' : `${totalCount} product${totalCount === 1 ? '' : 's'} found`}
              </p>
            </>
          ) : hasActiveFilters ? (
            <>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-dark-900">
                Filtered <span className="font-serif-italic font-normal text-3xl sm:text-4xl text-dark-700">Products</span>
              </h1>
              <p className="text-sm text-dark-400">
                {loading ? 'Loading...' : `${totalCount} product${totalCount === 1 ? '' : 's'} found`}
              </p>
            </>
          ) : (
            <h1 className="text-xl font-bold text-dark-900">Search & Filter Products</h1>
          )}
        </div>

        <div className="flex items-center gap-2">
          {query && (
            <button
              type="button"
              onClick={() => updateParams({ ai: isAiMode ? '0' : '1' })}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-semibold transition-all
                ${isAiMode
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-dark-200 text-dark-600 hover:border-amber-300'}`}
            >
              <Sparkles size={14} className={isAiMode ? 'text-amber-500' : ''} />
              {isAiMode ? 'AI Search On' : 'Try AI Search'}
            </button>
          )}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dark-200 bg-white text-sm font-medium text-dark-600 hover:border-dark-400 hover:text-dark-900 transition-colors"
            >
              <RotateCcw size={14} /> Reset Filters
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowFilter(!showFilter)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-all
                        ${showFilter ? 'bg-brand-500 border-brand-500 text-dark-900' : 'bg-white border-dark-200 text-dark-600 hover:border-dark-400'}`}
          >
            <SlidersHorizontal size={16} /> Filters
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Filter Panel */}
        {showFilter && (
          <aside className="w-full md:w-64 flex-shrink-0">
            <div className="bg-white rounded-2xl shadow-card p-5 md:sticky md:top-20 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-dark-900">Filters</h3>
                <button
                  type="button"
                  onClick={() => setShowFilter(false)}
                  className="text-dark-400 hover:text-dark-700 md:hidden"
                  aria-label="Close filters"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Category */}
              <div>
                <label htmlFor="filter-category" className="text-sm font-semibold text-dark-700 mb-2 block">
                  Category
                </label>
                <select
                  id="filter-category"
                  value={category}
                  onChange={(e) => updateParams({ category: e.target.value })}
                  className="input text-sm"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Price Range (Rupees) */}
              <form onSubmit={applyPriceFilter}>
                <p className="text-sm font-semibold text-dark-700 mb-2">Price Range (₹)</p>
                <div className="flex gap-2 mb-2">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={minInput}
                    onChange={(e) => setMinInput(e.target.value)}
                    className="input text-xs"
                    placeholder="Min ₹"
                    aria-label="Minimum price in rupees"
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={maxInput}
                    onChange={(e) => setMaxInput(e.target.value)}
                    className="input text-xs"
                    placeholder="Max ₹"
                    aria-label="Maximum price in rupees"
                  />
                </div>
                {priceError && (
                  <p className="text-xs text-error mb-2" role="alert">{priceError}</p>
                )}
                <button
                  type="submit"
                  className="w-full btn-primary py-2 text-xs font-bold"
                >
                  Apply Price
                </button>
              </form>

              {/* Reset */}
              <button
                type="button"
                onClick={resetAllFilters}
                className="w-full text-sm text-dark-500 hover:text-dark-900 font-medium py-2 border border-dark-200 rounded-xl transition-colors"
              >
                Reset Filters
              </button>
            </div>
          </aside>
        )}

        {/* Main */}
        <div className="flex-1 min-w-0">
          {/* AI Intent Banner */}
          {aiMeta && results.length > 0 && !loading && (
            <div className="mb-5 bg-amber-50/80 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-amber-900 flex items-center gap-1.5">
                  <Sparkles size={15} className="text-amber-500" /> {aiMeta.intentSummary}
                </p>
                {aiMeta.keywords?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {aiMeta.keywords.map((kw) => (
                      <span key={kw} className="text-[11px] bg-white border border-amber-200 text-amber-800 px-2 py-0.5 rounded-full font-medium">
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const inStock = results.filter((p) => p.inStock);
                  inStock.forEach((p) => addToCart(p, { showSuggestions: false }));
                  if (inStock.length > 0) {
                    toast.success(`Added ${inStock.length} items to cart`);
                  }
                }}
                className="btn-primary px-4 py-2 text-xs font-bold flex items-center gap-1.5 flex-shrink-0"
              >
                <ShoppingBag size={14} /> Add Bundle ({results.filter((p) => p.inStock).length})
              </button>
            </div>
          )}

          {/* Sort bar */}
          <div className="flex items-center gap-2 mb-5 overflow-x-auto no-scrollbar pb-1">
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateParams({ sort: opt.value === 'relevance' ? '' : opt.value })}
                className={`chip flex-shrink-0 ${sort === opt.value ? 'chip-active' : 'chip-inactive'}`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Results */}
          {loading ? (
            <ProductGridSkeleton count={12} />
          ) : error ? (
            <ErrorState message={error} onRetry={fetchProducts} />
          ) : results.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {results.map((p) => <ProductCard key={p.id} product={p} />)}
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
          ) : hasActiveFilters ? (
            <EmptyState
              type="search"
              title="No products found"
              subtitle="No active products matched your current search or filters."
              actionLabel="Reset Filters"
              action={resetAllFilters}
            />
          ) : (
            <EmptyState
              type="search"
              title="Search or pick a filter"
              subtitle="Use the search bar above or choose a category and price range to discover products."
            />
          )}
        </div>
      </div>
    </div>
  );
}

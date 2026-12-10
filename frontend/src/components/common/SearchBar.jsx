// src/components/common/SearchBar.jsx
import { useState, useRef, useEffect } from 'react';
import { Search, X, Clock, TrendingUp, Sparkles } from 'lucide-react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { productAPI } from '@services/product.api';

const POPULAR = ['milk', 'bread', 'eggs', 'chips', 'maggi', 'coffee'];
const AI_PROMPTS = ['breakfast combo', 'ingredients for pasta', 'snacks under ₹200', 'chai time'];

export default function SearchBar({ className = '', autoFocus = false }) {
  const [query, setQuery]     = useState('');
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [recents, setRecents] = useState(() => {
    try { return JSON.parse(localStorage.getItem('qk_recents') || '[]'); } catch { return []; }
  });
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (location.pathname === '/search') {
      setQuery(searchParams.get('q') || '');
    }
  }, [location.pathname, searchParams]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      productAPI.search(trimmed, { limit: 5 })
        .then((res) => {
          if (active) setSuggestions(res?.products || []);
        })
        .catch(() => {
          if (active) setSuggestions([]);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => { if (autoFocus) inputRef.current?.focus(); }, [autoFocus]);

  // Futuristic Cmd+K / "/" keyboard shortcut to jump to search
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === '/') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const saveRecent = (q) => {
    const updated = [q, ...recents.filter(r => r !== q)].slice(0, 5);
    setRecents(updated);
    localStorage.setItem('qk_recents', JSON.stringify(updated));
  };

  const navigateToSearch = (rawText, { ai = false } = {}) => {
    const trimmed = rawText.trim();
    const next = new URLSearchParams(location.pathname === '/search' ? searchParams : undefined);
    if (trimmed) {
      next.set('q', trimmed);
      saveRecent(trimmed);
    } else {
      next.delete('q');
    }
    if (ai) next.set('ai', '1');
    else next.delete('ai');
    next.delete('page');
    const qs = next.toString();
    navigate(qs ? `/search?${qs}` : '/search');
    setFocused(false);
    inputRef.current?.blur();
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!query.trim() && location.pathname !== '/search') return;
    navigateToSearch(query);
  };

  const handleSuggestion = (text, opts = {}) => {
    setQuery(text);
    navigateToSearch(text, opts);
  };

  const clearRecent = (e, r) => {
    e.stopPropagation();
    const updated = recents.filter(x => x !== r);
    setRecents(updated);
    localStorage.setItem('qk_recents', JSON.stringify(updated));
  };

  const showDropdown = focused && (query.length > 1 ? suggestions.length > 0 : recents.length > 0 || POPULAR.length > 0);

  return (
    <div className={`relative ${className}`}>
      <form onSubmit={handleSubmit} className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300 pointer-events-none" size={18} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 200)}
          placeholder="Search milk, 'ingredients for pasta', 'snacks under ₹200'..."
          className="w-full bg-black/[0.035] border border-black/[0.08] focus:border-[#0D0D0D] focus:bg-white
                     focus:ring-2 focus:ring-brand-500/25 rounded-full pl-10 pr-16 py-2.5 text-sm
                     font-medium text-dark-800 placeholder:text-dark-300 outline-none transition-all duration-200"
          aria-label="Search products"
        />
        {!query && (
          <kbd className="hidden md:inline-flex items-center gap-0.5 absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-mono-num font-bold text-dark-400 bg-white border border-black/[0.08] px-1.5 py-0.5 rounded-md pointer-events-none">
            ⌘K
          </kbd>
        )}
        {query && (
          <button type="button" onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-300 hover:text-dark-600">
            <X size={16} />
          </button>
        )}
      </form>

      {/* Dropdown */}
      {showDropdown && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-dark-100 rounded-2xl shadow-card-hover
                        z-50 overflow-hidden animate-slide-down">
          {query.length > 1 ? (
            // Suggestions
            <div className="py-2">
              {suggestions.map(p => (
                <button
                  key={p.id}
                  onClick={() => handleSuggestion(p.name)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-dark-50 text-left transition-colors"
                >
                  <img src={p.image || p.images?.[0]} alt={p.name} className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-dark-900 truncate">{p.name}</p>
                    <p className="text-xs text-dark-400">{p.unit || p.weight} · ₹{p.price}</p>
                  </div>
                </button>
              ))}
              <button
                onClick={handleSubmit}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-brand-50 text-left border-t border-dark-50 transition-colors"
              >
                <Search size={16} className="text-brand-500 flex-shrink-0" />
                <span className="text-sm text-brand-600 font-medium">Search for "{query}"</span>
              </button>
              <button
                onClick={() => handleSuggestion(query, { ai: true })}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-amber-50 text-left border-t border-dark-50 transition-colors"
              >
                <Sparkles size={16} className="text-amber-500 flex-shrink-0" />
                <span className="text-sm text-amber-700 font-semibold">AI Smart Search for "{query}"</span>
              </button>
            </div>
          ) : (
            // Recents + Popular
            <div className="py-2">
              {recents.length > 0 && (
                <>
                  <p className="text-xs text-dark-400 font-semibold px-4 py-1.5 uppercase tracking-wide">Recent</p>
                  {recents.map(r => (
                    <button key={r} onClick={() => handleSuggestion(r)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-2 hover:bg-dark-50 text-left">
                      <span className="flex items-center gap-2 text-sm text-dark-700">
                        <Clock size={14} className="text-dark-300" /> {r}
                      </span>
                      <button onClick={(e) => clearRecent(e, r)} className="text-dark-300 hover:text-dark-600">
                        <X size={14} />
                      </button>
                    </button>
                  ))}
                </>
              )}
              <p className="text-xs text-dark-400 font-semibold px-4 py-1.5 uppercase tracking-wide border-t border-dark-50 mt-1">Popular</p>
              <div className="flex flex-wrap gap-2 px-4 pb-2 pt-1">
                {POPULAR.map(s => (
                  <button key={s} onClick={() => handleSuggestion(s)}
                    className="chip chip-inactive">
                    <TrendingUp size={12} /> {s}
                  </button>
                ))}
              </div>
              <p className="text-xs text-amber-600 font-semibold px-4 py-1.5 uppercase tracking-wide border-t border-dark-50 mt-1 flex items-center gap-1">
                <Sparkles size={12} /> Try AI Recipe & Combo Search
              </p>
              <div className="flex flex-wrap gap-2 px-4 pb-3 pt-1">
                {AI_PROMPTS.map(p => (
                  <button key={p} onClick={() => handleSuggestion(p, { ai: true })}
                    className="text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full flex items-center gap-1 transition-colors">
                    <Sparkles size={11} /> {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

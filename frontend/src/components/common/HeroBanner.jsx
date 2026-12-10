// src/components/common/HeroBanner.jsx
// Asymmetric Awwwards + MANA-inspired Editorial Bento Hero on pure white canvas

import { useState, useEffect } from 'react';
import { ArrowUpRight, Sparkles, Zap } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

const SLIDES = [
  {
    id: '01',
    tag: 'FRESH DROP · 12 MINS',
    headlineLead: 'Groceries,',
    headlineItalic: 'faster',
    headlineTail: 'than your cravings.',
    subtitle: 'Farm-fresh greens, artisanal dairy & cold-pressed picks at your door before your kettle boils.',
    cta: 'Shop Fresh Harvest',
    ctaHref: '/category/fruits-vegetables',
    surface: 'bg-[#F3FCE4]',
    border: 'border-[#BCE876]',
    pillBg: 'bg-[#0D0D0D] text-[#C7F249]',
    glow: 'rgba(139, 196, 92, 0.55)',
    emoji: '🥑',
  },
  {
    id: '02',
    tag: 'AI BASKET CHEF',
    headlineLead: 'Craving pasta?',
    headlineItalic: 'One tap',
    headlineTail: 'gets the whole table.',
    subtitle: 'Type a recipe, mood, or budget. QuickKart AI builds your exact in-stock basket automatically.',
    cta: 'Build Pasta Bundle',
    ctaHref: '/search?q=ingredients+for+pasta&ai=1',
    surface: 'bg-[#FFF3D6]',
    border: 'border-[#FFD166]',
    pillBg: 'bg-[#0D0D0D] text-[#FFD166]',
    glow: 'rgba(239, 189, 81, 0.55)',
    emoji: '🍝',
  },
  {
    id: '03',
    tag: 'CHILLED & SWEET',
    headlineLead: 'Midnight',
    headlineItalic: 'scoop',
    headlineTail: '& frost-cold sips.',
    subtitle: 'Kulfis, Belgian bars, iced lattes & crunchy movie snacks delivered sub-zero in 12 minutes.',
    cta: 'Explore Frozen',
    ctaHref: '/category/ice-cream-frozen',
    surface: 'bg-[#FFEAF1]',
    border: 'border-[#F7A1C4]',
    pillBg: 'bg-[#0D0D0D] text-[#FF8FB1]',
    glow: 'rgba(231, 47, 99, 0.40)',
    emoji: '🍦',
  },
];

const AI_MOODS = [
  { emoji: '🍳', label: 'Breakfast Trio', query: 'breakfast combo', badge: 'Milk · Bread · Eggs' },
  { emoji: '🍝', label: 'Pasta Night',    query: 'ingredients for pasta', badge: 'Penne · Sauce · Cheese' },
  { emoji: '🎬', label: 'Under ₹200',     query: 'snacks under 200', badge: 'Chips · Drinks · Sweet' },
  { emoji: '☕', label: 'Chai Break',     query: 'chai time', badge: 'Tea · Biscuits · Rusk' },
];

export default function HeroBanner() {
  const [current, setCurrent] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setInterval(() => setCurrent((c) => (c + 1) % SLIDES.length), 5200);
    return () => clearInterval(timer);
  }, []);

  const slide = SLIDES[current];

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Main Kinetic Editorial World (7 cols) */}
      <div
        className={`lg:col-span-7 relative rounded-[28px] border ${slide.border} ${slide.surface}
                    p-6 sm:p-9 min-h-[280px] sm:min-h-[320px] flex flex-col justify-between overflow-hidden
                    transition-colors duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]`}
      >
        {/* Ambient radiant glow orb */}
        <div
          aria-hidden="true"
          className="absolute -right-12 -bottom-12 w-72 h-72 rounded-full blur-3xl pointer-events-none transition-all duration-700"
          style={{ background: `radial-gradient(circle, ${slide.glow} 0%, transparent 70%)` }}
        />

        {/* Floating monumental emoji */}
        <div
          aria-hidden="true"
          className="hidden sm:flex absolute right-7 bottom-12 text-[8.5rem] leading-none select-none
                     drop-shadow-[0_24px_30px_rgba(0,0,0,0.12)] transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-110"
        >
          {slide.emoji}
        </div>

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono-num font-bold tracking-wide ${slide.pillBg}`}>
            <Zap size={11} fill="currentColor" /> {slide.tag}
          </span>
          <span className="font-mono-num text-xs font-bold text-dark-900/50">
            {slide.id} / 0{SLIDES.length}
          </span>
        </div>

        {/* Center Editorial Headline */}
        <div className="relative z-10 my-5 max-w-md">
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-dark-900 leading-[1.03]">
            {slide.headlineLead}{' '}
            <span className="font-serif-italic text-4xl sm:text-[3.4rem] font-normal underline decoration-dark-900/20 underline-offset-4">
              {slide.headlineItalic}
            </span>{' '}
            {slide.headlineTail}
          </h1>
          <p className="text-xs sm:text-sm text-dark-600 mt-3 leading-relaxed max-w-sm">
            {slide.subtitle}
          </p>
        </div>

        {/* Bottom CTA + Interactive Slide Switcher */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <Link
            to={slide.ctaHref}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0D0D0D] text-white
                       text-xs sm:text-sm font-bold hover:bg-brand-500 hover:text-dark-900
                       transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-105 active:scale-95"
          >
            {slide.cta} <ArrowUpRight size={15} />
          </Link>

          <div className="flex items-center gap-1.5 bg-white/70 backdrop-blur-md border border-black/[0.06] rounded-full p-1">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setCurrent(idx)}
                aria-label={`Slide ${s.id}`}
                className={`px-2.5 py-1 rounded-full font-mono-num text-[11px] font-bold transition-all duration-300
                  ${idx === current ? 'bg-[#0D0D0D] text-white' : 'text-dark-500 hover:text-dark-900'}`}
              >
                {s.id}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Sassy Stacked Bento Cards (5 cols) */}
      <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
        {/* Card 1: AI Craving Matcher */}
        <div className="bg-white rounded-[28px] border border-black/[0.08] p-5 shadow-[0_4px_24px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Sparkles size={14} />
              </span>
              <div>
                <p className="font-display font-bold text-sm text-dark-900 leading-tight">AI Craving Matcher</p>
                <p className="text-[11px] text-dark-400">One tap builds your smart bundle</p>
              </div>
            </div>
            <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              LIVE
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {AI_MOODS.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => navigate(`/search?q=${encodeURIComponent(m.query)}&ai=1`)}
                className="group text-left p-2.5 rounded-2xl border border-black/[0.06] bg-neutral-50/70
                           hover:bg-[#0D0D0D] hover:border-[#0D0D0D] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-lg group-hover:scale-110 transition-transform">{m.emoji}</span>
                  <ArrowUpRight size={13} className="text-dark-300 group-hover:text-brand-400 transition-colors" />
                </div>
                <p className="text-xs font-bold text-dark-900 group-hover:text-white leading-tight">{m.label}</p>
                <p className="text-[10px] text-dark-400 group-hover:text-white/60 truncate mt-0.5">{m.badge}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Card 2: Dark Obsidian Express Stat Card */}
        <Link
          to="/category"
          className="group bg-[#0D0D0D] text-white rounded-[28px] p-5 flex items-center justify-between gap-4
                     hover:-translate-y-0.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-brand-500/25 blur-2xl pointer-events-none"
          />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2 h-2 rounded-full bg-[#C7F249] animate-pulse" />
              <span className="font-mono-num text-[10px] font-bold tracking-widest text-[#C7F249] uppercase">
                Dark Store Online
              </span>
            </div>
            <p className="font-display text-lg font-bold leading-snug">
              286+ essentials, <span className="font-serif-italic text-brand-400 font-normal text-xl">zero</span> surge fee.
            </p>
            <p className="text-[11px] text-white/60 mt-1">Explore all 25 curated aisles</p>
          </div>
          <span className="relative z-10 w-10 h-10 rounded-full bg-white/10 group-hover:bg-brand-500 group-hover:text-dark-900
                           flex items-center justify-center flex-shrink-0 transition-colors">
            <ArrowUpRight size={18} />
          </span>
        </Link>
      </div>
    </section>
  );
}

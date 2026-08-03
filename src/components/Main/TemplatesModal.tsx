import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Search, Sparkles, PenLine, Code2, RotateCcw,
  Zap, Star, ArrowRight, LayoutTemplate, ChevronRight,
} from 'lucide-react';
import {
  TEMPLATES, TEMPLATE_CATEGORIES, PLATFORMS,
  type TemplateCategory, type Template, type UseCaseId,
} from '../../utils/constants';

const MODE_ICONS: Record<string, React.ElementType> = {
  prompt:  Sparkles,
  writing: PenLine,
  code:    Code2,
  reverse: RotateCcw,
};

const MODE_COLORS: Record<string, string> = {
  prompt:  'text-primary',
  writing: '#FF00AA',
  code:    '#39FF14',
  reverse: '#FFB800',
};

const QUICK_PICK_IDS = [
  't1',
  'pe-system-prompt-designer',
  'di-decision-framework',
  'mg-launch-go-to-market',
];

interface Props {
  open: boolean;
  onClose: () => void;
  onUseTemplate: (t: Template) => void;
  currentUseCase: UseCaseId;
}

export function TemplatesModal({ open, onClose, onUseTemplate, currentUseCase }: Props) {
  const [search, setSearch]               = useState('');
  const [activeCategory, setActiveCategory] = useState<TemplateCategory>('All');
  const [tabsScrolled, setTabsScrolled]   = useState(false);
  const [tabsAtEnd, setTabsAtEnd]         = useState(false);
  const [showScrollHint, setShowScrollHint] = useState(false);
  const tabsRef                           = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) { setSearch(''); setActiveCategory('All'); }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  useEffect(() => {
    const seen = localStorage.getItem('templates_scroll_hint_seen');
    if (!seen) setShowScrollHint(true);
  }, []);

  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    const init = () => {
      setTabsScrolled(el.scrollLeft > 4);
      setTabsAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    };
    init();
  }, [open]);

  const handleScroll = () => {
    const el = tabsRef.current;
    if (!el) return;
    setTabsScrolled(el.scrollLeft > 4);
    setTabsAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    if (showScrollHint) {
      setShowScrollHint(false);
      localStorage.setItem('templates_scroll_hint_seen', 'true');
    }
  };

  const quickPicks = useMemo(
    () => QUICK_PICK_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean) as Template[],
    [],
  );

  const recommended = useMemo(
    () => TEMPLATES
      .filter(t => t.useCase === currentUseCase && !QUICK_PICK_IDS.includes(t.id))
      .slice(0, 4),
    [currentUseCase],
  );

  const filteredTemplates = useMemo(() => {
    let list = TEMPLATES;
    if (activeCategory !== 'All') list = list.filter(t => t.category === activeCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(t =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q),
      );
    }
    return list;
  }, [activeCategory, search]);

  const handleUse = (t: Template) => { onUseTemplate(t); onClose(); };

  const getPlatformLabel = (id: string) =>
    PLATFORMS.find(p => p.id === id)?.label ?? id;

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Templates"
    >
      <div
        className="absolute inset-0 bg-black/85 animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className="relative w-full bg-bg-elevated border border-border-base rounded-2xl shadow-2xl flex flex-col animate-slide-up overflow-hidden"
        style={{ maxWidth: '1080px', height: 'min(88vh, 820px)' }}
      >
        {/* ── HEADER ───────────────────────────────────────────── */}
        <div className="px-5 sm:px-6 py-4 border-b border-border-base flex-shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <LayoutTemplate size={13} style={{ color: '#00C8FF', flexShrink: 0 }} />
                <h2 className="templates-shimmer text-base font-display font-bold tracking-wide">
                  Templates
                </h2>
              </div>
              <p className="text-[11px] font-mono text-text-muted">
                Start from proven prompt frameworks
              </p>
            </div>
            <button
              onClick={onClose}
              className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-text-muted hover:text-text-secondary hover:bg-bg-surface transition-colors"
              aria-label="Close templates"
            >
              <X size={15} />
            </button>
          </div>

          <div className="relative mt-3">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={e => { setSearch(e.target.value); setActiveCategory('All'); }}
              placeholder="Search by title, description, or category…"
              className="w-full pl-9 pr-4 py-2 rounded-lg bg-bg-surface border border-border-base text-sm font-mono text-text-primary placeholder-text-muted focus:border-primary focus:outline-none transition-colors neon-input"
            />
          </div>
        </div>

        {/* ── BODY ─────────────────────────────────────────────── */}
        <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* LEFT PANEL — desktop only */}
          <aside className="hidden md:flex flex-col w-60 lg:w-64 border-r border-border-base flex-shrink-0 overflow-y-auto bg-bg-surface/40">

            {/* Quick Picks */}
            <section className="px-4 pt-4 pb-3">
              <div className="flex items-center gap-1.5 mb-2.5">
                <Zap size={11} style={{ color: '#FFB800' }} />
                <span className="text-[9px] font-mono font-bold text-text-muted uppercase tracking-[0.12em]">
                  Quick Picks
                </span>
              </div>
              <div className="space-y-1.5">
                {quickPicks.map(t => {
                  const Icon = MODE_ICONS[t.mode] ?? Sparkles;
                  const iconColor = typeof MODE_COLORS[t.mode] === 'string' ? MODE_COLORS[t.mode] : '#00C8FF';
                  return (
                    <button
                      key={t.id}
                      onClick={() => handleUse(t)}
                      className="group w-full text-left px-3 py-2.5 rounded-lg border border-border-subtle bg-bg-surface hover:border-primary/40 hover:bg-primary/5 transition-all duration-150"
                    >
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <Icon size={10} style={{ color: iconColor, flexShrink: 0 }} />
                        <p className="text-[11px] font-mono font-semibold text-text-primary group-hover:text-primary transition-colors leading-snug truncate">
                          {t.title}
                        </p>
                      </div>
                      <p className="text-[10px] font-mono text-text-muted leading-snug line-clamp-2">
                        {t.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="mx-4 border-t border-border-subtle" />

            {/* Recommended */}
            <section className="px-4 pt-3 pb-4">
              <div className="flex items-center gap-1.5 mb-2.5">
                <Star size={11} style={{ color: '#00C8FF' }} />
                <span className="text-[9px] font-mono font-bold text-text-muted uppercase tracking-[0.12em]">
                  Recommended
                </span>
              </div>
              {recommended.length > 0 ? (
                <div className="space-y-1.5">
                  {recommended.map(t => (
                    <button
                      key={t.id}
                      onClick={() => handleUse(t)}
                      className="group w-full text-left px-3 py-2.5 rounded-lg border border-primary/20 bg-primary/5 hover:border-primary/50 hover:bg-primary/10 transition-all duration-150"
                      style={{ boxShadow: '0 0 10px rgba(0,200,255,0.06)' }}
                    >
                      <p className="text-[11px] font-mono font-semibold text-primary/80 group-hover:text-primary transition-colors leading-snug">
                        {t.title}
                      </p>
                      <p className="text-[10px] font-mono text-text-muted mt-0.5 leading-snug line-clamp-2">
                        {t.description}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] font-mono text-text-muted leading-relaxed">
                  Select a use case in the builder to see tailored recommendations.
                </p>
              )}
            </section>
          </aside>

          {/* RIGHT PANEL */}
          <div className="flex flex-col flex-1 min-w-0 overflow-hidden">

            {/* Mobile: horizontal quick picks strip */}
            <div className="md:hidden flex gap-2 px-4 py-3 border-b border-border-subtle overflow-x-auto no-scrollbar">
              {quickPicks.map(t => (
                <button
                  key={t.id}
                  onClick={() => handleUse(t)}
                  className="flex-shrink-0 text-left px-3 py-2 rounded-lg border border-border-base bg-bg-surface hover:border-primary/40 hover:bg-primary/5 transition-all"
                  style={{ maxWidth: '160px' }}
                >
                  <p className="text-[10px] font-mono font-medium text-text-primary truncate">{t.title}</p>
                </button>
              ))}
            </div>

            {/* Category tabs */}
            <div className="pt-3 pb-2.5 border-b border-border-subtle flex-shrink-0">
              {showScrollHint && (
                <p className="text-[9px] font-mono text-text-muted mb-1.5 px-4 select-none">
                  Scroll to explore more →
                </p>
              )}
              <div className="w-full overflow-hidden">
                <div className="relative px-4">
                  <div
                    ref={tabsRef}
                    className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar touch-pan-x"
                    style={{
                      paddingBottom: '2px',
                      paddingRight: '48px',
                      scrollSnapType: 'x proximity',
                    }}
                    onScroll={handleScroll}
                  >
                    {TEMPLATE_CATEGORIES.map(cat => (
                      <button
                        key={cat}
                        onClick={() => { setActiveCategory(cat); setSearch(''); }}
                        className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-mono font-semibold transition-all duration-150 whitespace-nowrap ${
                          activeCategory === cat
                            ? 'bg-primary/15 text-primary border border-primary/40'
                            : 'text-text-muted border border-transparent hover:border-border-base hover:text-text-secondary bg-transparent'
                        }`}
                        style={{
                          ...(activeCategory === cat ? { boxShadow: '0 0 8px rgba(0,200,255,0.18)' } : {}),
                          scrollSnapAlign: 'start',
                        }}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {tabsScrolled && (
                    <div
                      className="pointer-events-none absolute top-0 left-4 h-full w-8"
                      style={{ background: 'linear-gradient(to right, var(--color-bg-elevated), transparent)' }}
                    />
                  )}

                  {!tabsAtEnd && (
                    <div
                      className="pointer-events-none absolute top-0 right-0 h-full w-14"
                      style={{ background: 'linear-gradient(to left, var(--color-bg-elevated), transparent)' }}
                    />
                  )}

                  {!tabsAtEnd && (
                    <div className="tab-scroll-hint absolute right-1 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none">
                      <ChevronRight size={13} />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Template grid */}
            <div className="flex-1 overflow-y-auto p-4">
              {filteredTemplates.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Search size={26} className="text-text-muted mb-3" />
                  <p className="text-sm font-mono text-text-muted">
                    No templates match &ldquo;{search}&rdquo;
                  </p>
                  <button
                    onClick={() => { setSearch(''); setActiveCategory('All'); }}
                    className="mt-2 text-xs font-mono text-primary hover:opacity-75 transition-opacity"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredTemplates.map(t => {
                    const ModeIcon  = MODE_ICONS[t.mode] ?? Sparkles;
                    const iconColor = typeof MODE_COLORS[t.mode] === 'string' ? MODE_COLORS[t.mode] : '#00C8FF';
                    return (
                      <button
                        key={t.id}
                        onClick={() => handleUse(t)}
                        className="group text-left p-4 rounded-xl border border-border-base bg-bg-surface hover:border-primary/50 hover:bg-primary/[0.04] transition-all duration-200 hover:-translate-y-px flex flex-col"
                        style={{ boxShadow: 'none' }}
                        onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,200,255,0.1)')}
                        onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ background: 'rgba(0,200,255,0.1)', border: '1px solid rgba(0,200,255,0.2)' }}
                          >
                            <ModeIcon size={13} style={{ color: iconColor }} />
                          </div>
                          <span className="text-[8px] font-mono text-text-muted px-1.5 py-0.5 bg-bg-base rounded border border-border-subtle uppercase tracking-widest whitespace-nowrap">
                            {t.mode}
                          </span>
                        </div>
                        <p className="text-[11px] font-display font-bold text-text-primary group-hover:text-primary transition-colors leading-snug mb-1.5">
                          {t.title}
                        </p>
                        <p className="text-[10px] font-mono text-text-muted leading-relaxed line-clamp-2 mb-3 flex-1">
                          {t.description}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-auto">
                          <span
                            className="text-[9px] font-mono text-text-muted px-1.5 py-0.5 rounded border border-border-subtle truncate"
                            style={{ background: 'var(--color-bg-base)', maxWidth: '110px' }}
                          >
                            {getPlatformLabel(t.platform)}
                          </span>
                          <span className="flex items-center gap-0.5 text-[10px] font-mono text-primary opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                            Use <ArrowRight size={9} />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── FOOTER ───────────────────────────────────────────── */}
        <div className="px-6 py-3 border-t border-border-base bg-bg-surface/60 flex-shrink-0 flex items-center justify-between gap-4">
          <p className="text-[11px] font-mono text-text-muted">
            {filteredTemplates.length} template{filteredTemplates.length !== 1 ? 's' : ''} available
          </p>
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 text-[11px] font-mono text-primary hover:opacity-75 transition-opacity"
          >
            Open Prompt Builder <ArrowRight size={10} />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

import { useState, useRef, useEffect, useLayoutEffect, useCallback, KeyboardEvent } from 'react';
import { useVoiceDictation } from '../../hooks/useVoiceDictation';
import {
  Sparkles, PenLine, Code2, RotateCcw, Send, X,
  Globe, Newspaper, FileText, MessageCircle, Search, GraduationCap,
  ChevronDown, LayoutTemplate, ArrowRight, ShieldCheck, HelpCircle,
  Mic, Square,
} from 'lucide-react';
import { Tooltip } from '../Common/Tooltip';
import {
  PROMPT_MODES, USE_CASES, TONES_BY_USECASE, TONE_COLORS,
  PLATFORM_GROUPS, CODE_LANG_GROUPS,
  MAX_PROMPT_LENGTH, getTemplateCountLabel, TEMPLATES,
  MODE_NEON_COLORS, MODE_EDUCATION_MAP,
  type PromptMode, type UseCaseId,
} from '../../utils/constants';

const MODE_ICONS = { prompt: Sparkles, writing: PenLine, code: Code2, reverse: RotateCcw, truth: ShieldCheck };
const USE_CASE_ICONS = { general: Globe, coding: Code2, content: Newspaper, writing: FileText, 'customer-service': MessageCircle, research: Search, education: GraduationCap };

const STEP_HINTS: Record<PromptMode, string> = {
  prompt:  'Describe what you want the AI to do',
  writing: 'Describe what you want written or improved',
  code:    'Describe the code you want built',
  reverse: 'Paste an output to reverse-engineer its prompt',
  truth:   'Describe the claim, decision, or assumption to analyze',
};

function ModeEducationPopover({ mode }: { mode: PromptMode }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClick = (e: globalThis.MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node) &&
          btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick); };
  }, [open]);

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Which mode should I use?"
        className="flex items-center gap-1 text-[10px] font-mono text-text-muted hover:text-text-secondary transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/60 rounded"
      >
        <HelpCircle size={11} />
        <span>Which mode should I use?</span>
      </button>
      {open && (
        <div
          ref={popRef}
          role="dialog"
          aria-label="Mode guide"
          className="absolute right-0 top-full mt-2 w-[min(92vw,420px)] bg-bg-elevated border border-border-base rounded-xl shadow-2xl z-40 animate-fade-in"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-base">
            <span className="text-xs font-mono font-semibold text-text-primary uppercase tracking-wider">Mode Guide</span>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close mode guide"
              className="text-text-muted hover:text-text-primary transition-colors"
            >
              <X size={14} />
            </button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-3 flex flex-col gap-2">
            {Object.values(MODE_EDUCATION_MAP).map((m) => {
              const Icon = MODE_ICONS[m.id];
              const c = MODE_NEON_COLORS[m.id];
              const active = mode === m.id;
              return (
                <div
                  key={m.id}
                  className={`rounded-lg border px-3 py-2.5 transition-colors ${active ? 'border-primary/40 bg-bg-surface' : 'border-border-base bg-bg-surface/40'}`}
                  style={active ? { boxShadow: `0 0 0 1px ${c.bg}` } : undefined}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Icon size={12} style={{ color: c.color }} />
                    <span className="text-xs font-mono font-semibold" style={{ color: active ? c.color : undefined }}>
                      {m.label}
                    </span>
                    {active && <span className="text-[9px] font-mono text-text-muted ml-auto">current</span>}
                  </div>
                  <p className="text-[11px] font-mono text-text-secondary leading-relaxed whitespace-pre-line">
                    {m.education}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface PromptBuilderProps {
  value: string;
  onChange: (v: string) => void;
  mode: PromptMode;
  onModeChange: (m: PromptMode) => void;
  onTruthModeSelect: () => void;
  useCase: UseCaseId;
  onUseCaseChange: (u: UseCaseId) => void;
  tone: string;
  onToneChange: (t: string) => void;
  platform: string;
  onPlatformChange: (p: string) => void;
  codeLang: string;
  onCodeLangChange: (l: string) => void;
  onEngineer: () => void;
  isStreaming: boolean;
  onStop: () => void;
  onOpenTemplates?: () => void;
  selectedTemplateId?: string | null;
  onClearTemplate?: () => void;
}

export function PromptBuilder({
  value, onChange,
  mode, onModeChange, onTruthModeSelect,
  useCase, onUseCaseChange,
  tone, onToneChange,
  platform, onPlatformChange,
  codeLang, onCodeLangChange,
  onEngineer, isStreaming, onStop,
  onOpenTemplates,
  selectedTemplateId, onClearTemplate,
}: PromptBuilderProps) {
  const [focused, setFocused] = useState(false);
  const [platformOpen, setPlatformOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const platformBtnRef = useRef<HTMLButtonElement>(null);
  const langBtnRef = useRef<HTMLButtonElement>(null);
  const [platformPos, setPlatformPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const [langPos, setLangPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { isSupported: voiceSupported, status: voiceStatus, interimText: voiceInterim, start: startVoice, stop: stopVoice, errorMessage: voiceError } = useVoiceDictation();

  // --- Stale-closure fix ---
  // `value` is a prop that changes each render. Plain functions closing over it
  // become stale the moment React re-renders. We mirror it into a ref so that the
  // speech-recognition callback (which lives inside the hook and fires asynchronously)
  // always reads the current value rather than the value at the time start() was called.
  const valueRef = useRef(value);
  useEffect(() => { valueRef.current = value; }, [value]);

  // Tracks the write position for the current dictation session.
  // -1 means "not set yet — capture from caret on the first segment".
  // After each committed segment, advances to the end of the inserted text,
  // so subsequent segments continue cumulating rather than re-inserting at the
  // original anchor.
  const dictateInsertPosRef = useRef<number>(-1);
  // Mirrors the end position of the selection range at start() time so the
  // suffix (text after the cursor) can be reconstructed on each segment.
  const dictateSuffixStartRef = useRef<number>(-1);

  const insertDictatedText = useCallback((text: string) => {
    if (!text) return;
    const el = textareaRef.current;
    const current = valueRef.current;

    if (el) {
      // On the very first segment of this session, capture the caret/selection anchor.
      if (dictateInsertPosRef.current === -1) {
        dictateInsertPosRef.current = el.selectionStart ?? current.length;
        dictateSuffixStartRef.current = el.selectionEnd ?? el.selectionStart ?? current.length;
      }

      const insertAt = dictateInsertPosRef.current;
      const suffixFrom = dictateSuffixStartRef.current;

      const prefix = current.slice(0, insertAt);
      const suffix = current.slice(suffixFrom);
      const needsSpace = insertAt > 0 && prefix[prefix.length - 1] !== ' ' && prefix[prefix.length - 1] !== '\n' && !text.startsWith(' ');
      const insertion = (needsSpace ? ' ' : '') + text;
      const next = (prefix + insertion + suffix).slice(0, MAX_PROMPT_LENGTH);

      // Advance both anchors to the end of the newly inserted content.
      const newPos = (prefix + insertion).length;
      dictateInsertPosRef.current = newPos;
      dictateSuffixStartRef.current = newPos;

      onChange(next);
      requestAnimationFrame(() => {
        if (el === textareaRef.current) el.setSelectionRange(newPos, newPos);
      });
      return;
    }

    // Fallback (no textarea ref): append to whatever value is current now.
    const needsSpace = current.length > 0 && !current.endsWith(' ') && !current.endsWith('\n') && !text.startsWith(' ');
    onChange((current + (needsSpace ? ' ' : '') + text).slice(0, MAX_PROMPT_LENGTH));
  }, [onChange]);

  const handleVoiceToggle = () => {
    if (voiceStatus === 'listening') {
      stopVoice();
    } else {
      // Reset session anchors on explicit user start.
      dictateInsertPosRef.current = -1;
      dictateSuffixStartRef.current = -1;
      startVoice(insertDictatedText);
    }
  };

  // Keep the hook's onTextRef current on every render so it always
  // calls the freshest insertDictatedText (which itself reads valueRef).
  useEffect(() => {
    if (voiceStatus === 'listening') {
      startVoice(insertDictatedText);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insertDictatedText, voiceStatus]);

  const isListening = voiceStatus === 'listening';

  const HINT_KEY = 'ps_dictate_hint_dismissed';
  const [showDictateHint, setShowDictateHint] = useState(() => {
    try { return localStorage.getItem(HINT_KEY) !== '1'; } catch { return false; }
  });
  const dismissDictateHint = () => {
    setShowDictateHint(false);
    try { localStorage.setItem(HINT_KEY, '1'); } catch { /* noop */ }
  };

  // Auto-dismiss hint after first use
  const prevListeningRef = useRef(false);
  useEffect(() => {
    if (!prevListeningRef.current && isListening) {
      dismissDictateHint();
    }
    prevListeningRef.current = isListening;
  }, [isListening]);

  const measurePlatform = () => {
    const el = platformBtnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPlatformPos({ top: r.bottom + 4, left: r.left, width: r.width });
  };
  const measureLang = () => {
    const el = langBtnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setLangPos({ top: r.bottom + 4, left: r.left, width: r.width });
  };

  useLayoutEffect(() => {
    if (!platformOpen) { setPlatformPos(null); return; }
    measurePlatform();
  }, [platformOpen]);

  useLayoutEffect(() => {
    if (!langOpen) { setLangPos(null); return; }
    measureLang();
  }, [langOpen]);

  useEffect(() => {
    if (!platformOpen && !langOpen) return;
    const onScroll = () => {
      if (platformOpen) measurePlatform();
      if (langOpen) measureLang();
      if (scrollRef.current && scrollRef.current.scrollTop > 40) setHasScrolled(true);
    };
    const onResize = () => {
      if (platformOpen) measurePlatform();
      if (langOpen) measureLang();
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [platformOpen, langOpen]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => { if (el.scrollTop > 40) setHasScrolled(true); };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!value.trim()) setHasScrolled(false);
  }, [value]);

  const charCount = value.length;
  const atLimit = charCount >= MAX_PROMPT_LENGTH;
  const tones = TONES_BY_USECASE[useCase] ?? TONES_BY_USECASE.general;
  const canEngineer = value.trim().length > 0 && !isStreaming;
  const selectedTemplateName = selectedTemplateId ? TEMPLATES.find((t) => t.id === selectedTemplateId)?.title : null;

  const selectedPlatformLabel = PLATFORM_GROUPS.flatMap((g) => g.platforms).find((p) => p.id === platform)?.label ?? platform;
  const selectedLangLabel = CODE_LANG_GROUPS.flatMap((g) => g.langs).find((l) => l.id === codeLang)?.label ?? codeLang;

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (canEngineer) onEngineer();
    }
    if (e.key === 'Escape') {
      setPlatformOpen(false);
      setLangOpen(false);
    }
  };

  const handleUseCaseChange = (id: UseCaseId) => {
    onUseCaseChange(id);
    const newTones = TONES_BY_USECASE[id];
    if (newTones && !newTones.includes(tone)) onToneChange(newTones[0]);
  };

  return (
    <div className="relative flex flex-col h-auto md:h-full overflow-hidden">
    <div ref={scrollRef} className="flex flex-col flex-1 md:overflow-y-auto overflow-x-hidden">
      <div className="flex flex-col gap-6 p-5 pb-6 min-h-full">

        {/* Template Discovery Card — shown only in empty/default state */}
        {!value.trim() && onOpenTemplates && (
          <button
            type="button"
            onClick={onOpenTemplates}
            className="group/discovery flex flex-col gap-1 w-full text-left rounded-xl border border-primary/30 bg-bg-elevated/60 hover:bg-bg-elevated hover:border-primary/60 px-4 py-2.5 md:py-3 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:border-primary/60"
            style={{ boxShadow: '0 0 0 1px var(--mode-bg-soft), 0 0 18px var(--mode-glow)' }}
            aria-label="Browse templates"
          >
            <div className="flex items-center gap-2">
              <LayoutTemplate size={14} className="mode-accent flex-shrink-0" />
              <span className="text-sm font-display font-semibold text-text-primary">Not sure where to start?</span>
            </div>
            <p className="text-[11px] md:text-xs font-mono text-text-muted leading-snug">
              Professionally engineered templates for writing, research, business, code, and more.
            </p>
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-mono font-semibold mode-accent group-hover/discovery:gap-1.5 transition-all">
              {getTemplateCountLabel()}
              <ArrowRight size={11} className="flex-shrink-0" />
            </span>
          </button>
        )}

        {/* ── STEP 1: Input ─────────────────────────────────────── */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[11px] md:text-[10px] font-mono font-semibold text-text-primary uppercase tracking-widest">Step 1 · Describe</span>
            <div className="flex-1 h-px bg-primary/25" />
            <span className="text-[11px] md:text-[10px] font-mono text-text-muted italic">{STEP_HINTS[mode]}</span>
          </div>

          {/* Mode tabs + education control */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {PROMPT_MODES.map((m) => {
              const Icon = MODE_ICONS[m.id];
              const active = mode === m.id;
              const c = MODE_NEON_COLORS[m.id];
              return (
                <Tooltip key={m.id} content={m.description} position="bottom">
                  <button
                    onClick={() => {
                      if (m.id === 'truth') {
                        onTruthModeSelect();
                        return;
                      }
                      onModeChange(m.id);
                      if (m.id === 'code') {
                        onPlatformChange('bolt-new');
                        onCodeLangChange('react-ts');
                      } else {
                        onPlatformChange('any');
                      }
                    }}
                    style={active ? {
                      borderColor: c.border,
                      color: c.color,
                      backgroundColor: c.bg,
                      boxShadow: `0 0 10px ${c.glow}, 0 0 20px ${c.glow}`,
                    } : {}}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-semibold border transition-all duration-200 ${
                      active
                        ? 'border-transparent'
                        : 'border-border-base text-text-muted hover:text-text-secondary hover:border-border-base/60'
                    }`}
                    aria-pressed={active}
                  >
                    <Icon size={11} />
                    {m.label}
                  </button>
                </Tooltip>
              );
            })}
            <div className="ml-auto">
              <ModeEducationPopover mode={mode} />
            </div>
          </div>

          {/* Active-mode descriptor + contextual guidance */}
          <div className="flex flex-col gap-1 animate-fade-in" key={mode}>
            <span className="text-[11px] font-mono font-semibold mode-accent leading-tight">
              {MODE_EDUCATION_MAP[mode].descriptor}
            </span>
            <p className="text-[13px] md:text-xs font-mono text-text-secondary leading-relaxed">
              {MODE_EDUCATION_MAP[mode].contextualGuidance}
            </p>
          </div>

          {/* Selected template indicator */}
          {selectedTemplateName && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-primary/30 bg-primary/5">
              <LayoutTemplate size={12} className="mode-accent flex-shrink-0" />
              <span className="text-[11px] md:text-xs font-mono text-text-secondary">
                Using Template: <span className="text-text-primary font-semibold">{selectedTemplateName}</span>
              </span>
              {onClearTemplate && (
                <button
                  onClick={onClearTemplate}
                  className="ml-auto text-text-muted hover:text-text-primary transition-colors flex-shrink-0"
                  aria-label="Clear template selection"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          {/* Textarea — outer wrapper is relative so Dictate pill can be absolutely positioned */}
          <div className="relative">
            <div
              className={`flex flex-col rounded-xl border-2 transition-all duration-300 overflow-hidden neon-textarea-wrap${focused ? ' focused' : ''}${isListening ? ' voice-listening' : ''}`}
            >
              <textarea
                ref={textareaRef}
                value={value}
                onChange={(e) => onChange(e.target.value.slice(0, MAX_PROMPT_LENGTH))}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onKeyDown={handleKeyDown}
                placeholder={MODE_EDUCATION_MAP[mode].placeholder}
                className="w-full bg-bg-surface px-4 pt-4 pb-14 text-base md:text-sm font-mono text-text-primary placeholder-text-muted focus:outline-none resize-none leading-relaxed min-h-[240px] h-[240px] md:min-h-[200px] md:h-[200px]"
                aria-label="Enter your prompt"
                spellCheck={mode !== 'code'}
              />
              {isListening && voiceInterim && (
                <div className="px-4 py-1.5 bg-bg-surface border-t border-primary/20 text-[11px] md:text-xs font-mono italic dictate-interim">
                  {voiceInterim}…
                </div>
              )}
              <div className="flex items-center justify-between px-4 py-2.5 bg-bg-surface border-t border-border-base">
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-mono ${atLimit ? 'text-[color:var(--color-error)]' : 'text-text-muted'}`}>
                    {charCount.toLocaleString()} / {MAX_PROMPT_LENGTH.toLocaleString()}
                  </span>
                  {value.trim() && (
                    <Tooltip content="Clear input">
                      <button
                        onClick={() => onChange('')}
                        className="text-text-muted hover:text-text-secondary transition-colors"
                        aria-label="Clear input"
                      >
                        <X size={12} />
                      </button>
                    </Tooltip>
                  )}
                </div>
                <span className="text-[10px] font-mono text-text-muted">⌘↵ to engineer</span>
              </div>
            </div>

            {/* Dictate pill — absolutely positioned bottom-right inside textarea container */}
            {voiceSupported && (
              <div className="absolute bottom-[2.75rem] right-3 flex items-center gap-2 z-10">
                {showDictateHint && !isListening && (
                  <span className="dictate-hint flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-1 rounded-full border border-primary/40 bg-bg-elevated shadow-sm animate-fade-in">
                    <span className="mode-accent">New:</span>
                    <span className="text-text-secondary">Dictate your description</span>
                    <button
                      onClick={() => dismissDictateHint()}
                      className="ml-0.5 text-text-muted hover:text-text-primary transition-colors flex-shrink-0"
                      aria-label="Dismiss hint"
                    >
                      <X size={9} />
                    </button>
                  </span>
                )}
                <Tooltip content={isListening ? 'Stop voice dictation' : 'Dictate Description'} position="top">
                  <button
                    onClick={handleVoiceToggle}
                    aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
                    aria-pressed={isListening}
                    className={`dictate-pill flex items-center gap-1.5 rounded-full border font-mono font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60
                      h-11 px-3.5 text-xs
                      sm:h-10 sm:px-3.5 sm:text-[11px]
                      ${isListening ? 'dictate-pill--listening' : 'dictate-pill--idle'}
                    `}
                  >
                    {isListening
                      ? <><Square size={12} fill="currentColor" className="flex-shrink-0" /><span className="hidden sm:inline">Listening…</span><span className="sm:hidden"><span className="dictate-dot" /></span></>
                      : <><Mic size={13} className="flex-shrink-0" /><span className="hidden sm:inline">Dictate</span></>}
                  </button>
                </Tooltip>
              </div>
            )}
          </div>

          {voiceError && voiceStatus === 'error' && (
            <p className="text-[11px] font-mono text-[color:var(--color-error)] px-1">{voiceError}</p>
          )}
        </section>

        {/* ── STEP 2: Configure ─────────────────────────────────── */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span className="text-[11px] md:text-[10px] font-mono font-semibold text-text-primary uppercase tracking-widest">Step 2 · Configure</span>
            <div className="flex-1 h-px bg-primary/25" />
            <span className="text-[11px] md:text-[10px] font-mono text-text-muted italic">Configure your prompt</span>
          </div>

          {/* Platform + Code lang row */}
          <div className="flex flex-col gap-3">
            <div>
              <span className="block text-[10px] font-mono text-text-muted uppercase tracking-wider mb-2">Target Platform</span>
              <div className="relative">
                <button
                  ref={platformBtnRef}
                  onClick={() => { setPlatformOpen((v) => !v); setLangOpen(false); }}
                  className="flex items-center gap-2 w-full px-3 py-2.5 bg-bg-elevated border border-border-base hover:border-primary text-sm font-mono text-text-secondary hover:text-text-primary rounded-lg transition-colors"
                >
                  <span className="flex-1 text-left truncate">{selectedPlatformLabel}</span>
                  <ChevronDown size={12} className="flex-shrink-0" />
                </button>
                {platformOpen && platformPos && (
                  <>
                    <div className="fixed inset-0 z-[60]" onClick={() => setPlatformOpen(false)} />
                    <div
                      className="fixed bg-bg-elevated border border-border-base rounded-xl shadow-2xl z-[61] overflow-hidden"
                      style={{ top: platformPos.top, left: platformPos.left, width: Math.max(platformPos.width, 256) }}
                    >
                      <div className="max-h-64 overflow-y-auto py-1">
                        {PLATFORM_GROUPS.map((grp) => (
                          <div key={grp.group}>
                            <div className="px-3 py-1.5 text-[10px] font-mono text-text-muted uppercase tracking-wider bg-bg-surface sticky top-0">
                              {grp.group}
                            </div>
                            {grp.platforms.map((p) => (
                              <button
                                key={p.id}
                                onClick={() => { onPlatformChange(p.id); setPlatformOpen(false); }}
                                className={`w-full text-left px-3 py-2 text-xs font-mono transition-colors ${
                                  platform === p.id
                                    ? 'mode-accent bg-primary/10'
                                    : 'text-text-secondary hover:bg-bg-surface hover:text-text-primary'
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {mode === 'code' && (
              <div>
                <span className="block text-[10px] font-mono text-text-muted uppercase tracking-wider mb-2">Language</span>
                <div className="relative">
                  <button
                    ref={langBtnRef}
                    onClick={() => { setLangOpen((v) => !v); setPlatformOpen(false); }}
                    className="flex items-center gap-2 w-full px-3 py-2.5 bg-bg-elevated border border-border-base hover:border-primary text-sm font-mono text-text-secondary hover:text-text-primary rounded-lg transition-colors"
                  >
                    <Code2 size={12} />
                    <span className="flex-1 text-left">{selectedLangLabel}</span>
                    <ChevronDown size={12} />
                  </button>
                  {langOpen && langPos && (
                    <>
                      <div className="fixed inset-0 z-[60]" onClick={() => setLangOpen(false)} />
                      <div
                        className="fixed bg-bg-elevated border border-border-base rounded-xl shadow-2xl z-[61] overflow-hidden"
                        style={{ top: langPos.top, left: langPos.left, width: Math.max(langPos.width, 208) }}
                      >
                      <div className="max-h-56 overflow-y-auto py-1">
                          {CODE_LANG_GROUPS.map((grp) => (
                            <div key={grp.group}>
                              <div className="px-3 py-1.5 text-[10px] font-mono text-text-muted uppercase tracking-wider bg-bg-surface">
                                {grp.group}
                              </div>
                              {grp.langs.map((l) => (
                                <button
                                  key={l.id}
                                  onClick={() => { onCodeLangChange(l.id); setLangOpen(false); }}
                                  className={`w-full text-left px-3 py-2 text-xs font-mono transition-colors ${
                                    codeLang === l.id
                                      ? 'mode-accent bg-primary/10'
                                      : 'text-text-secondary hover:bg-bg-surface hover:text-text-primary'
                                  }`}
                                >
                                  {l.label}
                                </button>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Use Case */}
          <div>
            <span className="block text-[10px] font-mono text-text-muted uppercase tracking-wider mb-2">Use Case</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {USE_CASES.map((uc) => {
                const Icon = USE_CASE_ICONS[uc.id];
                const active = useCase === uc.id;
                return (
                  <button
                    key={uc.id}
                    onClick={() => handleUseCaseChange(uc.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
                      active
                        ? 'bg-bg-elevated text-text-primary border border-border-base shadow-sm'
                        : 'text-text-muted hover:text-text-secondary hover:bg-bg-elevated/50'
                    }`}
                    aria-pressed={active}
                  >
                    <Icon size={11} />
                    {uc.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tone */}
          <div>
            <span className="block text-[10px] font-mono text-text-muted uppercase tracking-wider mb-2">Tone</span>
            <div className="flex items-center gap-2 flex-wrap">
              {tones.map((t) => {
                const colors = TONE_COLORS[t] ?? { border: '#555', color: '#888', bg: 'rgba(136,136,136,0.1)' };
                const active = tone === t;
                return (
                  <button
                    key={t}
                    onClick={() => onToneChange(t)}
                    style={active ? { borderColor: colors.border, color: colors.color, backgroundColor: colors.bg } : {}}
                    className={`px-3 py-1.5 rounded-full text-xs font-mono border transition-all ${
                      active
                        ? 'font-semibold'
                        : 'border-border-base text-text-muted hover:text-text-secondary'
                    }`}
                    aria-pressed={active}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

          {/* Mode hint */}
          <div className="rounded-lg border border-border-base bg-bg-elevated/40 px-3 py-2.5 text-[13px] md:text-xs font-mono text-text-muted leading-relaxed">
            {mode === 'code' && (
              <span><span className="text-[color:var(--color-warning)] font-semibold">Code:</span> Select your target platform and language to get optimized, platform-specific code prompts.</span>
            )}
            {mode === 'writing' && (
              <span><span className="text-[color:var(--color-success)] font-semibold">Writing:</span> Use any AI platform to improve, create, or edit written content with precision.</span>
            )}
            {mode === 'prompt' && (
              <span><span className="mode-accent font-semibold">Prompt:</span> Engineer prompts for any AI platform. Choose a specific platform for tailored optimization.</span>
            )}
            {mode === 'reverse' && (
              <span><span className="text-[color:var(--color-error)] font-semibold">Reverse:</span> Paste an AI output and PromptStudio will reverse-engineer the perfect prompt for any platform.</span>
            )}
            {mode === 'truth' && (
              <span><span style={{ color: '#A855F7' }} className="font-semibold">Truth Telling:</span> PromptStudio engineers a prompt that asks the selected AI to challenge assumptions, surface risks, and disclose uncertainty — without defaulting to agreement or opposition.</span>
            )}
          </div>

        {/* ── STEP 3: Engineer ───────────────────────────────────── */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[11px] md:text-[10px] font-mono font-semibold text-text-primary uppercase tracking-widest">Step 3 · Engineer</span>
            <div className="flex-1 h-px bg-primary/25" />
            <span className="text-[11px] md:text-[10px] font-mono text-text-muted italic">
              {isStreaming ? 'Engineering in progress…' : 'Ready to generate'}
            </span>
          </div>

          {isStreaming ? (
            <button
              onClick={onStop}
              className="flex items-center justify-center gap-2 w-full py-3.5 bg-[color:var(--color-error)]/15 border border-[color:var(--color-error)]/40 hover:bg-[color:var(--color-error)]/25 text-[color:var(--color-error)] rounded-xl text-sm font-mono font-semibold transition-all"
            >
              <X size={14} /> Stop Generation
            </button>
          ) : (
            <button
              onClick={onEngineer}
              disabled={!canEngineer}
              className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl text-sm font-display font-bold transition-all btn-neon-primary disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none bg-primary text-bg-base"
            >
              <Send size={14} />
              {mode === 'reverse' ? 'Reverse Engineer Prompt' : mode === 'truth' ? 'Engineer Truth Telling Prompt' : 'Engineer Prompt'}
            </button>
          )}
        </section>

      </div>
    </div>

    {value.trim().length > 0 && !hasScrolled && (
      <div className="md:absolute md:bottom-0 md:left-0 md:right-0 pointer-events-none z-10">
        <div className="hidden md:block h-20 bg-gradient-to-t from-bg-surface via-bg-surface/60 to-transparent" />
        <div className="flex justify-center pt-3 pb-1 md:absolute md:bottom-4 md:left-0 md:right-0 md:pt-0 md:pb-0 pointer-events-auto">
          <button
            onClick={() => scrollRef.current?.scrollBy({ top: 220, behavior: 'smooth' })}
            className="flex items-center gap-1.5 px-4 py-2 bg-bg-elevated border border-primary/50 rounded-full text-xs font-mono mode-accent shadow-[0_0_12px_var(--mode-glow)] animate-fade-in hover:bg-primary/10 transition-colors"
          >
            <ChevronDown size={12} className="animate-bounce" />
            Scroll to configure &amp; engineer
          </button>
        </div>
      </div>
    )}
    </div>
  );
}

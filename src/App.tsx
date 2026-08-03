import { useState, lazy, Suspense, useEffect, useRef } from 'react';
import { useAuth } from './contexts/AuthContext';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { ToastContainer } from './components/Common/Toast';
import { AuthModal } from './components/Auth/AuthModal';
import { UpgradeModal } from './components/Common/UpgradeModal';
import { Sidebar } from './components/Main/Sidebar';
import { PromptBuilder } from './components/Main/PromptBuilder';
import { TemplatesModal } from './components/Main/TemplatesModal';
import { TruthTellingDisclaimer } from './components/Main/TruthTellingDisclaimer';
import { EngineeredResult } from './components/Main/EngineeredResult';
import { RightRail } from './components/Main/RightRail';
import { SettingsPanel } from './components/Main/SettingsPanel';
import { usePrompts } from './hooks/usePrompts';
import { usePromptEngineering } from './hooks/usePromptEngineering';
import { useFreeUsage } from './hooks/useFreeUsage';
import {
  PLATFORMS, TONES_BY_USECASE,
  type PromptMode, type UseCaseId, type Template,
} from './utils/constants';
import { getPlatformCategory } from './utils/platformOptimizations';
import type { Prompt, PromptHistory } from './utils/supabase';
import { ChevronDown, FlaskConical, LogIn, Menu, Settings2, Sparkles, X, Zap } from 'lucide-react';
import { isDevTestMode } from './utils/devTestMode';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Footer } from './components/Common/Footer';
import { AuthProvider } from './components/auth/AuthProvider';
import { ErrorBoundary } from './components/Common/ErrorBoundary';
const Login = lazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const Signup = lazy(() => import('./pages/Signup').then(m => ({ default: m.Signup })));
const Pricing = lazy(() => import('./pages/Pricing').then(m => ({ default: m.Pricing })));
const Success = lazy(() => import('./pages/Success').then(m => ({ default: m.Success })));
const Account = lazy(() => import('./pages/Account').then(m => ({ default: m.Account })));
const Privacy = lazy(() => import('./pages/Privacy').then(m => ({ default: m.Privacy })));
const Legal = lazy(() => import('./pages/Legal').then(m => ({ default: m.Legal })));
const Terms = lazy(() => import('./pages/Terms').then(m => ({ default: m.Terms })));
const AiDisclosure = lazy(() => import('./pages/AiDisclosure').then(m => ({ default: m.AiDisclosure })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function MainApp() {
  const { user, loading, signOut } = useAuth();
  const { addToast } = useToast();
  const { theme, setMode: setThemeMode } = useTheme();

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios%E2%84%A0_Logo_Horizontal_Website_Background_Black.png';
  const {
    prompts,
    savePrompt,
    updatePrompt,
    deletePrompt,
    toggleStar,
    fetchHistory,
    addHistory,
  } = usePrompts();
  const { output, isStreaming, error, diagnostics, engineer, stop, clear, setOutputDirectly } = usePromptEngineering();
  const { freePrompts, isStaffBypass, isSubscribed, useOnePrompt, redeemPromoCode } = useFreeUsage(user?.id);

  const [promptInput, setPromptInput] = useState('');
  const [mode, setMode] = useState<PromptMode>('prompt');
  const [platform, setPlatform] = useState('any');
  const [useCase, setUseCase] = useState<UseCaseId>('general');
  const [tone, setTone] = useState('Professional');
  const [detailLevel, setDetailLevel] = useState(2);
  const [inclExamples, setInclExamples] = useState(false);
  const [inclConstraints, setInclConstraints] = useState(false);
  const [codeLang, setCodeLang] = useState('typescript');
  const [selectedPrompt, setSelectedPrompt] = useState<Prompt | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [history, setHistory] = useState<PromptHistory[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileConfigOpen, setMobileConfigOpen] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [showTruthDisclaimer, setShowTruthDisclaimer] = useState(false);
  const [truthAcknowledged, setTruthAcknowledged] = useState(false);
  const [scrollIndicatorDismissed, setScrollIndicatorDismissed] = useState(false);
  const [activeStep, setActiveStep] = useState(1);
  const mainScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onAnyScroll = () => setScrollIndicatorDismissed(true);
    document.addEventListener('scroll', onAnyScroll, true);
    return () => document.removeEventListener('scroll', onAnyScroll, true);
  }, []);

  useEffect(() => {
    if (isStreaming || output) setScrollIndicatorDismissed(true);
  }, [isStreaming, output]);

  useEffect(() => { setThemeMode(mode); }, [mode, setThemeMode]);

  useEffect(() => {
    const scrollEl = mainScrollRef.current;
    if (!scrollEl) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && e.intersectionRatio >= 0.3) {
            setActiveStep(e.target.id === 'step-2' ? 2 : 1);
          }
        });
      },
      { threshold: 0.3, root: scrollEl }
    );
    const s1 = document.getElementById('step-1');
    const s2 = document.getElementById('step-2');
    if (s1) observer.observe(s1);
    if (s2) observer.observe(s2);
    return () => observer.disconnect();
  }, []);

  const shouldShowScrollIndicator =
    !scrollIndicatorDismissed &&
    promptInput.length > 20 &&
    !output &&
    !isStreaming;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh bg-bg-base">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-border-base border-t-primary rounded-full animate-spin" style={{ boxShadow: '0 0 10px rgba(0,200,255,0.3)' }} />
          <p className="text-xs font-mono text-text-muted">Loading workspace…</p>
        </div>
      </div>
    );
  }

  const buildOptions = () => {
    const platformData = PLATFORMS.find((p) => p.id === platform);
    return {
      mode,
      platformId: platform,
      platformLabel: platformData?.label ?? platform,
      platformHint: platformData?.hint ?? '',
      platformCategory: getPlatformCategory(platform),
      tone,
      useCase,
      detailLevel,
      inclExamples,
      inclConstraints,
      codeLang: mode === 'code' ? codeLang : undefined,
      templateId: selectedTemplateId ?? undefined,
    };
  };

  const handleEngineer = async () => {
    if (!isDevTestMode && !user) {
      setShowLoginModal(true);
      return;
    }
    if (!isDevTestMode && freePrompts <= 0 && !isStaffBypass && !isSubscribed) {
      setShowUpgradeModal(true);
      return;
    }
    if (!isDevTestMode) await useOnePrompt();
    engineer(promptInput, buildOptions());
    setScrollIndicatorDismissed(true);
    setTimeout(() => {
      document.getElementById('step-2')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const handleEvolve = async () => {
    if (!output.trim()) return;
    if (!isDevTestMode && !user) {
      setShowLoginModal(true);
      return;
    }
    if (!isDevTestMode && freePrompts <= 0 && !isStaffBypass && !isSubscribed) {
      setShowUpgradeModal(true);
      return;
    }
    if (!isDevTestMode && selectedPrompt) {
      await addHistory(selectedPrompt.id, {
        version: history.length + 1,
        original_prompt: promptInput,
        engineered_prompt: output,
        mode,
        platform,
      });
      const updated = await fetchHistory(selectedPrompt.id);
      setHistory(updated);
    }
    if (!isDevTestMode) await useOnePrompt();
    const evolveInput = `Improve and refine this already-engineered prompt further:\n\n${output}`;
    engineer(evolveInput, buildOptions());
  };

  const handleModeChange = (m: PromptMode) => {
    setMode(m);
    clear();
    if (m === 'code' && useCase !== 'coding') {
      setUseCase('coding');
      const codingTones = TONES_BY_USECASE['coding'];
      if (!codingTones.includes(tone)) setTone(codingTones[0]);
    } else if (m === 'reverse') {
      setPlatform('chatgpt-4o');
      setUseCase('general');
      setTone('Precise');
    }
  };

  const handleTruthModeSelect = () => {
    if (truthAcknowledged) {
      handleModeChange('truth');
      return;
    }
    setShowTruthDisclaimer(true);
  };

  const handleTruthAccept = () => {
    setShowTruthDisclaimer(false);
    setTruthAcknowledged(true);
    handleModeChange('truth');
  };

  const handleTruthCancel = () => {
    setShowTruthDisclaimer(false);
  };

  const handleUseCaseChange = (uc: UseCaseId) => {
    setUseCase(uc);
    const tones = TONES_BY_USECASE[uc];
    if (tones && !tones.includes(tone)) setTone(tones[0]);
  };

  const handleNewPrompt = () => {
    setSelectedPrompt(null);
    setSelectedTemplateId(null);
    setPromptInput('');
    setMode('prompt');
    setPlatform('any');
    setTone('Professional');
    setUseCase('general');
    setCodeLang('javascript');
    setHistory([]);
    setShowUpgradeModal(false);
    setShowLoginModal(false);
    setScrollIndicatorDismissed(false);
    clear();
    addToast('New prompt created', 'success');
  };

  const handleSelectPrompt = (p: Prompt) => {
    setSelectedPrompt(p);
    setSelectedTemplateId(null);
    setPromptInput(p.original_prompt);
    setMode(p.mode as PromptMode);
    setPlatform(p.platform);
    if (p.engineered_prompt) setOutputDirectly(p.engineered_prompt);
    else clear();
    setHistory([]);
  };

  const handleUseTemplate = (t: Template) => {
    setSelectedTemplateId(t.id);
    setPromptInput(t.rawIdea);
    setMode(t.mode);
    setPlatform(t.platform);
    setUseCase(t.useCase);
    const tones = TONES_BY_USECASE[t.useCase];
    if (tones && tones.includes(t.tone)) setTone(t.tone);
    else if (tones) setTone(tones[0]);
    clear();
    setSelectedPrompt(null);
    setHistory([]);
    setMobileMenuOpen(false);
  };

  const handleSave = async (title: string) => {
    if (!output.trim()) return;
    if (isDevTestMode && !user) {
      addToast('Saving is unavailable in Development Testing Mode.', 'info');
      return;
    }
    if (!user) {
      setShowLoginModal(true);
      return;
    }
    setIsSaving(true);
    const platformLabel = PLATFORMS.find((p) => p.id === platform)?.label ?? platform;
    if (selectedPrompt) {
      const { error: updateError } = await updatePrompt(selectedPrompt.id, {
        title: title || selectedPrompt.title,
        original_prompt: promptInput,
        engineered_prompt: output,
        mode,
        platform,
      });
      if (updateError) addToast(updateError, 'error');
      else addToast('Prompt updated.', 'success');
    } else {
      const { data, error: saveError } = await savePrompt({
        title: title || `${mode} / ${platformLabel}`,
        original_prompt: promptInput,
        engineered_prompt: output,
        mode,
        platform,
      });
      if (saveError) addToast(saveError, 'error');
      else {
        addToast('Prompt saved.', 'success');
        if (data) setSelectedPrompt(data);
      }
    }
    setIsSaving(false);
  };

  const handleFetchHistory = async () => {
    if (!selectedPrompt) return;
    const h = await fetchHistory(selectedPrompt.id);
    setHistory(h);
  };

  const handleLoadHistory = (entry: PromptHistory) => {
    setPromptInput(entry.original_prompt);
    setMode(entry.mode as PromptMode);
    setPlatform(entry.platform);
    if (entry.engineered_prompt) setOutputDirectly(entry.engineered_prompt);
    else clear();
    addToast(`Loaded version ${entry.version}.`, 'info');
  };

  const handleDeletePrompt = async (id: string) => {
    const { error: delError } = await deletePrompt(id);
    if (delError) addToast(delError, 'error');
    if (selectedPrompt?.id === id) handleNewPrompt();
  };

  const handleToggleStar = async (id: string, starred: boolean) => {
    const { error: starError } = await toggleStar(id, starred);
    if (starError) addToast(starError, 'error');
  };

  const freePromptsColor =
    freePrompts === 0
      ? 'text-red-400 border-red-500/40 bg-red-500/10'
      : freePrompts <= 2
      ? 'text-amber-400 border-amber-500/40 bg-amber-500/10'
      : 'text-primary border-primary/30 bg-primary/10';

  return (
    <div className="flex flex-col bg-bg-base theme-transition">
    <div className="flex h-dvh overflow-hidden">
      <div className={`md:flex flex-col ${mobileMenuOpen ? 'flex' : 'hidden'} absolute md:relative z-40 h-full`}>
        <Sidebar
          prompts={prompts}
          selectedPromptId={selectedPrompt?.id ?? null}
          onSelectPrompt={(p) => { handleSelectPrompt(p); setMobileMenuOpen(false); }}
          onNewPrompt={() => { handleNewPrompt(); setMobileMenuOpen(false); }}
          onDeletePrompt={handleDeletePrompt}
          onToggleStar={handleToggleStar}
          onOpenSettings={() => { setSettingsOpen(true); setMobileMenuOpen(false); }}
          onUseTemplate={handleUseTemplate}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          currentUseCase={useCase}
        />
      </div>

      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-30 bg-black/60"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <main className="flex-1 flex flex-col overflow-hidden min-w-0">
        <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-border-base bg-bg-surface flex-shrink-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="text-text-secondary hover:text-text-primary transition-colors"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <img
            src={logoBackground}
            alt="PromptStudios℠"
            className="h-12 object-contain"
          />
          <button
            onClick={() => setMobileConfigOpen(true)}
            className="text-text-secondary hover:text-text-primary transition-colors flex items-center gap-1.5"
            aria-label="Open configuration"
          >
            <Settings2 size={18} />
            <span className="text-[10px] font-mono font-semibold uppercase tracking-wide">Config</span>
          </button>
        </div>

        <div className="hidden md:flex items-center justify-end gap-3 px-4 py-2 border-b border-border-base bg-bg-surface flex-shrink-0">
          {isDevTestMode ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold" style={{ color: '#FFB800', borderColor: 'rgba(255,184,0,0.4)', background: 'rgba(255,184,0,0.10)' }}>
              <FlaskConical size={11} />
              <span>Development Testing Mode</span>
            </div>
          ) : user ? (
            <>
              {isStaffBypass ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold text-[color:var(--color-accent)] border-[color:var(--color-accent)]/30 bg-[color:var(--color-accent)]/10">
                  <Sparkles size={11} />
                  <span>Staff Access</span>
                </div>
              ) : isSubscribed ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold" style={{ color: '#39FF14', borderColor: 'rgba(57,255,20,0.3)', background: 'rgba(57,255,20,0.08)' }}>
                  <Sparkles size={11} />
                  <span>Pro</span>
                </div>
              ) : (
                <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold ${freePromptsColor}`}>
                  <Sparkles size={11} />
                  <span>{freePrompts} free prompt{freePrompts !== 1 ? 's' : ''} left</span>
                </div>
              )}
              <button
                onClick={signOut}
                className="text-xs font-mono text-text-muted hover:text-text-secondary transition-colors"
              >
                Sign out
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-text-muted">
                Sign in to get 5 free prompt generations
              </span>
              <button
                onClick={() => setShowLoginModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-bg-base text-xs font-display font-semibold rounded-lg btn-neon-primary"
              >
                <LogIn size={12} />
                Sign In
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div
            ref={mainScrollRef}
            className="flex-1 overflow-y-auto scroll-smooth pb-24 md:pb-0"
          >
            <section id="step-1" className="flex-shrink-0 min-h-[calc(100svh-52px)] md:min-h-0">
              <div className="flex items-center gap-2 px-4 py-2 border-b border-border-base bg-bg-elevated/60 flex-shrink-0">
                <div className="w-5 h-5 flex items-center justify-center rounded-full bg-primary text-bg-base text-[10px] font-bold flex-shrink-0">
                  1
                </div>
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wide">
                  Describe Your Prompt
                </span>
              </div>
              <div className="pb-wrapper">
                <PromptBuilder
                  value={promptInput}
                  onChange={setPromptInput}
                  onOpenTemplates={() => setShowTemplatesModal(true)}
                  mode={mode}
                  onModeChange={handleModeChange}
                  onTruthModeSelect={handleTruthModeSelect}
                  useCase={useCase}
                  onUseCaseChange={handleUseCaseChange}
                  tone={tone}
                  onToneChange={setTone}
                  platform={platform}
                  onPlatformChange={setPlatform}
                  codeLang={codeLang}
                  onCodeLangChange={setCodeLang}
                  onEngineer={handleEngineer}
                  isStreaming={isStreaming}
                  onStop={stop}
                  selectedTemplateId={selectedTemplateId}
                  onClearTemplate={() => setSelectedTemplateId(null)}
                />
              </div>
              {!output && !isStreaming && promptInput.length > 0 && (
                <div className="flex-shrink-0 px-4 py-2.5 border-t border-border-base bg-bg-elevated/40">
                  {mode === 'truth' ? (
                    <p className="text-xs" style={{ color: '#A855F7' }}>
                      Tip: for a more independent assessment, run the engineered prompt in a new or temporary conversation, or with memory disabled where supported. This does not guarantee reduced sycophancy.
                    </p>
                  ) : (
                    <p className="text-xs text-text-muted">
                      Next: Your prompt will be optimized and structured for your selected platform
                    </p>
                  )}
                </div>
              )}
            </section>

            <div className="relative flex flex-col items-center py-7 overflow-hidden flex-shrink-0">
              <div className="absolute inset-0 pointer-events-none">
                <div className="h-full w-full bg-gradient-to-b from-transparent via-primary/10 to-transparent blur-2xl opacity-50" />
              </div>
              <div className="relative flex flex-col items-center gap-2">
                <div className="w-px h-6 bg-gradient-to-b from-transparent to-primary/50" />
                <div className="text-[11px] font-mono text-text-muted tracking-wide">
                  Your optimized prompt appears below
                </div>
                <ChevronDown
                  size={18}
                  className="text-primary"
                  style={{ animation: 'scroll-bounce 1.2s ease-in-out infinite' }}
                />
              </div>
            </div>

            <section id="step-2" className="flex-shrink-0">
              <div className="flex items-center gap-2 px-4 py-2 border-b border-t border-border-base flex-shrink-0"
                style={{ background: activeStep >= 2 ? 'rgba(0,200,255,0.06)' : 'rgba(255,255,255,0.03)' }}>
                <div
                  className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0 transition-all duration-300"
                  style={
                    activeStep >= 2
                      ? { background: 'var(--color-primary)', color: 'var(--color-bg-base)' }
                      : { background: 'transparent', color: 'var(--color-text-muted)', border: '1px solid var(--color-border-base)' }
                  }
                >
                  2
                </div>
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wide">
                  Your Engineered Prompt
                </span>
              </div>
              <div className="er-wrapper">
                <EngineeredResult
                  output={output}
                  isStreaming={isStreaming}
                  error={error}
                  diagnostics={diagnostics}
                  isDevTestMode={isDevTestMode}
                  onEvolve={handleEvolve}
                  onSave={handleSave}
                  isSaving={isSaving}
                  mode={mode}
                  platform={platform}
                  tone={tone}
                  useCase={useCase}
                  detailLevel={detailLevel}
                />
              </div>
            </section>
          </div>

          <div className="hidden md:flex">
            <RightRail
              platform={platform}
              detailLevel={detailLevel}
              onDetailLevelChange={setDetailLevel}
              inclExamples={inclExamples}
              onInclExamplesChange={setInclExamples}
              inclConstraints={inclConstraints}
              onInclConstraintsChange={setInclConstraints}
              history={history}
              onLoadHistory={handleLoadHistory}
              onFetchHistory={handleFetchHistory}
              hasSelectedPrompt={!!selectedPrompt}
            />
          </div>
        </div>
      </main>

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {mobileConfigOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileConfigOpen(false)}
          />
          <div className="relative bg-bg-surface rounded-t-2xl border-t border-border-base overflow-hidden flex flex-col"
            style={{ maxHeight: '75dvh' }}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-border-base flex-shrink-0">
              <span className="text-xs font-display font-semibold text-text-primary uppercase tracking-wider">Configuration</span>
              <button
                onClick={() => setMobileConfigOpen(false)}
                className="text-text-muted hover:text-text-primary transition-colors"
                aria-label="Close config"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <RightRail
                platform={platform}
                detailLevel={detailLevel}
                onDetailLevelChange={setDetailLevel}
                inclExamples={inclExamples}
                onInclExamplesChange={setInclExamples}
                inclConstraints={inclConstraints}
                onInclConstraintsChange={setInclConstraints}
                history={history}
                onLoadHistory={(entry) => { handleLoadHistory(entry); setMobileConfigOpen(false); }}
                onFetchHistory={handleFetchHistory}
                hasSelectedPrompt={!!selectedPrompt}
                className="w-full"
              />
            </div>

            <div className="flex-shrink-0 px-4 py-3 border-t border-border-base bg-bg-elevated">
              {isDevTestMode ? (
                <div className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-full border text-xs font-mono font-semibold" style={{ color: '#FFB800', borderColor: 'rgba(255,184,0,0.4)', background: 'rgba(255,184,0,0.10)' }}>
                  <FlaskConical size={11} />
                  <span>Development Testing Mode</span>
                </div>
              ) : user ? (
                <div className="flex items-center justify-between">
                  {isStaffBypass ? (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold text-[color:var(--color-accent)] border-[color:var(--color-accent)]/30 bg-[color:var(--color-accent)]/10">
                      <Sparkles size={11} />
                      <span>Staff Access</span>
                    </div>
                  ) : isSubscribed ? (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold" style={{ color: '#39FF14', borderColor: 'rgba(57,255,20,0.3)', background: 'rgba(57,255,20,0.08)' }}>
                      <Sparkles size={11} />
                      <span>Pro</span>
                    </div>
                  ) : (
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold ${freePromptsColor}`}>
                      <Sparkles size={11} />
                      <span>{freePrompts} free prompt{freePrompts !== 1 ? 's' : ''} left</span>
                    </div>
                  )}
                  <button
                    onClick={signOut}
                    className="text-xs font-mono text-text-muted hover:text-text-secondary transition-colors"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => { setMobileConfigOpen(false); setShowLoginModal(true); }}
                  className="w-full flex items-center justify-center gap-2 bg-primary text-bg-base text-sm font-display font-semibold rounded-lg px-4 py-2.5 btn-neon-primary"
                >
                  <Zap size={14} fill="currentColor" />
                  Sign In for 5 Free Prompts
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sticky mobile Engineer action */}
      {promptInput.trim().length > 0 && !output && !mobileConfigOpen && (
        <div
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-4 pt-3 bg-gradient-to-t from-bg-base via-bg-base/95 to-transparent"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <button
            onClick={handleEngineer}
            disabled={isStreaming}
            className="w-full flex items-center justify-center gap-2 bg-primary text-bg-base text-sm font-display font-semibold rounded-lg px-4 py-3 btn-neon-primary active:scale-[0.98] transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Engineer prompt"
          >
            {isStreaming ? (
              <>
                <div className="w-4 h-4 border-2 border-bg-base/40 border-t-bg-base rounded-full animate-spin" />
                Engineering…
              </>
            ) : (
              <>
                <Zap size={16} fill="currentColor" />
                Engineer Prompt →
              </>
            )}
          </button>
        </div>
      )}

      <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} onRedeemPromoCode={redeemPromoCode} />
      <AuthModal open={showLoginModal} onClose={() => setShowLoginModal(false)} />
      <TemplatesModal
        open={showTemplatesModal}
        onClose={() => setShowTemplatesModal(false)}
        onUseTemplate={handleUseTemplate}
        currentUseCase={useCase}
      />
      <TruthTellingDisclaimer
        open={showTruthDisclaimer}
        onAccept={handleTruthAccept}
        onCancel={handleTruthCancel}
      />

      <div
        className="hidden md:flex fixed flex-col gap-3 z-30"
        style={{ right: '220px', top: '50%', transform: 'translateY(-50%)' }}
        aria-hidden="true"
      >
        {[1, 2].map((step) => (
          <div
            key={step}
            className="transition-all duration-400"
            style={{
              width: activeStep === step ? '8px' : '6px',
              height: activeStep === step ? '8px' : '6px',
              borderRadius: '50%',
              background: activeStep === step ? 'var(--color-primary)' : 'rgba(255,255,255,0.18)',
              boxShadow: activeStep === step ? '0 0 8px var(--color-primary)' : 'none',
            }}
          />
        ))}
      </div>

      {shouldShowScrollIndicator && (
        <>
          <div className="pointer-events-none fixed bottom-0 left-0 w-full h-16 z-40 bg-gradient-to-t from-black/30 to-transparent" />
          <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
            <div
              className="flex flex-col items-center gap-1 px-5 py-2.5 rounded-xl border border-primary/50 bg-bg-surface/90 backdrop-blur-md animate-pulse"
              style={{ boxShadow: '0 0 20px rgba(0,200,255,0.30), 0 4px 16px rgba(0,0,0,0.4)' }}
            >
              <span className="text-[11px] font-mono font-semibold text-primary tracking-wide whitespace-nowrap">
                Scroll to continue
              </span>
              <ChevronDown
                size={16}
                className="text-primary"
                style={{ animation: 'scroll-bounce 1.2s ease-in-out infinite' }}
              />
            </div>
          </div>
        </>
      )}
    </div>
    <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Router>
              <Suspense fallback={
                <div className="flex items-center justify-center min-h-dvh bg-bg-base">
                  <div className="w-8 h-8 border-2 border-border-base border-t-primary rounded-full animate-spin" style={{ boxShadow: '0 0 10px rgba(0,200,255,0.3)' }} />
                </div>
              }>
                <ScrollToTop />
              <Routes>
                  <Route path="/" element={<MainApp />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/pricing" element={<Pricing />} />
                  <Route path="/success" element={<Success />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/legal" element={<Legal />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/ai-disclosure" element={<AiDisclosure />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
              <ToastContainer />
            </Router>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

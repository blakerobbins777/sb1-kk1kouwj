import { useState } from 'react';
import {
  Copy, Check, Save, RefreshCw, Wand2, AlertCircle, ChevronDown, ChevronUp, Stethoscope,
} from 'lucide-react';
import { Tooltip } from '../Common/Tooltip';
import { Modal } from '../Common/Modal';
import { PLATFORMS, TONE_COLORS } from '../../utils/constants';
import type { PromptMode } from '../../utils/constants';
import type { PromptEngineeringDiagnostics, ValidationViolationDiagnostic } from '../../hooks/usePromptEngineering';

interface EngineeredResultProps {
  output: string;
  isStreaming: boolean;
  error: string | null;
  diagnostics: PromptEngineeringDiagnostics | null;
  isDevTestMode: boolean;
  onEvolve: () => void;
  onSave: (title: string) => Promise<void>;
  isSaving: boolean;
  mode: PromptMode;
  platform: string;
  tone: string;
  useCase: string;
  detailLevel: number;
}

export function EngineeredResult({
  output, isStreaming, error, diagnostics, isDevTestMode,
  onEvolve, onSave, isSaving,
  mode, platform, tone, useCase, detailLevel,
}: EngineeredResultProps) {
  const [copied, setCopied] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [showMeta, setShowMeta] = useState(true);

  const platformLabel = PLATFORMS.find((p) => p.id === platform)?.label ?? platform;
  const toneColors = TONE_COLORS[tone] ?? { border: '#555', color: '#888', bg: 'rgba(136,136,136,0.1)' };
  const charCount = output.length;

  const handleCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    await onSave(title);
    setSaveModalOpen(false);
  };

  const isEmpty = !output && !isStreaming && !error;

  return (
    <div className="flex flex-col h-auto md:h-full overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border-base flex-shrink-0">
        <div className="flex items-center gap-2">
          <Wand2 size={13} className="mode-accent result-header-glow" />
          <span className="text-xs font-display font-semibold text-text-primary uppercase tracking-wider glow-text">
            Engineered Result
          </span>
          {isStreaming && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 bg-primary/10 border border-primary/20 rounded-full streaming-badge">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-[10px] font-mono mode-accent">Generating…</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          {output && (
            <>
              <Tooltip content="Copy to clipboard" position="left">
                <button
                  onClick={handleCopy}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                    copied ? 'text-[color:var(--color-success)]' : 'text-text-muted hover:text-text-secondary hover:bg-bg-elevated'
                  }`}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </Tooltip>
              <Tooltip content="Evolve — improve this prompt further" position="left">
                <button
                  onClick={onEvolve}
                  disabled={isStreaming}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-mono text-text-muted border-transparent disabled:opacity-40 btn-neon-secondary"
                >
                  <RefreshCw size={12} className={isStreaming ? 'animate-spin' : ''} />
                  Evolve
                </button>
              </Tooltip>
              <Tooltip content="Save to library" position="left">
                <button
                  onClick={() => { setTitle(''); setSaveModalOpen(true); }}
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-mono disabled:opacity-40 btn-neon-save"
                >
                  <Save size={12} />
                  Save
                </button>
              </Tooltip>
            </>
          )}
        </div>
      </div>

      {output && (
        <div className="border-b border-border-base flex-shrink-0">
          <button
            onClick={() => setShowMeta((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-1.5 hover:bg-bg-elevated/50 transition-colors"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[10px] font-mono px-2 py-0.5 rounded border"
                style={{ borderColor: toneColors.border, color: toneColors.color, backgroundColor: toneColors.bg }}
              >
                {tone}
              </span>
              <span className="text-[10px] font-mono text-text-muted px-2 py-0.5 rounded border border-border-base bg-bg-elevated uppercase">
                {mode}
              </span>
              <span className="text-[10px] font-mono text-text-muted px-2 py-0.5 rounded border border-border-base bg-bg-elevated">
                {platformLabel}
              </span>
              <span className="text-[10px] font-mono text-text-muted px-2 py-0.5 rounded border border-border-base bg-bg-elevated capitalize">
                {useCase}
              </span>
              <span className="text-[10px] font-mono text-text-muted">
                {charCount.toLocaleString()} chars
              </span>
              <span className="text-[10px] font-mono text-text-muted">
                detail {detailLevel}/5
              </span>
            </div>
            {showMeta ? <ChevronUp size={11} className="text-text-muted flex-shrink-0" /> : <ChevronDown size={11} className="text-text-muted flex-shrink-0" />}
          </button>
        </div>
      )}

      <div className="flex-1 md:overflow-y-auto">
        {error ? (
          <div className="m-4 flex items-start gap-3 px-4 py-3 bg-[color:var(--color-error)]/10 border border-[color:var(--color-error)]/30 rounded-lg">
            <AlertCircle size={15} className="text-[color:var(--color-error)] flex-shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-display font-semibold text-[color:var(--color-error)] mb-1">Generation failed</p>
              <p className="text-xs font-mono text-text-secondary">{error}</p>
              {error.includes('ANTHROPIC_API_KEY') && (
                <p className="text-[10px] font-mono text-text-muted mt-2">
                  Add your ANTHROPIC_API_KEY to Supabase project secrets under Settings → Edge Functions → Secrets.
                </p>
              )}
              {isDevTestMode && diagnostics && (
                <DiagnosticsPanel diagnostics={diagnostics} />
              )}
            </div>
          </div>
        ) : isEmpty ? (
          <div className="flex flex-col items-center justify-center h-full py-12 text-center px-8">
            <div className="w-12 h-12 rounded-xl bg-bg-elevated border border-border-base flex items-center justify-center mb-4">
              <Wand2 size={20} className="text-text-muted" />
            </div>
            <p className="text-sm font-display font-medium text-text-secondary mb-1">
              Your engineered prompt appears here
            </p>
            <p className="text-xs font-mono text-text-muted">
              Enter a prompt above and click Engineer, or use ⌘↵
            </p>
          </div>
        ) : (
          <div className="p-4 pb-2">
            <div
              className={`font-code text-sm text-text-primary leading-relaxed whitespace-pre-wrap break-words ${isStreaming ? 'cursor-blink' : ''}`}
              aria-live="polite"
            >
              {output}
            </div>
          </div>
        )}
      </div>

      {output && !isStreaming && (
        <div className="flex-shrink-0 flex items-center gap-2 px-4 py-3 border-t border-border-base bg-bg-elevated/40">
          <button
            onClick={() => { setTitle(''); setSaveModalOpen(true); }}
            disabled={isSaving}
            className="flex items-center gap-2 flex-1 justify-center py-2 rounded-lg text-xs font-display font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed bg-primary text-bg-base btn-neon-primary border border-transparent"
          >
            <Save size={13} />
            Save to Library
          </button>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-2 flex-1 justify-center py-2 rounded-lg text-xs font-display font-bold transition-all border ${
              copied
                ? 'text-[color:var(--color-success)] border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10'
                : 'text-text-secondary border-border-base hover:text-text-primary hover:bg-bg-elevated btn-neon-copy'
            }`}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      )}

      <Modal open={saveModalOpen} onClose={() => setSaveModalOpen(false)} title="Save Prompt" size="sm">
        <div className="space-y-4">
          <div>
            <label htmlFor="save-title" className="block text-xs font-mono text-text-muted uppercase tracking-wider mb-1.5">
              Title (optional)
            </label>
            <input
              id="save-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${mode} / ${platformLabel}`}
              className="w-full bg-bg-surface border border-border-base rounded-lg px-3 py-2 text-sm font-mono text-text-primary placeholder-text-muted focus:border-primary focus:outline-none transition-colors neon-input"
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
              autoFocus
            />
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setSaveModalOpen(false)} className="px-4 py-2 text-xs font-mono text-text-secondary hover:text-text-primary transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-4 py-2 bg-primary disabled:opacity-50 text-bg-base rounded-lg text-xs font-display font-semibold btn-neon-primary"
            >
              {isSaving ? <span className="w-3 h-3 border-2 border-bg-base/30 border-t-bg-base rounded-full animate-spin" /> : <Save size={12} />}
              Save
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ViolationRow({ v }: { v: ValidationViolationDiagnostic }) {
  return (
    <div className="border-l-2 border-amber-500/40 pl-2 py-0.5">
      <div className="text-[11px] font-mono font-semibold text-amber-300">{v.category}</div>
      {v.evidence && (
        <div className="text-[10px] font-mono text-amber-200/80 mt-0.5">evidence: {v.evidence}</div>
      )}
      {v.context && v.context.length > 0 && (
        <div className="mt-0.5 space-y-0.5">
          {v.context.map((c, i) => (
            <div key={i} className="text-[10px] font-mono text-sky-200/70 bg-sky-500/5 border border-sky-500/20 rounded px-1.5 py-1 leading-relaxed break-words">
              <span className="text-sky-300/60">context:</span> {c.excerpt}
            </div>
          ))}
        </div>
      )}
      <div className="text-[10px] font-mono text-text-secondary mt-0.5">{v.description}</div>
    </div>
  );
}

function GenSection({ title, diagnostics, gen }: {
  title: string;
  diagnostics: PromptEngineeringDiagnostics;
  gen: 1 | 2;
}) {
  const passed = gen === 1 ? diagnostics.gen1Passed : diagnostics.gen2Passed;
  const total = gen === 1 ? diagnostics.gen1TotalCount : diagnostics.gen2TotalCount;
  const distinct = gen === 1 ? diagnostics.gen1DistinctCount : diagnostics.gen2DistinctCount;
  const dupes = gen === 1 ? diagnostics.gen1DuplicateCount : diagnostics.gen2DuplicateCount;
  const violations = gen === 1 ? diagnostics.gen1Violations : diagnostics.gen2Violations;

  return (
    <div>
      <div className="text-[11px] font-mono font-semibold text-sky-300 mb-1">{title}</div>
      {gen === 2 && (
        <>
          <div className="text-[10px] font-mono text-text-secondary mb-1">
            correction attempted: {diagnostics.correctionAttempted ? 'Yes' : 'No'} ·
            {' '}correction API ok: {diagnostics.correctionCallOk ? 'Yes' : 'No'}
          </div>
          {!diagnostics.correctionCallOk && diagnostics.correctionErrorClass && (
            <div className="text-[10px] font-mono text-rose-300/90 bg-rose-500/5 border border-rose-500/20 rounded px-1.5 py-1 mb-1 space-y-0.5">
              <div className="font-semibold text-rose-300">correction failure:</div>
              <div>class: {diagnostics.correctionErrorClass}</div>
              {diagnostics.correctionStopReason && (
                <div>stop reason: {diagnostics.correctionStopReason}</div>
              )}
              {typeof diagnostics.correctionHttpStatus === 'number' && (
                <div>HTTP/internal status: {diagnostics.correctionHttpStatus}</div>
              )}
              {diagnostics.correctionErrorMessage && (
                <div className="break-words">message: {diagnostics.correctionErrorMessage}</div>
              )}
              {typeof diagnostics.correctionInputCharCount === 'number' && (
                <div>input chars: {diagnostics.correctionInputCharCount.toLocaleString()}</div>
              )}
              {typeof diagnostics.correctionDurationMs === 'number' && (
                <div>duration: {diagnostics.correctionDurationMs.toLocaleString()} ms</div>
              )}
            </div>
          )}
        </>
      )}
      <div className="text-[10px] font-mono text-text-secondary mb-1">
        passed: <span className={passed ? 'text-emerald-400' : 'text-rose-400'}>{passed ? 'Yes' : 'No'}</span>
        {' '}· total: {total} · distinct: {distinct} · duplicate: {dupes}
      </div>
      {violations.length > 0 && (
        <div className="space-y-1.5">
          {violations.map((v, i) => <ViolationRow key={i} v={v} />)}
        </div>
      )}
    </div>
  );
}

function DiagnosticsPanel({ diagnostics }: { diagnostics: PromptEngineeringDiagnostics }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border border-amber-500/30 rounded-md bg-amber-500/5">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left"
      >
        <Stethoscope size={12} className="text-amber-400 flex-shrink-0" />
        <span className="text-[11px] font-mono font-semibold text-amber-300 flex-1">
          Validator Diagnostics
        </span>
        {open ? <ChevronUp size={12} className="text-amber-400" /> : <ChevronDown size={12} className="text-amber-400" />}
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 space-y-3">
          <div className="text-[10px] font-mono text-text-muted">
            platform: {diagnostics.platformId} · detail level: {diagnostics.detailLevel}
          </div>
          <GenSection title="GENERATION #1" diagnostics={diagnostics} gen={1} />
          <GenSection title="GENERATION #2" diagnostics={diagnostics} gen={2} />
          <div className="pt-2 border-t border-amber-500/20 space-y-0.5">
            <div className="text-[10px] font-mono text-text-secondary">
              fail closed: <span className={diagnostics.failClosed ? 'text-rose-400' : 'text-emerald-400'}>{diagnostics.failClosed ? 'Yes' : 'No'}</span>
            </div>
            <div className="text-[10px] font-mono text-text-secondary">
              returned generation: <span className="text-amber-300">{diagnostics.returnedGeneration}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

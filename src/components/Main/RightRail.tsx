import { useState } from 'react';
import { Settings2, History, Lightbulb, ChevronRight } from 'lucide-react';
import { PLATFORMS, DETAIL_LEVELS } from '../../utils/constants';
import { getPlatformOptimization } from '../../utils/platformOptimizations';
import type { PromptHistory } from '../../utils/supabase';

interface RightRailProps {
  platform: string;
  detailLevel: number;
  onDetailLevelChange: (v: number) => void;
  inclExamples: boolean;
  onInclExamplesChange: (v: boolean) => void;
  inclConstraints: boolean;
  onInclConstraintsChange: (v: boolean) => void;
  history: PromptHistory[];
  onLoadHistory: (entry: PromptHistory) => void;
  onFetchHistory: () => void;
  hasSelectedPrompt: boolean;
  className?: string;
}

type RailTab = 'settings' | 'history' | 'hint';

export function RightRail({
  platform,
  detailLevel,
  onDetailLevelChange,
  inclExamples,
  onInclExamplesChange,
  inclConstraints,
  onInclConstraintsChange,
  history,
  onLoadHistory,
  onFetchHistory,
  hasSelectedPrompt,
  className,
}: RightRailProps) {
  const [tab, setTab] = useState<RailTab>('settings');

  const platformData = PLATFORMS.find((p) => p.id === platform);
  const platformOpt = getPlatformOptimization(platform);
  const currentDetail = DETAIL_LEVELS.find((d) => d.value === detailLevel) ?? DETAIL_LEVELS[1];

  const platformTagline = platformOpt?.strengths?.[0] ?? platformData?.hint ?? '';
  const isAnyPlatform = platform === 'any';

  const tabs: { id: RailTab; icon: typeof Settings2; label: string }[] = [
    { id: 'settings', icon: Settings2, label: 'Config' },
    { id: 'hint',     icon: Lightbulb, label: 'Hint'   },
    { id: 'history',  icon: History,   label: 'History' },
  ];

  return (
    <aside className={`flex flex-col bg-bg-surface flex-shrink-0 overflow-hidden ${className ?? 'w-52 border-l border-border-base'}`}>
      <div className="flex border-b border-border-base">
        {tabs.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => {
              setTab(id);
              if (id === 'history') onFetchHistory();
            }}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-mono uppercase tracking-wider transition-colors ${
              tab === id
                ? 'mode-accent-glow border-b-2 bg-primary/5'
                : 'text-text-muted hover:text-text-secondary border-b-2 border-transparent'
            }`}
            style={tab === id ? { borderColor: 'var(--mode-color)' } : {}}
          >
            <Icon size={12} />
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'settings' && (
          <div className="p-4 space-y-4">
            {/* DETAIL LEVEL */}
            <div>
              <span className="text-[10px] font-mono text-text-muted uppercase tracking-wider block mb-2">Detail Level</span>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-mono mode-accent">{currentDetail.label}</span>
                <span className="text-[10px] font-mono text-text-muted">{detailLevel}/5</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                value={detailLevel}
                onChange={(e) => onDetailLevelChange(Number(e.target.value))}
                className="w-full accent-[color:var(--color-primary)] cursor-pointer"
                aria-label="Detail level"
              />
              <div className="flex justify-between mt-1">
                {DETAIL_LEVELS.map((d) => (
                  <button
                    key={d.value}
                    onClick={() => onDetailLevelChange(d.value)}
                    className={`text-[9px] font-mono transition-colors ${
                      detailLevel === d.value ? 'mode-accent' : 'text-text-muted hover:text-text-secondary'
                    }`}
                  >
                    {d.value}
                  </button>
                ))}
              </div>
              <p className="text-[11px] font-mono text-text-muted mt-1.5 leading-snug">{currentDetail.description}</p>
            </div>

            <div className="border-t border-border-base pt-3" />

            {/* OUTPUT OPTIONS */}
            <div className="space-y-3">
              <span className="text-[10px] font-mono text-text-muted uppercase tracking-wider block">Output Options</span>

              <label className="flex items-center justify-between cursor-pointer group">
                <div>
                  <span className="text-xs font-mono text-text-secondary group-hover:text-text-primary transition-colors">Include Examples</span>
                  <p className="text-[10px] font-mono text-text-muted">Add few-shot examples</p>
                </div>
                <div
                  onClick={() => onInclExamplesChange(!inclExamples)}
                  className={`relative w-8 h-4 rounded-full transition-colors flex-shrink-0 ${inclExamples ? 'bg-primary' : 'bg-border-base'}`}
                  role="switch"
                  aria-checked={inclExamples}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === ' ' && onInclExamplesChange(!inclExamples)}
                >
                  <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${inclExamples ? 'left-4' : 'left-0.5'}`} />
                </div>
              </label>

              <label className="flex items-center justify-between cursor-pointer group">
                <div>
                  <span className="text-xs font-mono text-text-secondary group-hover:text-text-primary transition-colors">Add Constraints</span>
                  <p className="text-[10px] font-mono text-text-muted">Define what to avoid</p>
                </div>
                <div
                  onClick={() => onInclConstraintsChange(!inclConstraints)}
                  className={`relative w-8 h-4 rounded-full transition-colors flex-shrink-0 ${inclConstraints ? 'bg-primary' : 'bg-border-base'}`}
                  role="switch"
                  aria-checked={inclConstraints}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === ' ' && onInclConstraintsChange(!inclConstraints)}
                >
                  <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${inclConstraints ? 'left-4' : 'left-0.5'}`} />
                </div>
              </label>
            </div>

            <div className="border-t border-border-base pt-3" />

            {/* SELECTED PLATFORM */}
            <div>
              <span className="text-[10px] font-mono text-text-muted uppercase tracking-wider block mb-2">Selected Platform</span>
              <div className={`px-2.5 py-2 bg-bg-elevated border rounded-lg ${isAnyPlatform ? 'border-border-base' : 'border-primary/30'}`}>
                <p className="text-xs font-mono text-text-primary leading-tight">{platformData?.label ?? platform}</p>
                <p className="text-[10px] font-mono text-text-muted mt-1 leading-snug">
                  {isAnyPlatform ? 'Universal best practices for any model' : platformTagline}
                </p>
              </div>
            </div>
          </div>
        )}

        {tab === 'hint' && (
          <div className="p-4">
            {platformData ? (
              <div>
                <div className="flex items-start gap-2 mb-3">
                  <Lightbulb size={13} className="text-[color:var(--color-warning)] flex-shrink-0 mt-0.5" />
                  <span className="text-xs font-display font-semibold text-text-primary">
                    {platformData.label} Tips
                  </span>
                </div>
                <p className="text-xs font-mono text-text-secondary leading-relaxed">
                  {platformData.hint}
                </p>
                <div className="mt-4 pt-3 border-t border-border-base">
                  <p className="text-[10px] font-mono text-text-muted uppercase tracking-wider mb-2">Quick Tips</p>
                  <ul className="space-y-1.5">
                    {getQuickTips(platformData.id).map((tip, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <ChevronRight size={10} className="mode-accent flex-shrink-0 mt-1" />
                        <span className="text-[11px] font-mono text-text-muted">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="text-xs font-mono text-text-muted">Select a platform to see tips.</p>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="p-2">
            {!hasSelectedPrompt ? (
              <div className="py-8 text-center">
                <History size={20} className="text-text-muted mx-auto mb-2" />
                <p className="text-xs font-mono text-text-muted">Save a prompt to see its version history.</p>
              </div>
            ) : history.length === 0 ? (
              <div className="py-8 text-center">
                <History size={20} className="text-text-muted mx-auto mb-2" />
                <p className="text-xs font-mono text-text-muted">No versions yet.</p>
                <p className="text-[10px] font-mono text-text-muted mt-1">Use Evolve to create versions.</p>
              </div>
            ) : (
              <div className="space-y-1">
                {history.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => onLoadHistory(h)}
                    className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-bg-elevated border border-transparent hover:border-border-base transition-colors"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono font-medium mode-accent">v{h.version}</span>
                      <span className="text-[9px] font-mono text-text-muted">
                        {new Date(h.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-text-secondary truncate">{h.mode} · {h.platform}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function getQuickTips(platformId: string): string[] {
  const tips: Record<string, string[]> = {
    'chatgpt-4o':       ['Be explicit about every detail', 'Use bullet points for multiple tasks', 'Specify desired output length'],
    'chatgpt-o1':       ['Keep prompt short and direct', 'State success criteria clearly', 'Avoid step-by-step instructions'],
    'chatgpt-o3':       ['Provide full problem context', 'Include all constraints upfront', 'State what success looks like'],
    'chatgpt-5.5':      ['Define the destination, not just the task', 'State measurable success criteria', 'Let the model reason — avoid step-by-step micromanagement'],
    'claude-sonnet':    ['Use XML tags for structure', 'Put documents before questions', 'Be explicit about output format'],
    'claude-opus':      ['Provide rich context', 'Use clear section headers', 'State complexity expectations'],
    'claude-haiku':     ['Keep prompts concise', 'One task per prompt', 'Explicit format required'],
    'gemini-pro':       ['Use structured sections', 'Control verbosity explicitly', 'Clear role definition'],
    'gemini-ultra':     ['Supply documents first', 'Ask question at the end', 'Ideal for large context tasks'],
    'midjourney':       ['Subject first, then style', 'Add lighting and mood', 'Include camera/lens details'],
    'dalle3':           ['Use descriptive prose', 'Avoid keyword lists', 'Describe as if to an artist'],
    'bolt-new':         ['Include complete tech stack', 'Describe all user flows', 'Specify design aesthetic'],
    'cursor':           ['Reference specific files', 'One focused task at a time', 'Describe the current state'],
    'v0-vercel':        ['Describe the visual style', 'Include UX context', 'Specify component purpose'],
    'claude-code':      ['Describe the objective, not the code', 'Let Claude Code inspect the repo', 'Specify acceptance criteria and validation'],
    'grok':             ['Open with a single objective', 'Request DeepSearch for current data', 'Add "Think step by step" for reasoning'],
    'manus':            ['Lead with the end deliverable', 'State constraints upfront', 'Add a plan-confirmation checkpoint'],
    'genspark':         ['Frame as a goal, not a question', 'Name the output artifact', 'Add a fact-check instruction'],
    'ltx-studio':       ['Use the 6-element Shot→Audio framework', 'Describe motion spatially and temporally', 'Use cinematic shot language'],
    'heygen':           ['Define the video objective and audience', 'Specify avatar or voice-over-only when relevant', 'Write scripts for natural spoken delivery'],
    'google-stitch':    ['Declare Mobile or Desktop first', 'List every component by name', 'Include hex color codes'],
    'kuse':             ['Name the deliverable type', 'Specify audience and complexity', 'Reference uploaded files explicitly'],
    'any':              ['Define a clear role', 'Specify output format', 'Add success criteria'],
  };
  return tips[platformId] ?? tips['any'];
}

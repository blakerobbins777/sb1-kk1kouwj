import { useState } from 'react';
import {
  Star, Trash2, ChevronDown, Search, Plus, Clock,
  BookOpen, LogOut, Settings, LayoutTemplate,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Tooltip } from '../Common/Tooltip';
import { TemplatesModal } from './TemplatesModal';
import { type Template, type UseCaseId, TEMPLATE_CATEGORIES } from '../../utils/constants';
import type { Prompt } from '../../utils/supabase';

interface SidebarProps {
  prompts: Prompt[];
  selectedPromptId: string | null;
  onSelectPrompt: (p: Prompt) => void;
  onNewPrompt: () => void;
  onDeletePrompt: (id: string) => void;
  onToggleStar: (id: string, starred: boolean) => void;
  onOpenSettings: () => void;
  onUseTemplate: (t: Template) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  currentUseCase: UseCaseId;
}

export function Sidebar({
  prompts, selectedPromptId,
  onSelectPrompt, onNewPrompt, onDeletePrompt, onToggleStar,
  onOpenSettings, onUseTemplate,
  collapsed, onToggleCollapse,
  currentUseCase,
}: SidebarProps) {
  const { user, signOut } = useAuth();
  const { addToast } = useToast();
  const { theme } = useTheme();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'starred'>('all');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);

  const filteredPrompts = prompts.filter((p) => {
    const matchesSearch = !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.original_prompt.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || (filter === 'starred' && p.is_starred);
    return matchesSearch && matchesFilter;
  });

  const handleDelete = async (id: string) => {
    if (deleteConfirm !== id) {
      setDeleteConfirm(id);
      setTimeout(() => setDeleteConfirm(null), 2500);
      return;
    }
    onDeletePrompt(id);
    setDeleteConfirm(null);
    addToast('Prompt deleted.', 'info');
  };

  const handleSignOut = async () => {
    await signOut();
    addToast('Signed out.', 'info');
  };

  if (collapsed) {
    return (
      <aside className="flex flex-col items-center w-12 bg-bg-surface border-r border-border-base py-3 gap-3 flex-shrink-0">
        <img
          src="/PromptStudios_Logo_Icon.jpg"
          alt="PromptStudio"
          className="w-8 h-8 object-contain rounded-md"
        />
        <div className="flex-1" />
        <Tooltip content="Browse templates" position="right">
          <button
            onClick={() => setShowTemplatesModal(true)}
            className="w-8 h-8 rounded-md bg-bg-elevated border border-border-base hover:border-primary text-text-secondary hover:text-primary flex items-center justify-center transition-colors"
            aria-label="Browse templates"
          >
            <LayoutTemplate size={13} />
          </button>
        </Tooltip>
        <Tooltip content="New prompt" position="right">
          <button onClick={onNewPrompt} className="w-8 h-8 rounded-md bg-bg-elevated border border-border-base hover:border-primary text-text-secondary hover:text-primary flex items-center justify-center transition-colors" aria-label="New prompt">
            <Plus size={14} />
          </button>
        </Tooltip>
        <Tooltip content="Settings" position="right">
          <button onClick={onOpenSettings} className="w-8 h-8 rounded-md hover:bg-bg-elevated text-text-muted hover:text-text-secondary flex items-center justify-center transition-colors" aria-label="Settings">
            <Settings size={14} />
          </button>
        </Tooltip>
        <Tooltip content="Sign out" position="right">
          <button onClick={handleSignOut} className="w-8 h-8 rounded-md hover:bg-bg-elevated text-text-muted hover:text-text-secondary flex items-center justify-center transition-colors" aria-label="Sign out">
            <LogOut size={14} />
          </button>
        </Tooltip>
        <button onClick={onToggleCollapse} className="w-8 h-8 rounded-md hover:bg-bg-elevated text-text-muted hover:text-text-secondary flex items-center justify-center transition-colors rotate-90" aria-label="Expand sidebar">
          <ChevronDown size={14} />
        </button>

        <TemplatesModal
          open={showTemplatesModal}
          onClose={() => setShowTemplatesModal(false)}
          onUseTemplate={onUseTemplate}
          currentUseCase={currentUseCase}
        />
      </aside>
    );
  }

  const logoBackground =
    (theme || 'dark') === 'light'
      ? '/PromptStudios_Logo_Horizontal_White_Neon_Border.png'
      : '/PromptStudios℠_Logo_Horizontal_Website_Background_Black.png';

  return (
    <aside className="flex flex-col w-64 h-full bg-bg-surface border-r border-border-base flex-shrink-0 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-border-base">
        <img
          src={logoBackground}
          alt="PromptStudio"
          className="h-10 w-auto object-contain"
        />
        <button onClick={onToggleCollapse} className="text-text-muted hover:text-text-secondary transition-colors p-1 rounded" aria-label="Collapse sidebar">
          <ChevronDown size={13} className="-rotate-90" />
        </button>
      </div>

      <div className="flex border-b border-border-base">
        <button
          className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] font-mono transition-colors mode-accent-glow border-b-2"
          style={{ borderColor: 'var(--mode-color)' }}
        >
          <BookOpen size={11} /> My Prompts
        </button>
        <button
          onClick={() => setShowTemplatesModal(true)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] font-mono transition-colors templates-glow border-b-2 border-transparent hover:border-primary/40"
        >
          <LayoutTemplate size={11} className="mode-accent" style={{ flexShrink: 0 }} />
          <span className="templates-shimmer font-semibold mode-accent">Templates</span>
        </button>
      </div>

      <div className="px-3 py-2.5">
        <div className="new-prompt-btn-wrap w-full">
          <button
            onClick={onNewPrompt}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-mono new-prompt-btn"
          >
            <Plus size={13} /> New Prompt
          </button>
        </div>
      </div>

      <div className="px-3 pb-2">
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts…"
            className="w-full bg-bg-elevated border border-border-base rounded-md pl-7 pr-3 py-1.5 text-xs font-mono text-text-primary placeholder-text-muted focus:border-primary focus:outline-none transition-colors neon-input"
            aria-label="Search prompts"
          />
        </div>
      </div>

      <div className="flex gap-0.5 px-3 pb-2">
        {(['all', 'starred'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded text-xs font-mono transition-colors ${
              filter === f ? 'bg-bg-elevated text-text-primary' : 'text-text-muted hover:text-text-secondary'
            }`}
          >
            {f === 'starred' ? <Star size={10} /> : <BookOpen size={10} />}
            {f === 'all' ? 'All' : 'Starred'}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
        {filteredPrompts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <Clock size={20} className="text-text-muted mb-2" />
            <p className="text-xs text-text-muted font-mono">{search ? 'No matches found' : 'No saved prompts yet'}</p>
            {!search && (
              <>
                <button
                  onClick={() => setShowTemplatesModal(true)}
                  className="mt-2 text-[10px] font-mono mode-accent hover:opacity-75 transition-opacity"
                >
                  Browse templates to get started
                </button>
                <div className="mt-3 w-full px-2">
                  <p className="text-[9px] font-mono text-text-muted uppercase tracking-wider mb-1.5">Explore by category</p>
                  <div className="flex flex-wrap gap-1">
                    {TEMPLATE_CATEGORIES.slice(1, 7).map((cat) => (
                      <span
                        key={cat}
                        className="text-[9px] font-mono text-text-muted px-1.5 py-0.5 bg-bg-elevated rounded border border-border-subtle"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          filteredPrompts.map((p) => (
            <div
              key={p.id}
              className={`group relative rounded-lg px-3 py-2.5 cursor-pointer transition-all border ${
                selectedPromptId === p.id ? 'bg-bg-elevated border-border-base prompt-selected' : 'border-transparent hover:bg-bg-elevated/50'
              }`}
              onClick={() => onSelectPrompt(p)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onSelectPrompt(p)}
              aria-selected={selectedPromptId === p.id}
            >
              <div className="flex items-start justify-between gap-1 mb-1">
                <p className="text-xs font-mono text-text-primary truncate flex-1 leading-tight">{p.title || 'Untitled prompt'}</p>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                  <button
                    onClick={(e) => { e.stopPropagation(); onToggleStar(p.id, p.is_starred); }}
                    className={`p-0.5 rounded transition-colors ${p.is_starred ? 'text-[color:var(--color-warning)]' : 'text-text-muted hover:text-[color:var(--color-warning)]'}`}
                    aria-label={p.is_starred ? 'Unstar' : 'Star'}
                  >
                    <Star size={11} fill={p.is_starred ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}
                    className={`p-0.5 rounded transition-colors ${deleteConfirm === p.id ? 'text-[color:var(--color-error)]' : 'text-text-muted hover:text-[color:var(--color-error)]'}`}
                    aria-label={deleteConfirm === p.id ? 'Click again to confirm' : 'Delete'}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono text-text-muted px-1 py-0.5 bg-bg-base rounded border border-border-subtle uppercase tracking-wide">{p.mode}</span>
                <span className="text-[10px] text-text-muted truncate">{p.platform}</span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-border-base px-3 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center flex-shrink-0">
            <span className="text-[10px] font-display font-bold text-primary uppercase">{user?.email?.[0] ?? '?'}</span>
          </div>
          <span className="text-xs text-text-muted font-mono truncate">{user?.email ?? ''}</span>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <Tooltip content="Settings" position="top">
            <button onClick={onOpenSettings} className="w-6 h-6 rounded hover:bg-bg-elevated text-text-muted hover:text-text-secondary flex items-center justify-center transition-colors" aria-label="Settings">
              <Settings size={13} />
            </button>
          </Tooltip>
          <Tooltip content="Sign out" position="top">
            <button onClick={handleSignOut} className="w-6 h-6 rounded hover:bg-bg-elevated text-text-muted hover:text-text-secondary flex items-center justify-center transition-colors" aria-label="Sign out">
              <LogOut size={13} />
            </button>
          </Tooltip>
        </div>
      </div>

      <TemplatesModal
        open={showTemplatesModal}
        onClose={() => setShowTemplatesModal(false)}
        onUseTemplate={onUseTemplate}
        currentUseCase={currentUseCase}
      />
    </aside>
  );
}

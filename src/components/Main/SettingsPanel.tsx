import { Monitor, Moon, Zap, Check } from 'lucide-react';
import { Modal } from '../Common/Modal';
import { useTheme } from '../../contexts/ThemeContext';
import { THEMES, type ThemeName } from '../../utils/constants';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

const THEME_ICONS = {
  neon: Zap,
  dark: Moon,
  light: Monitor,
};

const THEME_PREVIEWS: Record<ThemeName, { bg: string; surface: string; primary: string; text: string }> = {
  neon: { bg: '#080808', surface: '#141414', primary: '#00C8FF', text: '#F0F0F0' },
  dark: { bg: '#0E0E0E', surface: '#1C1C1C', primary: '#E8E8E8', text: '#CCCCCC' },
  light: { bg: '#F5F4F0', surface: '#FFFFFF', primary: '#2563EB', text: '#111827' },
};

export function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const { theme, setTheme } = useTheme();

  return (
    <Modal open={open} onClose={onClose} title="Settings" size="md">
      <div className="space-y-6">
        <div>
          <h3 className="text-xs font-mono text-text-muted uppercase tracking-wider mb-3">
            Interface Theme
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {THEMES.map((t) => {
              const Icon = THEME_ICONS[t.id];
              const preview = THEME_PREVIEWS[t.id];
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`relative rounded-xl overflow-hidden border-2 transition-all ${
                    active ? 'border-primary shadow-glow-sm glow-border' : 'border-border-base hover:border-border-base/60'
                  }`}
                  aria-pressed={active}
                  aria-label={`${t.label} theme`}
                >
                  <div
                    className="h-16 relative"
                    style={{ backgroundColor: preview.bg }}
                  >
                    <div
                      className="absolute top-2 left-2 right-2 h-2 rounded-sm"
                      style={{ backgroundColor: preview.surface }}
                    />
                    <div
                      className="absolute top-6 left-2 w-8 h-1.5 rounded-sm"
                      style={{ backgroundColor: preview.primary }}
                    />
                    <div
                      className="absolute top-9 left-2 right-4 h-1 rounded-sm opacity-40"
                      style={{ backgroundColor: preview.text }}
                    />
                    <div
                      className="absolute top-11.5 left-2 right-8 h-1 rounded-sm opacity-25"
                      style={{ backgroundColor: preview.text }}
                    />
                  </div>
                  <div className="px-2 py-2 bg-bg-elevated flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Icon size={11} className="text-text-secondary" />
                      <span className="text-xs font-mono text-text-secondary">{t.label}</span>
                    </div>
                    {active && (
                      <Check size={11} className="text-primary" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-border-base pt-5">
          <h3 className="text-xs font-mono text-text-muted uppercase tracking-wider mb-3">
            About
          </h3>
          <div className="space-y-2 text-xs font-mono text-text-muted">
            <div className="flex justify-between">
              <span>Version</span>
              <span className="text-text-secondary">1.0.0</span>
            </div>
            <div className="flex justify-between">
              <span>Platforms supported</span>
              <span className="text-text-secondary">45+</span>
            </div>
            <div className="flex justify-between">
              <span>Prompt modes</span>
              <span className="text-text-secondary">4</span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

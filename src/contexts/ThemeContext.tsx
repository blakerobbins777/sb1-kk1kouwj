import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { ThemeName, PromptMode } from '../utils/constants';

interface ThemeContextValue {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  mode: PromptMode;
  setMode: (mode: PromptMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(() => {
    return (localStorage.getItem('ps_theme') as ThemeName) || 'neon';
  });
  const [mode, setModeState] = useState<PromptMode>('prompt');

  const setTheme = (next: ThemeName) => {
    setThemeState(next);
    localStorage.setItem('ps_theme', next);
    document.documentElement.setAttribute('data-theme', next);
  };

  const setMode = (next: PromptMode) => {
    setModeState(next);
    document.documentElement.setAttribute('data-mode', next);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-mode', mode);
  }, [mode]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, mode, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

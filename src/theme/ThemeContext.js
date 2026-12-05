import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { getTheme } from './index';
import { setSetting } from '../db/financeRepository';

const ThemeContext = createContext(null);

export function ThemeProvider({ initialMode = 'dark', children }) {
  const [mode, setMode] = useState(initialMode === 'light' ? 'light' : 'dark');

  const setThemeMode = useCallback((nextMode) => {
    const normalized = nextMode === 'light' ? 'light' : 'dark';
    setMode(normalized);
    setSetting('theme_mode', normalized).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      setSetting('theme_mode', next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => {
    const theme = getTheme(mode);
    return {
      mode,
      theme,
      isDark: mode === 'dark',
      toggleTheme,
      setThemeMode,
    };
  }, [mode, toggleTheme, setThemeMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

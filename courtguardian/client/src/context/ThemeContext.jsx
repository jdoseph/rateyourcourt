import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function storedTheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  // choice: the user's explicit pick, or null to follow the OS live.
  const [choice, setChoice] = useState(storedTheme);
  const [systemDark, setSystemDark] = useState(() => Boolean(window.matchMedia?.(DARK_QUERY).matches));
  const theme = choice || (systemDark ? 'dark' : 'light');

  useEffect(() => {
    const mq = window.matchMedia?.(DARK_QUERY);
    if (!mq) return undefined;
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    // No stored choice: leave data-theme unset so the prefers-color-scheme block in customVars.css applies.
    if (choice) root.dataset.theme = choice;
    else delete root.dataset.theme;
    root.dataset.bsTheme = theme;
  }, [choice, theme]);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage blocked: choice lasts for this visit
    }
    setChoice(next);
  }, [theme]);

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

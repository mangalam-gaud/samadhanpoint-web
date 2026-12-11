import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';

export type ThemeMode = 'dark' | 'light';
export type ThemePreference = 'dark' | 'light' | 'system';

export interface ThemeContextType {
  theme: ThemeMode;
  themePreference: ThemePreference;
  toggleTheme: () => void;
  setThemePreference: (pref: ThemePreference) => void;
}

const defaultThemeContext: ThemeContextType = {
  theme: 'light',
  themePreference: 'light',
  toggleTheme: () => {},
  setThemePreference: () => {},
};

const ThemeContext = createContext<ThemeContextType>(defaultThemeContext);

const getSystemTheme = (): ThemeMode => {
  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('NAGRIK_MITRA_THEME_PREF') || localStorage.getItem('NAGRIK_MITRA_THEME') || localStorage.getItem('theme');
        if (saved === 'light' || saved === 'dark') {
          return saved as ThemePreference;
        }
      } catch {
        // localStorage fallback
      }
    }
    return 'light';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      if (themePreference === 'dark') return 'dark';
      return 'light';
    }
    return 'light';
  });

  const applyThemeToDOM = useCallback((activeTheme: ThemeMode) => {
    if (typeof window === 'undefined') return;
    const root = document.documentElement;
    const body = document.body;
    if (activeTheme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
      root.setAttribute('data-theme', 'light');
      root.style.colorScheme = 'light';
      if (body) {
        body.classList.remove('dark');
        body.classList.add('light');
      }
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f6f5f0');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      root.style.colorScheme = 'dark';
      if (body) {
        body.classList.remove('light');
        body.classList.add('dark');
      }
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#111110');
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const resolveAndUpdate = () => {
      const activeTheme: ThemeMode =
        themePreference === 'system'
          ? mediaQuery.matches ? 'dark' : 'light'
          : themePreference;

      setTheme(activeTheme);
      applyThemeToDOM(activeTheme);

      try {
        localStorage.setItem('NAGRIK_MITRA_THEME_PREF', themePreference);
        localStorage.setItem('NAGRIK_MITRA_THEME', activeTheme);
        localStorage.setItem('theme', activeTheme);
      } catch {
        // storage fallback
      }
    };

    resolveAndUpdate();

    const listener = () => {
      if (themePreference === 'system') {
        resolveAndUpdate();
      }
    };

    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }, [themePreference, applyThemeToDOM]);

  const toggleTheme = useCallback(() => {
    setThemePreferenceState(prev => {
      const isCurrentlyDark = theme === 'dark' || (prev === 'system' && getSystemTheme() === 'dark') || prev === 'dark';
      return isCurrentlyDark ? 'light' : 'dark';
    });
  }, [theme]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      themePreference,
      toggleTheme,
      setThemePreference,
    }),
    [theme, themePreference, toggleTheme, setThemePreference]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  return context || defaultThemeContext;
};

export { ThemeContext };

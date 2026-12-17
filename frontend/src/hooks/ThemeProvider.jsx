import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeContext } from "./contexts";

const THEME_STORAGE_KEY = "docintel_theme_preference";
const PREFS_STORAGE_KEY = "docintel_ui_preferences";

const DEFAULT_PREFS = {
  pageSize: 10,
  autoRefreshIntervalMs: 10000,
  compactTables: false,
};

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  const [preferences, setPreferences] = useState(() => {
    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return DEFAULT_PREFS;
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_PREFS;
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme === "dark" ? "dark" : "light");
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const updatePreferences = useCallback((patch) => {
    setPreferences((prev) => {
      const updated = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage failures
      }
      return updated;
    });
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      preferences,
      updatePreferences,
    }),
    [theme, setTheme, toggleTheme, preferences, updatePreferences]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

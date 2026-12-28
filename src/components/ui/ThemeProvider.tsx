"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type AppTheme = "light" | "dark";

interface ThemeContextValue {
  theme: AppTheme;
  isDark: boolean;
  setTheme: (next: AppTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  isDark: false,
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>("light");

  useEffect(() => {
    const saved = window.localStorage.getItem("systemlab-theme");
    if (saved === "dark" || saved === "light") {
      setThemeState(saved);
    } else if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      setThemeState("dark");
    }
  }, []);

  const setTheme = (next: AppTheme) => {
    setThemeState(next);
    window.localStorage.setItem("systemlab-theme", next);
  };

  return (
    <ThemeContext.Provider
      value={{ theme, isDark: theme === "dark", setTheme }}
    >
      <div
        data-bento-theme={theme}
        className="min-h-screen bg-[var(--bento-outer)] text-[var(--bento-text)] transition-colors duration-200"
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}

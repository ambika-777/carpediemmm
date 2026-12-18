import { useEffect, useState, useCallback } from "react";

export type ThemeChoice = "light" | "dark" | "system";
export type FontSizeChoice = "small" | "medium" | "large";

const THEME_KEY = "lambent-theme";
const FONT_SIZE_KEY = "lambent-font-size";

export const DEFAULT_THEME: ThemeChoice = "system";
export const DEFAULT_FONT_SIZE: FontSizeChoice = "medium";

export function readTheme(): ThemeChoice {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    if (value === "light" || value === "dark" || value === "system") return value;
  } catch {
    // ignore
  }
  return DEFAULT_THEME;
}

export function writeTheme(theme: ThemeChoice): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function readFontSize(): FontSizeChoice {
  if (typeof window === "undefined") return DEFAULT_FONT_SIZE;
  try {
    const value = window.localStorage.getItem(FONT_SIZE_KEY);
    if (value === "small" || value === "medium" || value === "large") return value;
  } catch {
    // ignore
  }
  return DEFAULT_FONT_SIZE;
}

export function writeFontSize(fontSize: FontSizeChoice): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FONT_SIZE_KEY, fontSize);
  } catch {
    // ignore
  }
}

export function resolveTheme(theme: ThemeChoice): "light" | "dark" {
  if (theme === "system") {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return "light";
  }
  return theme;
}

export function applyTheme(theme: ThemeChoice): void {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(theme);
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.style.colorScheme = resolved;
}

export const FONT_PX: Record<FontSizeChoice, number> = {
  small: 16,
  medium: 18,
  large: 22,
};

export function applyFontSize(fontSize: FontSizeChoice): void {
  if (typeof document === "undefined") return;
  document.documentElement.style.setProperty("--font-size-base", `${FONT_PX[fontSize]}px`);
}

export function setTheme(theme: ThemeChoice): void {
  writeTheme(theme);
  applyTheme(theme);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("lambent-preferences-change", { detail: { theme } }));
  }
}

export function setFontSize(fontSize: FontSizeChoice): void {
  writeFontSize(fontSize);
  applyFontSize(fontSize);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("lambent-preferences-change", { detail: { fontSize } }));
  }
}

export function useThemeChoice(): [ThemeChoice, (theme: ThemeChoice) => void] {
  const [theme, setThemeState] = useState<ThemeChoice>(() => readTheme());

  useEffect(() => {
    function handleChange(e: CustomEvent) {
      if (e.detail?.theme !== undefined) {
        setThemeState(e.detail.theme);
      }
    }
    window.addEventListener("lambent-preferences-change", handleChange as EventListener);
    return () => window.removeEventListener("lambent-preferences-change", handleChange as EventListener);
  }, []);

  const setThemeCallback = useCallback((newTheme: ThemeChoice) => {
    setTheme(newTheme);
    setThemeState(newTheme);
  }, []);

  return [theme, setThemeCallback];
}

// Alias for backwards compatibility
export const useTheme = useThemeChoice;

export function useFontSize(): [FontSizeChoice, (fontSize: FontSizeChoice) => void] {
  const [fontSize, setFontSizeState] = useState<FontSizeChoice>(() => readFontSize());

  useEffect(() => {
    function handleChange(e: CustomEvent) {
      if (e.detail?.fontSize !== undefined) {
        setFontSizeState(e.detail.fontSize);
      }
    }
    window.addEventListener("lambent-preferences-change", handleChange as EventListener);
    return () => window.removeEventListener("lambent-preferences-change", handleChange as EventListener);
  }, []);

  const setFontSizeCallback = useCallback((newFontSize: FontSizeChoice) => {
    setFontSize(newFontSize);
    setFontSizeState(newFontSize);
  }, []);

  return [fontSize, setFontSizeCallback];
}
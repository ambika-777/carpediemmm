import { useEffect } from "react";
import { readTheme, applyTheme, resolveTheme, readFontSize, applyFontSize, FONT_PX } from "@/lib/preferences";

export function ThemeManager() {
  useEffect(() => {
    // Apply theme on mount
    const storedTheme = readTheme();
    applyTheme(storedTheme);

    // Apply font size on mount
    const storedFontSize = readFontSize();
    applyFontSize(storedFontSize);

    // Listen for system theme changes
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    function handleSystemThemeChange(e: MediaQueryListEvent) {
      const currentTheme = readTheme();
      if (currentTheme === "system") {
        applyTheme("system");
      }
    }
    mediaQuery.addEventListener("change", handleSystemThemeChange);

    // Listen for preference changes from other tabs/components
    function handlePreferencesChange(e: CustomEvent) {
      if (e.detail?.theme !== undefined) {
        applyTheme(e.detail.theme);
      }
      if (e.detail?.fontSize !== undefined) {
        applyFontSize(e.detail.fontSize);
      }
    }
    window.addEventListener("lambent-preferences-change", handlePreferencesChange as EventListener);

    return () => {
      mediaQuery.removeEventListener("change", handleSystemThemeChange);
      window.removeEventListener("lambent-preferences-change", handlePreferencesChange as EventListener);
    };
  }, []);

  return null;
}
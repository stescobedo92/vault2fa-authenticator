import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, Platform, View, useColorScheme as useSystemColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme as nativewindColorScheme, vars } from "nativewind";

import { SchemeColors, type ColorScheme } from "@/constants/theme";

export type ThemePreference = "system" | "light" | "dark";

const THEME_PREF_KEY = "@vault2fa:theme_pref_v1";

type ThemeContextValue = {
  colorScheme: ColorScheme;
  themePreference: ThemePreference;
  setColorScheme: (scheme: ColorScheme) => void;
  setThemePreference: (pref: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getWebQueryThemeOverride(): ColorScheme | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const param = params.get("theme")?.toLowerCase();
    if (param === "dark" || param === "light") return param;
  } catch {
    // ignore
  }
  return null;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme: ColorScheme = useSystemColorScheme() === "dark" ? "dark" : "light";
  const queryOverride = getWebQueryThemeOverride();

  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(
    queryOverride ?? "system",
  );

  // Load saved user preference on mount unless URL query explicitly overrides it
  useEffect(() => {
    if (queryOverride) return;
    let mounted = true;
    AsyncStorage.getItem(THEME_PREF_KEY)
      .then((saved) => {
        if (!mounted) return;
        if (saved === "dark" || saved === "light" || saved === "system") {
          setThemePreferenceState(saved);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [queryOverride]);

  const colorScheme: ColorScheme =
    themePreference === "system" ? systemScheme : themePreference;

  const applyScheme = useCallback((scheme: ColorScheme) => {
    nativewindColorScheme.set(scheme);
    if (Platform.OS !== "web") {
      Appearance.setColorScheme?.(scheme);
    }
    if (typeof document !== "undefined") {
      const root = document.documentElement;
      root.dataset.theme = scheme;
      root.classList.toggle("dark", scheme === "dark");
      const palette = SchemeColors[scheme];
      Object.entries(palette).forEach(([token, value]) => {
        root.style.setProperty(`--color-${token}`, value);
      });
      document.body.style.backgroundColor = palette.background;
    }
  }, []);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
    AsyncStorage.setItem(THEME_PREF_KEY, pref).catch(() => {});
  }, []);

  const setColorScheme = useCallback(
    (scheme: ColorScheme) => {
      setThemePreference(scheme);
    },
    [setThemePreference],
  );

  useEffect(() => {
    applyScheme(colorScheme);
  }, [applyScheme, colorScheme]);

  const themeVariables = useMemo(
    () =>
      vars({
        "color-primary": SchemeColors[colorScheme].primary,
        "color-background": SchemeColors[colorScheme].background,
        "color-surface": SchemeColors[colorScheme].surface,
        "color-foreground": SchemeColors[colorScheme].foreground,
        "color-muted": SchemeColors[colorScheme].muted,
        "color-border": SchemeColors[colorScheme].border,
        "color-success": SchemeColors[colorScheme].success,
        "color-warning": SchemeColors[colorScheme].warning,
        "color-error": SchemeColors[colorScheme].error,
      }),
    [colorScheme],
  );

  const value = useMemo(
    () => ({
      colorScheme,
      themePreference,
      setColorScheme,
      setThemePreference,
    }),
    [colorScheme, themePreference, setColorScheme, setThemePreference],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, themeVariables]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemeContext must be used within ThemeProvider");
  }
  return ctx;
}

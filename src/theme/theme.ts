import type { ResolvedTheme, ThemeMode } from "../lib/types";

/** Media query that mirrors the operating system colour-scheme preference. */
export const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)";

/** Maps a user theme preference to the concrete theme that should be applied. */
export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): ResolvedTheme {
  if (mode === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return mode;
}

/** Reads the current OS preference; safe to call outside the browser (tests, SSR). */
export function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(SYSTEM_THEME_QUERY).matches;
}

/** Applies the resolved theme to the document root so the CSS variables switch. */
export function applyTheme(resolved: ResolvedTheme, root: HTMLElement): void {
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
}

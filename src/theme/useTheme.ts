import { useEffect } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import { applyTheme, resolveTheme, systemPrefersDark, SYSTEM_THEME_QUERY } from "./theme";

/**
 * Keeps the `<html data-theme>` attribute in sync with the stored theme and,
 * while the mode is "system", with live operating-system theme changes.
 */
export function useThemeEffect(): void {
  const mode = useSettingsStore((s) => s.settings.theme);

  useEffect(() => {
    const apply = () =>
      applyTheme(resolveTheme(mode, systemPrefersDark()), document.documentElement);
    apply();

    if (mode !== "system") return;

    const media = window.matchMedia(SYSTEM_THEME_QUERY);
    const onChange = () => apply();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [mode]);
}

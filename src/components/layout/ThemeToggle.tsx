import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ThemeMode } from "../../lib/types";
import { useSettingsStore } from "../../stores/settingsStore";

const ORDER: ThemeMode[] = ["system", "light", "dark"];
const ICONS = { system: Monitor, light: Sun, dark: Moon } as const;

/** Compact topbar control that cycles system → light → dark. */
export function ThemeToggle() {
  const { t } = useTranslation();
  const mode = useSettingsStore((s) => s.settings.theme);
  const update = useSettingsStore((s) => s.update);
  const Icon = ICONS[mode];
  const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];

  return (
    <button
      type="button"
      className="icon-button"
      title={`${t("topbar.toggleTheme")} · ${t(`theme.${mode}`)}`}
      aria-label={t("topbar.toggleTheme")}
      onClick={() => void update({ theme: next })}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";

/** Compact topbar control that toggles between Turkish and English. */
export function LanguageSwitch() {
  const { t } = useTranslation();
  const language = useSettingsStore((s) => s.settings.language);
  const update = useSettingsStore((s) => s.update);
  const next = language === "tr" ? "en" : "tr";

  return (
    <button
      type="button"
      className="lang-button"
      title={t("topbar.toggleLanguage")}
      aria-label={t("topbar.toggleLanguage")}
      onClick={() => void update({ language: next })}
    >
      {language.toUpperCase()}
    </button>
  );
}

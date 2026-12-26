import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CircleAlert,
  Languages,
  Monitor,
  Moon,
  Palette,
  Sun,
  TriangleAlert,
} from "lucide-react";
import { PageHeader, SectionCard } from "../components/ui/primitives";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatBytes, localeTag } from "../lib/format";
import type { AppInfo, Language, ThemeMode } from "../lib/types";
import { primaryNav } from "../navigation/navigation";
import { useSettingsStore } from "../stores/settingsStore";

const THEME_OPTIONS: { value: ThemeMode; labelKey: string; icon: typeof Sun }[] = [
  { value: "light", labelKey: "theme.light", icon: Sun },
  { value: "dark", labelKey: "theme.dark", icon: Moon },
  { value: "system", labelKey: "theme.system", icon: Monitor },
];

const LANGUAGE_OPTIONS: { value: Language; labelKey: string }[] = [
  { value: "tr", labelKey: "languages.tr" },
  { value: "en", labelKey: "languages.en" },
];

export function Settings() {
  const { t, i18n } = useTranslation();
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const settingsError = useSettingsStore((s) => s.error);

  const [info, setInfo] = useState<AppInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);

  const loadInfo = useCallback(async () => {
    try {
      setInfoError(null);
      setInfo(await api.getAppInfo());
    } catch (err) {
      setInfoError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  return (
    <div className="page">
      <PageHeader title={t("settings.title")} description={t("settings.subtitle")} />

      {settingsError ? (
        <div className="alert" role="alert">
          <TriangleAlert size={18} aria-hidden="true" />
          <div className="alert__body">
            <p className="alert__title">{t("settings.saveFailed")}</p>
            <p className="alert__detail">{settingsError}</p>
          </div>
        </div>
      ) : null}

      <SectionCard
        title={t("settings.appearance")}
        description={t("settings.appearanceDescription")}
      >
        <div className="setting-block">
          <h3 className="setting-block__label">
            <Palette size={15} aria-hidden="true" />
            {t("settings.theme")}
          </h3>
          <div className="option-grid" role="group" aria-label={t("settings.theme")}>
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = settings.theme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  className={`option-card${active ? " option-card--active" : ""}`}
                  aria-pressed={active}
                  onClick={() => void update({ theme: option.value })}
                >
                  <span className="option-card__icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <span className="option-card__body">
                    <span className="option-card__title">{t(option.labelKey)}</span>
                    {option.value === "system" ? (
                      <span className="option-card__hint">{t("theme.systemHint")}</span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="setting-block">
          <h3 className="setting-block__label">
            <Languages size={15} aria-hidden="true" />
            {t("settings.language")}
          </h3>
          <div
            className="option-grid option-grid--compact"
            role="group"
            aria-label={t("settings.language")}
          >
            {LANGUAGE_OPTIONS.map((option) => {
              const active = settings.language === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  className={`option-card${active ? " option-card--active" : ""}`}
                  aria-pressed={active}
                  onClick={() => void update({ language: option.value })}
                >
                  <span className="option-card__body">
                    <span className="option-card__title">{t(option.labelKey)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="muted-note">
          <CircleAlert size={14} aria-hidden="true" />
          {t("settings.autoSaved")}
        </p>
      </SectionCard>

      <SectionCard
        title={t("settings.modulesSection")}
        description={t("settings.modulesDescription")}
      >
        <div className="subtask-list">
          {primaryNav
            .filter((entry) => entry.key !== "dashboard")
            .map((entry) => {
              const visible = !settings.hiddenModules.includes(entry.key);
              return (
                <label key={entry.key} className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={visible}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? settings.hiddenModules.filter((k) => k !== entry.key)
                        : [...settings.hiddenModules, entry.key];
                      void update({ hiddenModules: next });
                    }}
                  />
                  <span>{t(entry.labelKey)}</span>
                </label>
              );
            })}
        </div>
      </SectionCard>

      <SectionCard title={t("settings.traySection")}>
        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={settings.minimizeToTray}
            onChange={(e) => void update({ minimizeToTray: e.target.checked })}
          />
          <span>{t("settings.minimizeToTray")}</span>
        </label>
        <p className="muted-text" style={{ marginTop: "6px" }}>
          {t("settings.minimizeToTrayHint")}
        </p>
      </SectionCard>

      <SectionCard title={t("settings.data")} description={t("settings.dataDescription")}>
        {infoError ? (
          <div className="alert" role="alert">
            <TriangleAlert size={18} aria-hidden="true" />
            <div className="alert__body">
              <p className="alert__title">{t("settings.infoFailed")}</p>
              <p className="alert__detail">{infoError}</p>
            </div>
          </div>
        ) : (
          <dl className="facts">
            <div className="facts__row">
              <dt>{t("dashboard.appVersion")}</dt>
              <dd>{info?.appVersion ?? "—"}</dd>
            </div>
            <div className="facts__row">
              <dt>{t("dashboard.schemaVersion")}</dt>
              <dd>{info ? String(info.schemaVersion) : "—"}</dd>
            </div>
            <div className="facts__row">
              <dt>{t("dashboard.dbSize")}</dt>
              <dd>{info ? formatBytes(info.dbSizeBytes, localeTag(i18n.language)) : "—"}</dd>
            </div>
            <div className="facts__row">
              <dt>{t("dashboard.dbPath")}</dt>
              <dd className="facts__mono">{info?.dbPath ?? "—"}</dd>
            </div>
            <div className="facts__row">
              <dt>{t("dashboard.platform")}</dt>
              <dd>{info?.os ?? "—"}</dd>
            </div>
          </dl>
        )}
      </SectionCard>

      <SectionCard title={t("settings.about")} description={t("settings.aboutDescription")}>
        <p className="about-text">{t("settings.aboutTagline")}</p>
        <p className="about-brand">
          <strong>{t("app.name")}</strong> · v{info?.appVersion ?? "0.1.0"}
        </p>
      </SectionCard>
    </div>
  );
}

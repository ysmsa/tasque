import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { allNav } from "../../navigation/navigation";
import { LanguageSwitch } from "./LanguageSwitch";
import { ThemeToggle } from "./ThemeToggle";

export function Topbar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const entry = allNav.find((item) => item.path === pathname);

  return (
    <header className="topbar">
      <h1 className="topbar__title">{entry ? t(entry.labelKey) : t("app.name")}</h1>
      <div className="topbar__actions">
        <ThemeToggle />
        <LanguageSwitch />
      </div>
    </header>
  );
}

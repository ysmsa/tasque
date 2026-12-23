import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="page page--center">
      <div className="not-found">
        <span className="not-found__code">404</span>
        <h1>{t("common.notFoundTitle")}</h1>
        <p>{t("common.notFoundDescription")}</p>
        <Link className="button button--primary" to="/">
          {t("common.backToDashboard")}
        </Link>
      </div>
    </div>
  );
}

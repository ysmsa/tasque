import { useTranslation } from "react-i18next";
import type { NavEntry } from "../navigation/navigation";
import { Badge } from "./ui/primitives";

/**
 * Honest interim page for a module scheduled in a later roadmap phase.
 * It explains what the module will do and when it is delivered — no fake controls.
 */
export function ModulePlaceholder({ entry }: { entry: NavEntry }) {
  const { t } = useTranslation();
  const Icon = entry.icon;
  const phase = entry.phase ?? 0;
  const title = t(`modules.${entry.key}.title`);

  return (
    <div className="page">
      <div className="placeholder">
        <span className="placeholder__icon" aria-hidden="true">
          <Icon size={26} />
        </span>
        <Badge tone="accent">{t("common.phaseShort", { number: phase })}</Badge>
        <h1 className="placeholder__title">{title}</h1>
        <p className="placeholder__summary">{t(`modules.${entry.key}.summary`)}</p>
        <div className="placeholder__note">
          <strong>{t("modules.placeholderTitle")}</strong>
          <p>{t("modules.placeholderBody", { title, phase })}</p>
        </div>
      </div>
    </div>
  );
}

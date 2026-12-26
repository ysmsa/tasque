import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router-dom";
import { primaryNav, settingsEntry, type NavEntry } from "../../navigation/navigation";
import { useSettingsStore } from "../../stores/settingsStore";

function SideLink({ entry, collapsed }: { entry: NavEntry; collapsed: boolean }) {
  const { t } = useTranslation();
  const Icon = entry.icon;

  return (
    <NavLink
      to={entry.path}
      end={entry.path === "/"}
      title={t(entry.labelKey)}
      className={({ isActive }) => `nav-item${isActive ? " nav-item--active" : ""}`}
    >
      <Icon size={18} aria-hidden="true" />
      {!collapsed ? (
        <>
          <span className="nav-item__label">{t(entry.labelKey)}</span>
          {entry.phase !== undefined ? (
            <span
              className="nav-item__phase"
              title={t("common.phaseShort", { number: entry.phase })}
            >
              {entry.phase}
            </span>
          ) : null}
        </>
      ) : null}
    </NavLink>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const collapsed = useSettingsStore((s) => s.settings.sidebarCollapsed);
  const hiddenModules = useSettingsStore((s) => s.settings.hiddenModules);
  const update = useSettingsStore((s) => s.update);

  const visibleNav = primaryNav.filter(
    (entry) => entry.key === "dashboard" || !hiddenModules.includes(entry.key),
  );
  const planningNav = visibleNav.filter((entry) => entry.group === "planning");
  const growthNav = visibleNav.filter((entry) => entry.group === "growth");

  return (
    <aside className={`sidebar${collapsed ? " sidebar--collapsed" : ""}`}>
      <div className="sidebar__brand">
        <span className="brand-mark" aria-hidden="true">
          TQ
        </span>
        {!collapsed ? (
          <span className="brand-text">
            <span className="brand-name">{t("app.name")}</span>
            <span className="brand-tagline">{t("app.tagline")}</span>
          </span>
        ) : null}
      </div>

      <nav className="sidebar__nav" aria-label={t("nav.primary")}>
        {!collapsed ? <span className="sidebar__section-label">{t("nav.groupPlanning")}</span> : null}
        {planningNav.map((entry) => (
          <SideLink key={entry.key} entry={entry} collapsed={collapsed} />
        ))}

        {growthNav.length > 0 ? (
          <>
            {!collapsed ? (
              <span className="sidebar__section-label" style={{ marginTop: "8px" }}>
                {t("nav.groupGrowth")}
              </span>
            ) : null}
            {growthNav.map((entry) => (
              <SideLink key={entry.key} entry={entry} collapsed={collapsed} />
            ))}
          </>
        ) : null}
      </nav>

      <div className="sidebar__footer">
        <SideLink entry={settingsEntry} collapsed={collapsed} />
        <button
          type="button"
          className="sidebar__collapse"
          onClick={() => void update({ sidebarCollapsed: !collapsed })}
          title={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
          aria-label={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
    </aside>
  );
}

import {
  CalendarDays,
  Clock3,
  GraduationCap,
  LayoutDashboard,
  ListTodo,
  NotebookPen,
  Settings,
  Target,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export interface NavEntry {
  key: string;
  path: string;
  /** i18n key of the label (see `src/i18n/locales/*`). */
  labelKey: string;
  icon: LucideIcon;
  /** Roadmap phase that delivers the feature; omitted for always-on entries. */
  phase?: number;
}

export const primaryNav: NavEntry[] = [
  { key: "dashboard", path: "/", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { key: "tasks", path: "/tasks", labelKey: "nav.tasks", icon: ListTodo },
  { key: "calendar", path: "/calendar", labelKey: "nav.calendar", icon: CalendarDays },
  { key: "schedule", path: "/schedule", labelKey: "nav.schedule", icon: Clock3 },
  { key: "notes", path: "/notes", labelKey: "nav.notes", icon: NotebookPen },
  { key: "learn", path: "/learn", labelKey: "nav.learn", icon: GraduationCap, phase: 4 },
  { key: "habits", path: "/habits", labelKey: "nav.habits", icon: Target },
  { key: "automation", path: "/automation", labelKey: "nav.automation", icon: Workflow, phase: 5 },
];

export const settingsEntry: NavEntry = {
  key: "settings",
  path: "/settings",
  labelKey: "nav.settings",
  icon: Settings,
};

export const allNav: NavEntry[] = [...primaryNav, settingsEntry];

/** Entries that map to a module page delivered in a later roadmap phase. */
export const moduleEntries: NavEntry[] = primaryNav.filter(
  (entry) => entry.phase !== undefined,
);

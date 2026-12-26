import { createHashRouter } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { ModulePlaceholder } from "../components/ModulePlaceholder";
import { moduleEntries } from "../navigation/navigation";
import { Calendar } from "../pages/Calendar";
import { Dashboard } from "../pages/Dashboard";
import { Habits } from "../pages/Habits";
import { NotFound } from "../pages/NotFound";
import { Notes } from "../pages/Notes";
import { Schedule } from "../pages/Schedule";
import { Settings } from "../pages/Settings";
import { Tasks } from "../pages/Tasks";

/**
 * Hash routing works both under the Vite dev server and the Tauri asset
 * protocol in production without any server-side rewrite rules.
 */
export const router = createHashRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: "tasks", element: <Tasks /> },
      { path: "calendar", element: <Calendar /> },
      { path: "schedule", element: <Schedule /> },
      { path: "notes", element: <Notes /> },
      { path: "habits", element: <Habits /> },
      ...moduleEntries
        .filter(
          (entry) =>
            entry.key !== "tasks" &&
            entry.key !== "calendar" &&
            entry.key !== "notes" &&
            entry.key !== "habits",
        )
        .map((entry) => ({
          path: entry.path.replace(/^\//, ""),
          element: <ModulePlaceholder entry={entry} />,
        })),
      { path: "settings", element: <Settings /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

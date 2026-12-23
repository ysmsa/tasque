import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { ReminderAlertModal } from "./components/tasks/ReminderAlertModal";
import i18n from "./i18n";
import { isTauriRuntime } from "./lib/api";
import { router } from "./router";
import { useSettingsStore } from "./stores/settingsStore";
import { useThemeEffect } from "./theme/useTheme";

export function App() {
  const load = useSettingsStore((s) => s.load);
  const language = useSettingsStore((s) => s.settings.language);

  useEffect(() => {
    void load();
  }, [load]);

  useThemeEffect();

  useEffect(() => {
    document.documentElement.lang = language;
    if (i18n.language !== language) {
      void i18n.changeLanguage(language);
    }
  }, [language]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    void (async () => {
      const { listen } = await import("@tauri-apps/api/event");
      unlisten = await listen("tray:new-task", () => {
        void router.navigate("/tasks");
      });
    })();
    return () => {
      unlisten?.();
    };
  }, []);

  return (
    <>
      <RouterProvider router={router} />
      <ReminderAlertModal />
    </>
  );
}

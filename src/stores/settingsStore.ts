import { create } from "zustand";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { DEFAULT_SETTINGS, type AppSettings } from "../lib/types";

export type SettingsStatus = "idle" | "loading" | "ready" | "error";

interface SettingsState {
  settings: AppSettings;
  status: SettingsStatus;
  error: string | null;
  /** Loads the persisted settings once at startup. */
  load: () => Promise<void>;
  /** Applies a partial change optimistically and persists the whole object. */
  update: (patch: Partial<AppSettings>) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>()((set, get) => ({
  settings: DEFAULT_SETTINGS,
  status: "idle",
  error: null,

  async load() {
    if (get().status === "loading" || get().status === "ready") return;
    set({ status: "loading", error: null });
    try {
      const settings = await api.getSettings();
      set({ settings, status: "ready" });
    } catch (error) {
      set({ status: "error", error: errorMessage(error) });
    }
  },

  async update(patch) {
    const previous = get().settings;
    const next = { ...previous, ...patch };
    set({ settings: next, error: null });
    try {
      const saved = await api.updateSettings(next);
      set({ settings: saved, status: "ready", error: null });
    } catch (error) {
      set({ settings: previous, error: errorMessage(error) });
    }
  },
}));

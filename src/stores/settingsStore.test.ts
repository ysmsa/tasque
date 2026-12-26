import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, type AppSettings } from "../lib/types";

const { getSettings, updateSettings } = vi.hoisted(() => ({
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
}));

vi.mock("../lib/api", () => ({
  api: { getSettings, updateSettings },
}));

import { useSettingsStore } from "./settingsStore";

const persisted: AppSettings = {
  theme: "dark",
  language: "en",
  sidebarCollapsed: true,
  minimizeToTray: false,
  hiddenModules: ["learn"],
};

describe("settingsStore", () => {
  beforeEach(() => {
    getSettings.mockReset();
    updateSettings.mockReset();
    useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: "idle", error: null });
  });

  it("starts from defaults", () => {
    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
    expect(useSettingsStore.getState().status).toBe("idle");
  });

  it("loads persisted settings from the backend", async () => {
    getSettings.mockResolvedValue(persisted);

    await useSettingsStore.getState().load();

    expect(getSettings).toHaveBeenCalledTimes(1);
    expect(useSettingsStore.getState().settings).toEqual(persisted);
    expect(useSettingsStore.getState().status).toBe("ready");
  });

  it("records an error when loading fails", async () => {
    getSettings.mockRejectedValue(new Error("db locked"));

    await useSettingsStore.getState().load();

    const state = useSettingsStore.getState();
    expect(state.status).toBe("error");
    expect(state.error).toBe("db locked");
    expect(state.settings).toEqual(DEFAULT_SETTINGS);
  });

  it("applies an update and persists the whole object", async () => {
    getSettings.mockResolvedValue(DEFAULT_SETTINGS);
    await useSettingsStore.getState().load();
    updateSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, theme: "light" });

    await useSettingsStore.getState().update({ theme: "light" });

    expect(updateSettings).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, theme: "light" });
    expect(useSettingsStore.getState().settings.theme).toBe("light");
    expect(useSettingsStore.getState().status).toBe("ready");
  });

  it("rolls back when the backend rejects the update", async () => {
    updateSettings.mockRejectedValue("permission denied");

    await useSettingsStore.getState().update({ theme: "dark" });

    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
    expect(useSettingsStore.getState().error).toBe("permission denied");
  });
});

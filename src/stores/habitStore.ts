import { create } from "zustand";
import { api, isTauriRuntime } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { toIsoDate } from "../lib/taskViews";
import type { Habit, HabitWithStats } from "../lib/types";

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

interface HabitState {
  items: HabitWithStats[];
  loading: boolean;
  error: string | null;
  includeArchived: boolean;
  runtimeAvailable: boolean;

  setIncludeArchived: (value: boolean) => void;
  loadAll: () => Promise<void>;
  createHabit: (input: {
    name: string;
    description?: string;
    color?: string;
    frequency?: string;
    targetPerPeriod?: number;
    unit?: string;
  }) => Promise<void>;
  updateHabit: (habit: Habit) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  logHabit: (habitId: string, dateIso: string, count: number) => Promise<void>;
}

export const useHabitStore = create<HabitState>((set, get) => ({
  items: [],
  loading: false,
  error: null,
  includeArchived: false,
  runtimeAvailable: isTauriRuntime(),

  setIncludeArchived: (value) => {
    set({ includeArchived: value });
    void get().loadAll();
  },

  loadAll: async () => {
    if (!isTauriRuntime()) {
      set({ runtimeAvailable: false, loading: false });
      return;
    }
    set({ loading: true, error: null, runtimeAvailable: true });
    try {
      const items = await api.listHabits(getTodayIso(), get().includeArchived);
      set({ items, loading: false });
    } catch (err) {
      set({ error: errorMessage(err), loading: false });
    }
  },

  createHabit: async (input) => {
    await api.createHabit(input);
    await get().loadAll();
  },

  updateHabit: async (habit) => {
    await api.updateHabit(habit);
    await get().loadAll();
  },

  deleteHabit: async (id) => {
    await api.deleteHabit(id);
    set((s) => ({ items: s.items.filter((i) => i.habit.id !== id) }));
  },

  logHabit: async (habitId, dateIso, count) => {
    await api.logHabit(habitId, dateIso, Math.max(0, count));
    await get().loadAll();
  },
}));

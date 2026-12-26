import { create } from "zustand";
import { api, isTauriRuntime } from "../lib/api";
import { errorMessage } from "../lib/errors";
import type { ScheduleBlock } from "../lib/types";

interface ScheduleState {
  blocks: ScheduleBlock[];
  loading: boolean;
  error: string | null;
  runtimeAvailable: boolean;

  loadAll: () => Promise<void>;
  createBlock: (input: {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    title: string;
    topic?: string;
    blockType?: string;
    color?: string;
    location?: string;
  }) => Promise<void>;
  updateBlock: (input: Omit<ScheduleBlock, "createdAt">) => Promise<void>;
  deleteBlock: (id: string) => Promise<void>;
}

export const useScheduleStore = create<ScheduleState>((set, get) => ({
  blocks: [],
  loading: false,
  error: null,
  runtimeAvailable: isTauriRuntime(),

  loadAll: async () => {
    if (!isTauriRuntime()) {
      set({ runtimeAvailable: false, loading: false });
      return;
    }
    set({ loading: true, error: null, runtimeAvailable: true });
    try {
      const blocks = await api.listScheduleBlocks();
      set({ blocks, loading: false });
    } catch (err) {
      set({ error: errorMessage(err), loading: false });
    }
  },

  createBlock: async (input) => {
    await api.createScheduleBlock(input);
    await get().loadAll();
  },

  updateBlock: async (input) => {
    await api.updateScheduleBlock(input);
    await get().loadAll();
  },

  deleteBlock: async (id) => {
    await api.deleteScheduleBlock(id);
    set((s) => ({ blocks: s.blocks.filter((b) => b.id !== id) }));
  },
}));

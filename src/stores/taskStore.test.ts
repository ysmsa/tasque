import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category, Tag, Task } from "../lib/types";

const mockApi = vi.hoisted(() => ({
  isTauriRuntime: vi.fn(() => true),
  listTasks: vi.fn(),
  listCategories: vi.fn(),
  listTags: vi.fn(),
  listAllTaskTags: vi.fn(),
  listAllReminders: vi.fn(),
  listNotificationLog: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
  createTag: vi.fn(),
  tagTask: vi.fn(),
  untagTask: vi.fn(),
}));

vi.mock("../lib/api", () => ({
  isTauriRuntime: mockApi.isTauriRuntime,
  api: mockApi,
}));

import { useTaskStore } from "./taskStore";

const sampleTask: Task = {
  id: "t1",
  title: "Ship Phase 2",
  description: "",
  startDate: null,
  dueDate: "2026-12-23",
  startTime: null,
  endTime: null,
  priority: "high",
  categoryId: null,
  status: "todo",
  estimatedDuration: 30,
  actualDuration: 0,
  attachments: [],
  linkedNoteIds: [],
  createdAt: "2026-12-23T00:00:00Z",
  updatedAt: "2026-12-23T00:00:00Z",
};

describe("taskStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi.isTauriRuntime.mockReturnValue(true);
    useTaskStore.setState({
      tasks: [],
      categories: [],
      tags: [],
      taskTagIdsByTask: {},
      subtasksByTask: {},
      remindersByTask: {},
      allReminders: [],
      recurrenceByTask: {},
      notificationLog: [],
      loading: false,
      error: null,
      includeArchived: false,
      runtimeAvailable: true,
    });
  });

  it("loads tasks, categories, tags and reminders together", async () => {
    const cat: Category = { id: "c1", name: "Work", color: "#4f46e5", createdAt: "" };
    const tag: Tag = { id: "g1", name: "Focus", color: "#0e7490", createdAt: "" };

    mockApi.listTasks.mockResolvedValue({ tasks: [sampleTask] });
    mockApi.listCategories.mockResolvedValue([cat]);
    mockApi.listTags.mockResolvedValue([tag]);
    mockApi.listAllTaskTags.mockResolvedValue({ t1: ["g1"] });
    mockApi.listAllReminders.mockResolvedValue([]);
    mockApi.listNotificationLog.mockResolvedValue([]);

    await useTaskStore.getState().loadAll();

    const state = useTaskStore.getState();
    expect(state.tasks).toHaveLength(1);
    expect(state.categories).toEqual([cat]);
    expect(state.tags).toEqual([tag]);
    expect(state.taskTagIdsByTask.t1).toEqual(["g1"]);
  });

  it("toggles a tag on and off for a task", async () => {
    mockApi.tagTask.mockResolvedValue(undefined);
    mockApi.untagTask.mockResolvedValue(undefined);

    await useTaskStore.getState().toggleTaskTag("t1", "g1");
    expect(useTaskStore.getState().taskTagIdsByTask.t1).toEqual(["g1"]);
    expect(mockApi.tagTask).toHaveBeenCalledWith("t1", "g1");

    await useTaskStore.getState().toggleTaskTag("t1", "g1");
    expect(useTaskStore.getState().taskTagIdsByTask.t1).toEqual([]);
    expect(mockApi.untagTask).toHaveBeenCalledWith("t1", "g1");
  });
});

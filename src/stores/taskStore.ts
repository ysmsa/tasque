import { create } from "zustand";
import { api, isTauriRuntime } from "../lib/api";
import { errorMessage } from "../lib/errors";
import type {
  Category,
  CreateRecurrenceRuleInput,
  CreateReminderInput,
  CreateTaskInput,
  NotificationLogEntry,
  RecurrenceRule,
  Reminder,
  Subtask,
  Tag,
  Task,
  TaskStatus,
  UpdateTaskInput,
} from "../lib/types";

interface TaskState {
  tasks: Task[];
  categories: Category[];
  tags: Tag[];
  taskTagIdsByTask: Record<string, string[]>;
  subtasksByTask: Record<string, Subtask[]>;
  remindersByTask: Record<string, Reminder[]>;
  allReminders: Reminder[];
  recurrenceByTask: Record<string, RecurrenceRule[]>;
  notificationLog: NotificationLogEntry[];
  loading: boolean;
  error: string | null;
  includeArchived: boolean;
  runtimeAvailable: boolean;

  setIncludeArchived: (value: boolean) => void;
  loadAll: () => Promise<void>;
  createTask: (input: Omit<CreateTaskInput, "id"> & { id?: string }) => Promise<Task>;
  updateTask: (input: UpdateTaskInput) => Promise<Task>;
  setTaskStatus: (id: string, status: TaskStatus) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  createCategory: (name: string, color?: string) => Promise<Category>;
  deleteCategory: (id: string) => Promise<void>;

  createTag: (name: string, color?: string) => Promise<Tag>;
  deleteTag: (id: string) => Promise<void>;
  toggleTaskTag: (taskId: string, tagId: string) => Promise<void>;

  loadTaskDetails: (taskId: string) => Promise<void>;
  loadSubtasks: (taskId: string) => Promise<Subtask[]>;
  addSubtask: (taskId: string, title: string) => Promise<Subtask>;
  toggleSubtask: (taskId: string, subtaskId: string, completed: boolean) => Promise<void>;
  deleteSubtask: (taskId: string, subtaskId: string) => Promise<void>;

  addReminder: (input: CreateReminderInput) => Promise<Reminder>;
  deleteReminder: (taskId: string, reminderId: string) => Promise<void>;
  snoozeReminder: (reminderId: string, minutes: number) => Promise<void>;
  dismissReminder: (reminderId: string) => Promise<void>;
  loadNotificationLog: () => Promise<void>;
  clearNotificationLog: () => Promise<void>;

  saveRecurrenceRule: (
    taskId: string,
    input: Omit<CreateRecurrenceRuleInput, "taskId">,
    existingRuleId?: string,
  ) => Promise<void>;
  deleteRecurrenceRule: (taskId: string, ruleId: string) => Promise<void>;
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const useTaskStore = create<TaskState>((set, get) => ({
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
      const [taskRes, categories, tags, taskTagIdsByTask, allReminders, notificationLog] =
        await Promise.all([
          api.listTasks(get().includeArchived),
          api.listCategories(),
          api.listTags(),
          api.listAllTaskTags(),
          api.listAllReminders(),
          api.listNotificationLog(50),
        ]);
      set({
        tasks: taskRes.tasks,
        categories,
        tags,
        taskTagIdsByTask,
        allReminders,
        notificationLog,
        loading: false,
      });
    } catch (err) {
      set({ error: errorMessage(err), loading: false });
    }
  },

  createTask: async (input) => {
    const task = await api.createTask({
      ...input,
      id: input.id ?? generateId(),
    });
    set((state) => ({ tasks: [task, ...state.tasks] }));
    return task;
  },

  updateTask: async (input) => {
    const prev = get().tasks.find((t) => t.id === input.id);
    const updated = await api.updateTask(input);
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === updated.id ? updated : t)),
    }));
    // Reload when completing a task so any newly spawned recurrence appears.
    if (prev && prev.status !== "completed" && updated.status === "completed") {
      void get().loadAll();
    }
    return updated;
  },

  setTaskStatus: async (id, status) => {
    await get().updateTask({ id, status });
  },

  deleteTask: async (id) => {
    await api.deleteTask(id);
    set((state) => {
      const nextSubtasks = { ...state.subtasksByTask };
      const nextTags = { ...state.taskTagIdsByTask };
      const nextRems = { ...state.remindersByTask };
      const nextRecs = { ...state.recurrenceByTask };
      delete nextSubtasks[id];
      delete nextTags[id];
      delete nextRems[id];
      delete nextRecs[id];
      return {
        tasks: state.tasks.filter((t) => t.id !== id),
        subtasksByTask: nextSubtasks,
        taskTagIdsByTask: nextTags,
        remindersByTask: nextRems,
        recurrenceByTask: nextRecs,
        allReminders: state.allReminders.filter((r) => r.taskId !== id),
      };
    });
  },

  createCategory: async (name, color = "#4f46e5") => {
    const category = await api.createCategory({ name, color });
    set((state) => ({ categories: [...state.categories, category] }));
    return category;
  },

  deleteCategory: async (id) => {
    await api.deleteCategory(id);
    set((state) => ({
      categories: state.categories.filter((c) => c.id !== id),
      tasks: state.tasks.map((t) => (t.categoryId === id ? { ...t, categoryId: null } : t)),
    }));
  },

  createTag: async (name, color = "#0e7490") => {
    const tag = await api.createTag({ name, color });
    set((state) => ({ tags: [...state.tags, tag] }));
    return tag;
  },

  deleteTag: async (id) => {
    await api.deleteTag(id);
    set((state) => {
      const nextMap: Record<string, string[]> = {};
      for (const [taskId, ids] of Object.entries(state.taskTagIdsByTask)) {
        nextMap[taskId] = ids.filter((tid) => tid !== id);
      }
      return {
        tags: state.tags.filter((t) => t.id !== id),
        taskTagIdsByTask: nextMap,
      };
    });
  },

  toggleTaskTag: async (taskId, tagId) => {
    const current = get().taskTagIdsByTask[taskId] ?? [];
    const hasTag = current.includes(tagId);
    if (hasTag) {
      await api.untagTask(taskId, tagId);
      set((state) => ({
        taskTagIdsByTask: {
          ...state.taskTagIdsByTask,
          [taskId]: (state.taskTagIdsByTask[taskId] ?? []).filter((id) => id !== tagId),
        },
      }));
    } else {
      await api.tagTask(taskId, tagId);
      set((state) => ({
        taskTagIdsByTask: {
          ...state.taskTagIdsByTask,
          [taskId]: [...(state.taskTagIdsByTask[taskId] ?? []), tagId],
        },
      }));
    }
  },

  loadTaskDetails: async (taskId) => {
    const [subtasks, reminders, rules, tagIds] = await Promise.all([
      api.listSubtasks(taskId),
      api.listReminders(taskId),
      api.listRecurrenceRules(taskId),
      api.listTaskTagIds(taskId),
    ]);
    set((state) => ({
      subtasksByTask: { ...state.subtasksByTask, [taskId]: subtasks },
      remindersByTask: { ...state.remindersByTask, [taskId]: reminders },
      recurrenceByTask: { ...state.recurrenceByTask, [taskId]: rules },
      taskTagIdsByTask: { ...state.taskTagIdsByTask, [taskId]: tagIds },
    }));
  },

  loadSubtasks: async (taskId) => {
    const subtasks = await api.listSubtasks(taskId);
    set((state) => ({
      subtasksByTask: { ...state.subtasksByTask, [taskId]: subtasks },
    }));
    return subtasks;
  },

  addSubtask: async (taskId, title) => {
    const existing = get().subtasksByTask[taskId] ?? [];
    const subtask = await api.createSubtask({
      taskId,
      title,
      orderIndex: existing.length,
    });
    set((state) => ({
      subtasksByTask: {
        ...state.subtasksByTask,
        [taskId]: [...(state.subtasksByTask[taskId] ?? []), subtask],
      },
    }));
    return subtask;
  },

  toggleSubtask: async (taskId, subtaskId, completed) => {
    await api.toggleSubtask(subtaskId, completed);
    set((state) => ({
      subtasksByTask: {
        ...state.subtasksByTask,
        [taskId]: (state.subtasksByTask[taskId] ?? []).map((s) =>
          s.id === subtaskId ? { ...s, completed } : s,
        ),
      },
    }));
  },

  deleteSubtask: async (taskId, subtaskId) => {
    await api.deleteSubtask(subtaskId);
    set((state) => ({
      subtasksByTask: {
        ...state.subtasksByTask,
        [taskId]: (state.subtasksByTask[taskId] ?? []).filter((s) => s.id !== subtaskId),
      },
    }));
  },

  addReminder: async (input) => {
    const reminder = await api.createReminder(input);
    set((state) => ({
      remindersByTask: {
        ...state.remindersByTask,
        [input.taskId]: [...(state.remindersByTask[input.taskId] ?? []), reminder],
      },
      allReminders: [...state.allReminders, reminder],
    }));
    return reminder;
  },

  deleteReminder: async (taskId, reminderId) => {
    await api.deleteReminder(reminderId);
    set((state) => ({
      remindersByTask: {
        ...state.remindersByTask,
        [taskId]: (state.remindersByTask[taskId] ?? []).filter((r) => r.id !== reminderId),
      },
      allReminders: state.allReminders.filter((r) => r.id !== reminderId),
    }));
  },

  snoozeReminder: async (reminderId, minutes) => {
    await api.snoozeReminder(reminderId, minutes);
    const [allReminders, notificationLog] = await Promise.all([
      api.listAllReminders(),
      api.listNotificationLog(50),
    ]);
    set({ allReminders, notificationLog });
  },

  dismissReminder: async (reminderId) => {
    await api.dismissReminder(reminderId);
    const allReminders = await api.listAllReminders();
    set({ allReminders });
  },

  loadNotificationLog: async () => {
    const notificationLog = await api.listNotificationLog(50);
    set({ notificationLog });
  },

  clearNotificationLog: async () => {
    await api.clearNotificationLog();
    set({ notificationLog: [] });
  },

  saveRecurrenceRule: async (taskId, input, existingRuleId) => {
    if (existingRuleId) {
      await api.updateRecurrenceRule({
        id: existingRuleId,
        taskId,
        frequency: input.frequency ?? "daily",
        interval: input.interval ?? 1,
        daysOfWeek: input.daysOfWeek ?? [],
        endDate: input.endDate ?? null,
        repeatUntilDone: input.repeatUntilDone ?? false,
      });
    } else {
      await api.createRecurrenceRule({ ...input, taskId });
    }
    const rules = await api.listRecurrenceRules(taskId);
    set((state) => ({
      recurrenceByTask: { ...state.recurrenceByTask, [taskId]: rules },
    }));
  },

  deleteRecurrenceRule: async (taskId, ruleId) => {
    await api.deleteRecurrenceRule(ruleId);
    set((state) => ({
      recurrenceByTask: {
        ...state.recurrenceByTask,
        [taskId]: (state.recurrenceByTask[taskId] ?? []).filter((r) => r.id !== ruleId),
      },
    }));
  },
}));

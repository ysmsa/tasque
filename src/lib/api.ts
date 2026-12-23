import { invoke } from "@tauri-apps/api/core";
import type {
  AppInfo,
  AppSettings,
  Category,
  CreateCategoryInput,
  CreateRecurrenceRuleInput,
  CreateReminderInput,
  CreateSubtaskInput,
  CreateTagInput,
  CreateTaskInput,
  NotificationLogEntry,
  RecurrenceRule,
  Reminder,
  Subtask,
  Tag,
  Task,
  UpdateTaskInput,
} from "./types";

/** True when the UI runs inside the Tauri WebView (as opposed to a plain browser). */
export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauriRuntime()) {
    throw new Error("Tauri runtime is not available");
  }
  return invoke<T>(command, args);
}

/** Typed wrappers around the Rust commands — the only place that knows command names. */
export const api = {
  getAppInfo: () => call<AppInfo>("get_app_info"),
  getSettings: () => call<AppSettings>("get_settings"),
  updateSettings: (settings: AppSettings) =>
    call<AppSettings>("update_settings", { settings }),

  /*──────────────────────────── Tasks ────────────────────────────*/
  createTask: (input: CreateTaskInput) => call<Task>("create_task", { input }),
  getTask: (id: string) => call<Task | null>("get_task_command", { id }),
  listTasks: (includeArchived = false) =>
    call<{ tasks: Task[] }>("list_tasks_command", { includeArchived }),
  updateTask: (input: UpdateTaskInput) => call<Task>("update_task_command", { input }),
  deleteTask: (id: string) => call<void>("delete_task_command", { id }),

  /*──────────────────────────── Subtasks ────────────────────────────*/
  createSubtask: (input: CreateSubtaskInput) => call<Subtask>("create_subtask", { input }),
  listSubtasks: (taskId: string) => call<Subtask[]>("list_subtasks_command", { taskId }),
  toggleSubtask: (id: string, completed: boolean) =>
    call<void>("toggle_subtask_command", { id, completed }),
  updateSubtask: (id: string, title: string, completed: boolean, orderIndex: number) =>
    call<void>("update_subtask_command", { id, title, completed, orderIndex }),
  deleteSubtask: (id: string) => call<void>("delete_subtask_command", { id }),

  /*──────────────────────────── Categories ────────────────────────────*/
  createCategory: (input: CreateCategoryInput) => call<Category>("create_category", { input }),
  listCategories: () => call<Category[]>("list_categories_command", {}),
  updateCategory: (id: string, name: string, color: string) =>
    call<void>("update_category_command", { id, name, color }),
  deleteCategory: (id: string) => call<void>("delete_category_command", { id }),

  /*──────────────────────────── Tags ────────────────────────────*/
  createTag: (input: CreateTagInput) => call<Tag>("create_tag", { input }),
  listTags: () => call<Tag[]>("list_tags_command", {}),
  updateTag: (id: string, name: string, color: string) =>
    call<void>("update_tag_command", { id, name, color }),
  deleteTag: (id: string) => call<void>("delete_tag_command", { id }),
  tagTask: (taskId: string, tagId: string) =>
    call<void>("tag_task_command", { taskId, tagId }),
  untagTask: (taskId: string, tagId: string) =>
    call<void>("untag_task_command", { taskId, tagId }),
  listTaskTagIds: (taskId: string) =>
    call<string[]>("list_task_tag_ids_command", { taskId }),
  listAllTaskTags: () =>
    call<Record<string, string[]>>("list_all_task_tags_command", {}),

  /*──────────────────────────── Reminders & Logs ────────────────────────────*/
  createReminder: (input: CreateReminderInput) => call<Reminder>("create_reminder", { input }),
  listReminders: (taskId: string) => call<Reminder[]>("list_reminders_command", { taskId }),
  listAllReminders: () => call<Reminder[]>("list_all_reminders_command", {}),
  deleteReminder: (id: string) => call<void>("delete_reminder_command", { id }),
  snoozeReminder: (id: string, minutes: number) =>
    call<void>("snooze_reminder_command", { id, minutes }),
  dismissReminder: (id: string) => call<void>("dismiss_reminder_command", { id }),
  listNotificationLog: (limit = 50) =>
    call<NotificationLogEntry[]>("list_notification_log_command", { limit }),
  clearNotificationLog: () => call<void>("clear_notification_log_command", {}),

  /*──────────────────────────── Recurrence rules ────────────────────────────*/
  createRecurrenceRule: (input: CreateRecurrenceRuleInput) =>
    call<RecurrenceRule>("create_recurrence_rule", { input }),
  listRecurrenceRules: (taskId: string) =>
    call<RecurrenceRule[]>("list_recurrence_rules_command", { taskId }),
  updateRecurrenceRule: (input: {
    id: string;
    taskId: string;
    frequency: string;
    interval: number;
    daysOfWeek: number[];
    endDate: string | null;
    repeatUntilDone: boolean;
  }) => call<void>("update_recurrence_rule_command", { input }),
  deleteRecurrenceRule: (id: string) => call<void>("delete_recurrence_rule_command", { id }),
};

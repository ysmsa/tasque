export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type Language = "tr" | "en";

/** Mirrors `AppSettings` in `src-tauri/src/settings.rs` (camelCase on the wire). */
export interface AppSettings {
  theme: ThemeMode;
  language: Language;
  sidebarCollapsed: boolean;
  minimizeToTray: boolean;
  hiddenModules: string[];
}

/** Mirrors `AppInfo` in `src-tauri/src/commands/app.rs`. */
export interface AppInfo {
  appVersion: string;
  schemaVersion: number;
  dbPath: string;
  dbSizeBytes: number;
  os: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "system",
  language: "tr",
  sidebarCollapsed: false,
  minimizeToTray: true,
  hiddenModules: [],
};

/*──────────────────────────── Phase 2: Task Management ────────────────────────*/

export type TaskPriority = "low" | "medium" | "high" | "critical";
export type TaskStatus = "todo" | "in_progress" | "completed" | "archived";
export type RecurrenceFrequency =
  | "daily"
  | "weekly"
  | "monthly"
  | "yearly"
  | "minute"
  | "hour";
export type ReminderTriggerType =
  | "datetime"
  | "interval"
  | "app_start"
  | "app_open"
  | "app_close"
  | "task_done";
export type ReminderStatus = "pending" | "fired" | "snoozed" | "dismissed";
export type ReminderChannel = "toast" | "modal" | "sound" | "fullscreen";

export interface Task {
  id: string;
  title: string;
  description: string;
  startDate: string | null;
  dueDate: string | null;
  startTime: string | null;
  endTime: string | null;
  priority: TaskPriority;
  categoryId: string | null;
  status: TaskStatus;
  estimatedDuration: number;
  actualDuration: number;
  attachments: string[];
  linkedNoteIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  orderIndex: number;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Reminder {
  id: string;
  taskId: string;
  triggerType: ReminderTriggerType;
  triggerTime: string;
  snoozeUntil: string | null;
  status: ReminderStatus;
  channel: ReminderChannel;
  repeatIntervalMinutes: number;
  lastFiredAt: string | null;
  createdAt: string;
}

export interface NotificationLogEntry {
  id: string;
  reminderId: string | null;
  taskId: string | null;
  title: string;
  body: string;
  firedAt: string;
  action: string;
}

export interface ReminderFiredPayload {
  reminderId: string;
  taskId: string;
  title: string;
  body: string;
  channel: ReminderChannel;
  firedAt: string;
}

export interface RecurrenceRule {
  id: string;
  taskId: string;
  frequency: RecurrenceFrequency;
  interval: number;
  daysOfWeek: number[];
  endDate: string | null;
  repeatUntilDone: boolean;
  createdAt: string;
}

export interface CreateTaskInput {
  id: string;
  title: string;
  description?: string;
  startDate?: string | null;
  dueDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  priority?: TaskPriority;
  categoryId?: string | null;
  status?: TaskStatus;
  estimatedDuration?: number;
  actualDuration?: number;
  attachments?: string[];
  linkedNoteIds?: string[];
}

export interface UpdateTaskInput {
  id: string;
  title?: string;
  description?: string;
  startDate?: string | null;
  dueDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  priority?: TaskPriority;
  categoryId?: string | null;
  status?: TaskStatus;
  estimatedDuration?: number;
  actualDuration?: number;
  attachments?: string[];
  linkedNoteIds?: string[];
}

export interface CreateSubtaskInput {
  id?: string;
  taskId: string;
  title: string;
  completed?: boolean;
  orderIndex?: number;
}

export interface CreateCategoryInput {
  id?: string;
  name: string;
  color?: string;
}

export interface CreateTagInput {
  id?: string;
  name: string;
  color?: string;
}

export interface CreateReminderInput {
  id?: string;
  taskId: string;
  triggerType?: ReminderTriggerType;
  triggerTime: string;
  snoozeUntil?: string | null;
  channel?: ReminderChannel;
  repeatIntervalMinutes?: number;
}

export interface CreateRecurrenceRuleInput {
  id?: string;
  taskId: string;
  frequency?: RecurrenceFrequency;
  interval?: number;
  daysOfWeek?: number[];
  endDate?: string | null;
  repeatUntilDone?: boolean;
}

export const DEFAULT_PRIORITY: TaskPriority = "medium";
export const DEFAULT_STATUS: TaskStatus = "todo";

/*──────────────────────────── Phase 3: Notes & Habits ────────────────────────*/

export interface NoteFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
}

export interface Note {
  id: string;
  folderId: string | null;
  title: string;
  content: string;
  tags: string[];
  isDaily: boolean;
  dailyDate: string | null;
  attachments: string[];
  linkedTaskIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NoteSummary {
  id: string;
  title: string;
}

export type HabitFrequency = "daily" | "weekly";

export interface Habit {
  id: string;
  name: string;
  description: string;
  color: string;
  frequency: HabitFrequency;
  targetPerPeriod: number;
  unit: string;
  archived: boolean;
  createdAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  logDate: string;
  count: number;
  note: string;
  createdAt: string;
}

export interface HabitWithStats {
  habit: Habit;
  todayCount: number;
  currentStreak: number;
  bestStreak: number;
  logs: HabitLog[];
}

export type ScheduleBlockType = "study" | "work" | "focus" | "break" | "other";

export interface ScheduleBlock {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  title: string;
  topic: string;
  blockType: ScheduleBlockType;
  color: string;
  location: string;
  createdAt: string;
}

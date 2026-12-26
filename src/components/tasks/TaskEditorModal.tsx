import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Bell, Repeat, Trash2, X } from "lucide-react";
import { errorMessage } from "../../lib/errors";
import type {
  RecurrenceFrequency,
  ReminderChannel,
  ReminderTriggerType,
  Task,
  TaskPriority,
  TaskStatus,
} from "../../lib/types";
import { useTaskStore } from "../../stores/taskStore";
import { useNoteStore } from "../../stores/noteStore";

const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "completed", "archived"];
const PRIORITY_ORDER: TaskPriority[] = ["low", "medium", "high", "critical"];
const FREQUENCIES: RecurrenceFrequency[] = [
  "minute",
  "hour",
  "daily",
  "weekly",
  "monthly",
  "yearly",
];
const TRIGGER_TYPES: ReminderTriggerType[] = [
  "datetime",
  "interval",
  "app_start",
  "task_done",
];
const CHANNELS: ReminderChannel[] = ["toast", "modal", "sound", "fullscreen"];

type EditorTab = "general" | "schedule" | "subtasks" | "recurrence" | "reminders";

interface TaskFormState {
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  startDate: string;
  dueDate: string;
  startTime: string;
  endTime: string;
  categoryId: string;
  estimatedDuration: string;
  actualDuration: string;
  linkedNoteIds: string[];
}

function initialForm(task: Task | null, defaultDueDate?: string): TaskFormState {
  if (!task) {
    return {
      title: "",
      description: "",
      priority: "medium",
      status: "todo",
      startDate: "",
      dueDate: defaultDueDate ?? "",
      startTime: "",
      endTime: "",
      categoryId: "",
      estimatedDuration: "0",
      actualDuration: "0",
      linkedNoteIds: [],
    };
  }
  return {
    title: task.title,
    description: task.description,
    priority: task.priority,
    status: task.status,
    startDate: task.startDate ?? "",
    dueDate: task.dueDate ?? "",
    startTime: task.startTime ?? "",
    endTime: task.endTime ?? "",
    categoryId: task.categoryId ?? "",
    estimatedDuration: String(task.estimatedDuration ?? 0),
    actualDuration: String(task.actualDuration ?? 0),
    linkedNoteIds: task.linkedNoteIds ?? [],
  };
}

export function TaskEditorModal({
  open,
  task,
  defaultDueDate,
  onClose,
}: {
  open: boolean;
  task: Task | null;
  defaultDueDate?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const {
    categories,
    tags,
    taskTagIdsByTask,
    subtasksByTask,
    remindersByTask,
    recurrenceByTask,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskTag,
    loadTaskDetails,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    addReminder,
    deleteReminder,
    saveRecurrenceRule,
    deleteRecurrenceRule,
  } = useTaskStore();
  const { notes, loadAll: loadNotes } = useNoteStore();

  const [tab, setTab] = useState<EditorTab>("general");
  const [form, setForm] = useState<TaskFormState>(() => initialForm(task, defaultDueDate));
  const [formError, setFormError] = useState<string | null>(null);

  const [subtaskTitle, setSubtaskTitle] = useState("");

  // Recurrence form state
  const existingRule = task ? (recurrenceByTask[task.id] ?? [])[0] : undefined;
  const [recFreq, setRecFreq] = useState<RecurrenceFrequency>("daily");
  const [recInterval, setRecInterval] = useState("1");
  const [recDays, setRecDays] = useState<number[]>([]);
  const [recEndDate, setRecEndDate] = useState("");
  const [recRepeatUntilDone, setRecRepeatUntilDone] = useState(false);

  // Reminder form state
  const [remTrigger, setRemTrigger] = useState<ReminderTriggerType>("datetime");
  const [remTime, setRemTime] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    return d.toISOString().slice(0, 16);
  });
  const [remChannel, setRemChannel] = useState<ReminderChannel>("toast");
  const [remIntervalMin, setRemIntervalMin] = useState("30");

  useEffect(() => {
    if (!open) return;
    setTab("general");
    setForm(initialForm(task, defaultDueDate));
    setFormError(null);
    setSubtaskTitle("");
    if (task) {
      void loadTaskDetails(task.id);
    }
    void loadNotes();
  }, [open, task, defaultDueDate, loadTaskDetails, loadNotes]);

  useEffect(() => {
    if (!existingRule) {
      setRecFreq("daily");
      setRecInterval("1");
      setRecDays([]);
      setRecEndDate("");
      setRecRepeatUntilDone(false);
    } else {
      setRecFreq(existingRule.frequency);
      setRecInterval(String(existingRule.interval));
      setRecDays(existingRule.daysOfWeek);
      setRecEndDate(existingRule.endDate ?? "");
      setRecRepeatUntilDone(existingRule.repeatUntilDone);
    }
  }, [existingRule]);

  if (!open) return null;

  const weekdays = t("calendar.weekdays", { returnObjects: true }) as string[];
  const taskTags = task ? taskTagIdsByTask[task.id] ?? [] : [];
  const subtasks = task ? subtasksByTask[task.id] ?? [] : [];
  const reminders = task ? remindersByTask[task.id] ?? [] : [];

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) return;
    setFormError(null);

    try {
      const estimatedDuration = Number.parseInt(form.estimatedDuration, 10) || 0;
      const actualDuration = Number.parseInt(form.actualDuration, 10) || 0;

      if (task) {
        await updateTask({
          id: task.id,
          title,
          description: form.description,
          priority: form.priority,
          status: form.status,
          startDate: form.startDate || undefined,
          dueDate: form.dueDate || undefined,
          startTime: form.startTime || undefined,
          endTime: form.endTime || undefined,
          categoryId: form.categoryId || undefined,
          estimatedDuration,
          actualDuration,
          linkedNoteIds: form.linkedNoteIds,
        });
      } else {
        await createTask({
          title,
          description: form.description,
          priority: form.priority,
          status: form.status,
          startDate: form.startDate || null,
          dueDate: form.dueDate || null,
          startTime: form.startTime || null,
          endTime: form.endTime || null,
          categoryId: form.categoryId || null,
          estimatedDuration,
          actualDuration,
          linkedNoteIds: form.linkedNoteIds,
        });
      }
      onClose();
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };

  const handleDeleteTask = async () => {
    if (!task || !window.confirm(t("tasks.deleteConfirm"))) return;
    await deleteTask(task.id);
    onClose();
  };

  const handleAddSubtask = async () => {
    if (!task || !subtaskTitle.trim()) return;
    await addSubtask(task.id, subtaskTitle.trim());
    setSubtaskTitle("");
  };

  const handleSaveRecurrence = async () => {
    if (!task) return;
    await saveRecurrenceRule(
      task.id,
      {
        frequency: recFreq,
        interval: Math.max(1, Number.parseInt(recInterval, 10) || 1),
        daysOfWeek: recFreq === "weekly" ? recDays : [],
        endDate: recEndDate || null,
        repeatUntilDone: recRepeatUntilDone,
      },
      existingRule?.id,
    );
  };

  const handleAddReminder = async () => {
    if (!task) return;
    const isoTime =
      remTrigger === "datetime" || remTrigger === "interval"
        ? new Date(remTime).toISOString()
        : new Date().toISOString();
    await addReminder({
      taskId: task.id,
      triggerType: remTrigger,
      triggerTime: isoTime,
      channel: remChannel,
      repeatIntervalMinutes:
        remTrigger === "interval" ? Math.max(1, Number.parseInt(remIntervalMin, 10) || 30) : 0,
    });
  };

  const toggleWeekday = (isoDay: number) => {
    setRecDays((prev) =>
      prev.includes(isoDay) ? prev.filter((d) => d !== isoDay) : [...prev, isoDay],
    );
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal modal--wide">
        <div className="modal__head">
          <h2>{task ? t("tasks.editTask") : t("tasks.newTask")}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label={t("tasks.cancel")}>
            <X size={18} />
          </button>
        </div>

        <div className="modal__tabs" role="tablist">
          {(["general", "schedule", "subtasks", "recurrence", "reminders"] as EditorTab[]).map(
            (key) => {
              const disabled = !task && key !== "general" && key !== "schedule";
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  disabled={disabled}
                  className={`modal__tab${tab === key ? " modal__tab--active" : ""}`}
                  onClick={() => setTab(key)}
                >
                  {t(`tasks.tab${key.charAt(0).toUpperCase()}${key.slice(1)}`)}
                </button>
              );
            },
          )}
        </div>

        <form className="modal__body" onSubmit={(e) => void handleSaveTask(e)}>
          {formError ? (
            <div className="alert" role="alert">
              <p className="alert__detail">{formError}</p>
            </div>
          ) : null}

          {tab === "general" ? (
            <>
              <label className="field">
                <span>{t("tasks.titleLabel")}</span>
                <input
                  type="text"
                  className="input"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder={t("tasks.titlePlaceholder")}
                />
              </label>

              <label className="field">
                <span>{t("tasks.descriptionLabel")}</span>
                <textarea
                  className="textarea"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder={t("tasks.descriptionPlaceholder")}
                />
              </label>

              <div className="form-grid">
                <label className="field">
                  <span>{t("tasks.priorityLabel")}</span>
                  <select
                    className="select"
                    value={form.priority}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))
                    }
                  >
                    {PRIORITY_ORDER.map((p) => (
                      <option key={p} value={p}>
                        {t(`tasks.priority.${p}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>{t("tasks.statusLabel")}</span>
                  <select
                    className="select"
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as TaskStatus }))
                    }
                  >
                    {STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {t(`tasks.status.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>{t("tasks.categoryLabel")}</span>
                  <select
                    className="select"
                    value={form.categoryId}
                    onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                  >
                    <option value="">{t("tasks.noCategory")}</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {task && tags.length > 0 ? (
                <div className="field">
                  <span>{t("tasks.tagsTitle")}</span>
                  <div className="category-chips">
                    {tags.map((tag) => {
                      const active = taskTags.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          className={`tag-chip${active ? " tag-chip--active" : ""}`}
                          style={{ borderColor: tag.color }}
                          onClick={() => void toggleTaskTag(task.id, tag.id)}
                        >
                          #{tag.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="field">
                <span>{t("tasks.linkedNotesLabel")}</span>
                {notes.length === 0 ? (
                  <p className="muted-text">{t("tasks.noLinkedNotes")}</p>
                ) : (
                  <div className="category-chips">
                    {notes.map((n) => {
                      const active = form.linkedNoteIds.includes(n.id);
                      return (
                        <button
                          key={n.id}
                          type="button"
                          className={`tag-chip${active ? " tag-chip--active" : ""}`}
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              linkedNoteIds: active
                                ? f.linkedNoteIds.filter((id) => id !== n.id)
                                : [...f.linkedNoteIds, n.id],
                            }))
                          }
                        >
                          {n.title}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null}

          {tab === "schedule" ? (
            <div className="form-grid">
              <label className="field">
                <span>{t("tasks.startDateLabel")}</span>
                <input
                  type="date"
                  className="input"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </label>

              <label className="field">
                <span>{t("tasks.dueDateLabel")}</span>
                <input
                  type="date"
                  className="input"
                  value={form.dueDate}
                  onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                />
              </label>

              <label className="field">
                <span>{t("tasks.startTimeLabel")}</span>
                <input
                  type="time"
                  className="input"
                  value={form.startTime}
                  onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                />
              </label>

              <label className="field">
                <span>{t("tasks.endTimeLabel")}</span>
                <input
                  type="time"
                  className="input"
                  value={form.endTime}
                  onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
                />
              </label>

              <label className="field">
                <span>{t("tasks.durationLabel")}</span>
                <input
                  type="number"
                  min={0}
                  className="input"
                  value={form.estimatedDuration}
                  onChange={(e) => setForm((f) => ({ ...f, estimatedDuration: e.target.value }))}
                />
              </label>

              <label className="field">
                <span>{t("tasks.actualDurationLabel")}</span>
                <input
                  type="number"
                  min={0}
                  className="input"
                  value={form.actualDuration}
                  onChange={(e) => setForm((f) => ({ ...f, actualDuration: e.target.value }))}
                />
              </label>
            </div>
          ) : null}

          {tab === "subtasks" && task ? (
            <div className="subtasks-panel">
              <div className="inline-form">
                <input
                  type="text"
                  className="input"
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  placeholder={t("tasks.subtaskPlaceholder")}
                />
                <button type="button" className="button" onClick={() => void handleAddSubtask()}>
                  {t("tasks.addSubtask")}
                </button>
              </div>
              <div className="subtask-list">
                {subtasks.map((sub) => (
                  <div key={sub.id} className="subtask-row">
                    <label className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={sub.completed}
                        onChange={(e) => void toggleSubtask(task.id, sub.id, e.target.checked)}
                      />
                      <span className={sub.completed ? "text-strike" : ""}>{sub.title}</span>
                    </label>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => void deleteSubtask(task.id, sub.id)}
                      aria-label={t("tasks.deleteTask")}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {tab === "recurrence" && task ? (
            <div className="subtasks-panel">
              <div className="form-grid">
                <label className="field">
                  <span>{t("tasks.recurrenceFrequency")}</span>
                  <select
                    className="select"
                    value={recFreq}
                    onChange={(e) => setRecFreq(e.target.value as RecurrenceFrequency)}
                  >
                    {FREQUENCIES.map((freq) => (
                      <option key={freq} value={freq}>
                        {t(`tasks.freq.${freq}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>{t("tasks.recurrenceInterval")}</span>
                  <input
                    type="number"
                    min={1}
                    className="input"
                    value={recInterval}
                    onChange={(e) => setRecInterval(e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>{t("tasks.recurrenceEndDate")}</span>
                  <input
                    type="date"
                    className="input"
                    value={recEndDate}
                    onChange={(e) => setRecEndDate(e.target.value)}
                  />
                </label>
              </div>

              {recFreq === "weekly" ? (
                <div className="weekday-picker">
                  {weekdays.map((label, idx) => {
                    const isoDay = idx + 1;
                    const active = recDays.includes(isoDay);
                    return (
                      <button
                        key={isoDay}
                        type="button"
                        className={`tag-chip${active ? " tag-chip--active" : ""}`}
                        onClick={() => toggleWeekday(isoDay)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <label className="checkbox-inline" style={{ marginTop: "8px" }}>
                <input
                  type="checkbox"
                  checked={recRepeatUntilDone}
                  onChange={(e) => setRecRepeatUntilDone(e.target.checked)}
                />
                {t("tasks.recurrenceRepeatUntilDone")}
              </label>

              <div className="inline-form" style={{ marginTop: "12px" }}>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => void handleSaveRecurrence()}
                >
                  <Repeat size={14} aria-hidden="true" />
                  {t("tasks.saveRecurrence")}
                </button>
                {existingRule ? (
                  <button
                    type="button"
                    className="button button--danger"
                    onClick={() => void deleteRecurrenceRule(task.id, existingRule.id)}
                  >
                    {t("tasks.removeRecurrence")}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {tab === "reminders" && task ? (
            <div className="subtasks-panel">
              <div className="form-grid">
                <label className="field">
                  <span>{t("tasks.reminderTrigger")}</span>
                  <select
                    className="select"
                    value={remTrigger}
                    onChange={(e) => setRemTrigger(e.target.value as ReminderTriggerType)}
                  >
                    {TRIGGER_TYPES.map((tt) => (
                      <option key={tt} value={tt}>
                        {t(`tasks.triggerTypes.${tt}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>{t("tasks.reminderChannel")}</span>
                  <select
                    className="select"
                    value={remChannel}
                    onChange={(e) => setRemChannel(e.target.value as ReminderChannel)}
                  >
                    {CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {t(`tasks.channels.${ch}`)}
                      </option>
                    ))}
                  </select>
                </label>

                {remTrigger === "datetime" || remTrigger === "interval" ? (
                  <label className="field">
                    <span>{t("tasks.reminderTime")}</span>
                    <input
                      type="datetime-local"
                      className="input"
                      value={remTime}
                      onChange={(e) => setRemTime(e.target.value)}
                    />
                  </label>
                ) : null}

                {remTrigger === "interval" ? (
                  <label className="field">
                    <span>{t("tasks.reminderInterval")}</span>
                    <input
                      type="number"
                      min={1}
                      className="input"
                      value={remIntervalMin}
                      onChange={(e) => setRemIntervalMin(e.target.value)}
                    />
                  </label>
                ) : null}
              </div>

              <button
                type="button"
                className="button"
                style={{ marginTop: "8px" }}
                onClick={() => void handleAddReminder()}
              >
                <Bell size={14} aria-hidden="true" />
                {t("tasks.addReminder")}
              </button>

              <div className="subtask-list">
                {reminders.map((rem) => (
                  <div key={rem.id} className="subtask-row">
                    <span>
                      {t(`tasks.triggerTypes.${rem.triggerType}`)} ·{" "}
                      {t(`tasks.channels.${rem.channel}`)} ·{" "}
                      {new Date(rem.triggerTime).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => void deleteReminder(task.id, rem.id)}
                      aria-label={t("tasks.deleteTask")}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="modal__foot">
            {task ? (
              <button
                type="button"
                className="button button--danger"
                onClick={() => void handleDeleteTask()}
              >
                <Trash2 size={14} aria-hidden="true" />
                {t("tasks.deleteTask")}
              </button>
            ) : (
              <span />
            )}
            <div className="modal__foot-right">
              <button type="button" className="button" onClick={onClose}>
                {t("tasks.cancel")}
              </button>
              <button type="submit" className="button button--primary">
                {t("tasks.saveTask")}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

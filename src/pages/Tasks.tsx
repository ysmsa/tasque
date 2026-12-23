import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Circle,
  Columns3,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { TaskEditorModal } from "../components/tasks/TaskEditorModal";
import { Badge, PageHeader, StatCard } from "../components/ui/primitives";
import { groupEisenhower, sortTimelineTasks, toIsoDate } from "../lib/taskViews";
import type { Task, TaskPriority, TaskStatus } from "../lib/types";
import { useTaskStore } from "../stores/taskStore";

type ViewMode = "list" | "kanban" | "matrix" | "timeline";

const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "completed", "archived"];
const PRIORITY_ORDER: TaskPriority[] = ["low", "medium", "high", "critical"];

function priorityTone(priority: TaskPriority) {
  switch (priority) {
    case "critical":
      return "danger" as const;
    case "high":
      return "accent" as const;
    default:
      return "neutral" as const;
  }
}

export function Tasks() {
  const { t } = useTranslation();
  const {
    tasks,
    categories,
    tags,
    taskTagIdsByTask,
    notificationLog,
    loading,
    error,
    includeArchived,
    runtimeAvailable,
    setIncludeArchived,
    loadAll,
    setTaskStatus,
    deleteTask,
    createCategory,
    deleteCategory,
    createTag,
    deleteTag,
    clearNotificationLog,
  } = useTaskStore();

  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newTagName, setNewTagName] = useState("");
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const tagMap = useMemo(() => new Map(tags.map((tg) => [tg.id, tg])), [tags]);

  const todayIso = useMemo(() => {
    const now = new Date();
    return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== "all" && task.status !== statusFilter) return false;
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
      if (categoryFilter !== "all" && (task.categoryId ?? "") !== categoryFilter) return false;
      if (tagFilter !== "all") {
        const ids = taskTagIdsByTask[task.id] ?? [];
        if (!ids.includes(tagFilter)) return false;
      }
      if (q) {
        const hay = `${task.title} ${task.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter, categoryFilter, tagFilter, taskTagIdsByTask]);

  const stats = useMemo(
    () => ({
      total: tasks.length,
      todo: tasks.filter((task) => task.status === "todo").length,
      inProgress: tasks.filter((task) => task.status === "in_progress").length,
      completed: tasks.filter((task) => task.status === "completed").length,
    }),
    [tasks],
  );

  const openCreateModal = () => {
    setEditingTask(null);
    setEditorOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setEditorOpen(true);
  };

  const handleDeleteTask = async (task: Task) => {
    if (!window.confirm(t("tasks.deleteConfirm"))) return;
    await deleteTask(task.id);
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    const name = newCategoryName.trim();
    if (!name) return;
    await createCategory(name);
    setNewCategoryName("");
  };

  const handleAddTag = async (e: FormEvent) => {
    e.preventDefault();
    const name = newTagName.trim();
    if (!name) return;
    await createTag(name);
    setNewTagName("");
  };

  const handleKanbanDrop = (status: TaskStatus, e: DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || draggedTaskId;
    setDraggedTaskId(null);
    if (id) {
      void setTaskStatus(id, status);
    }
  };

  const renderTaskRow = (task: Task) => {
    const category = task.categoryId ? categoryMap.get(task.categoryId) : undefined;
    const taskTags = (taskTagIdsByTask[task.id] ?? [])
      .map((id) => tagMap.get(id))
      .filter((tg): tg is NonNullable<typeof tg> => Boolean(tg));
    const isCompleted = task.status === "completed";

    return (
      <article key={task.id} className={`task-item${isCompleted ? " task-item--done" : ""}`}>
        <button
          type="button"
          className="task-item__check"
          onClick={() => void setTaskStatus(task.id, isCompleted ? "todo" : "completed")}
          aria-label={t(`tasks.status.${isCompleted ? "todo" : "completed"}`)}
        >
          {isCompleted ? <CheckCircle2 size={18} /> : <Circle size={18} />}
        </button>

        <div className="task-item__body" onClick={() => openEditModal(task)}>
          <div className="task-item__title-row">
            <span className="task-item__title">{task.title}</span>
            <Badge tone={priorityTone(task.priority)}>{t(`tasks.priority.${task.priority}`)}</Badge>
            <Badge>{t(`tasks.status.${task.status}`)}</Badge>
            {category ? (
              <span
                className="task-item__category"
                style={{ borderColor: category.color, color: category.color }}
              >
                {category.name}
              </span>
            ) : null}
            {taskTags.map((tg) => (
              <span key={tg.id} className="tag-pill" style={{ borderColor: tg.color }}>
                #{tg.name}
              </span>
            ))}
          </div>
          {task.description ? <p className="task-item__description">{task.description}</p> : null}
          <div className="task-item__meta">
            {task.dueDate ? <span>{task.dueDate}</span> : null}
            {task.startTime ? (
              <span>
                {task.startTime}
                {task.endTime ? ` – ${task.endTime}` : ""}
              </span>
            ) : null}
            {task.estimatedDuration > 0 ? <span>{task.estimatedDuration} min</span> : null}
          </div>
        </div>

        <div className="task-item__actions">
          <button
            type="button"
            className="icon-button"
            onClick={() => openEditModal(task)}
            aria-label={t("tasks.editTask")}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => void handleDeleteTask(task)}
            aria-label={t("tasks.deleteTask")}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </article>
    );
  };

  const kanbanColumns: TaskStatus[] = includeArchived
    ? STATUS_ORDER
    : ["todo", "in_progress", "completed"];

  const matrix = useMemo(() => groupEisenhower(filteredTasks, todayIso), [filteredTasks, todayIso]);
  const timelineTasks = useMemo(() => sortTimelineTasks(filteredTasks), [filteredTasks]);

  return (
    <div className="page">
      <PageHeader
        title={t("tasks.title")}
        description={t("tasks.subtitle")}
        meta={
          <button
            type="button"
            className="button button--primary"
            onClick={openCreateModal}
            disabled={!runtimeAvailable}
          >
            <Plus size={16} aria-hidden="true" />
            {t("tasks.newTask")}
          </button>
        }
      />

      {!runtimeAvailable ? (
        <div className="alert" role="status">
          <TriangleAlert size={18} aria-hidden="true" />
          <div className="alert__body">
            <p className="alert__title">{t("tasks.runtimeRequired")}</p>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="alert" role="alert">
          <TriangleAlert size={18} aria-hidden="true" />
          <div className="alert__body">
            <p className="alert__title">{t("tasks.loadFailed")}</p>
            <p className="alert__detail">{error}</p>
          </div>
        </div>
      ) : null}

      <div className="stat-grid">
        <StatCard label={t("tasks.stats.total")} value={String(stats.total)} />
        <StatCard label={t("tasks.stats.todo")} value={String(stats.todo)} />
        <StatCard label={t("tasks.stats.inProgress")} value={String(stats.inProgress)} />
        <StatCard label={t("tasks.stats.completed")} value={String(stats.completed)} />
      </div>

      <section className="card">
        <div className="tasks-toolbar">
          <div className="tasks-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("tasks.searchPlaceholder")}
              className="input"
            />
          </div>

          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TaskStatus | "all")}
            aria-label={t("tasks.statusLabel")}
          >
            <option value="all">{t("tasks.allStatuses")}</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {t(`tasks.status.${s}`)}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | "all")}
            aria-label={t("tasks.priorityLabel")}
          >
            <option value="all">{t("tasks.allPriorities")}</option>
            {PRIORITY_ORDER.map((p) => (
              <option key={p} value={p}>
                {t(`tasks.priority.${p}`)}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label={t("tasks.categoryLabel")}
          >
            <option value="all">{t("tasks.allCategories")}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            aria-label={t("tasks.tagsTitle")}
          >
            <option value="all">{t("tasks.allTags")}</option>
            {tags.map((tg) => (
              <option key={tg.id} value={tg.id}>
                #{tg.name}
              </option>
            ))}
          </select>

          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            {t("tasks.showArchived")}
          </label>

          <div className="segmented" role="group">
            <button
              type="button"
              className={`segmented__item${viewMode === "list" ? " segmented__item--active" : ""}`}
              onClick={() => setViewMode("list")}
            >
              <List size={14} aria-hidden="true" />
              {t("tasks.viewList")}
            </button>
            <button
              type="button"
              className={`segmented__item${viewMode === "kanban" ? " segmented__item--active" : ""}`}
              onClick={() => setViewMode("kanban")}
            >
              <Columns3 size={14} aria-hidden="true" />
              {t("tasks.viewKanban")}
            </button>
            <button
              type="button"
              className={`segmented__item${viewMode === "matrix" ? " segmented__item--active" : ""}`}
              onClick={() => setViewMode("matrix")}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              {t("tasks.viewMatrix")}
            </button>
            <button
              type="button"
              className={`segmented__item${viewMode === "timeline" ? " segmented__item--active" : ""}`}
              onClick={() => setViewMode("timeline")}
            >
              <CalendarClock size={14} aria-hidden="true" />
              {t("tasks.viewTimeline")}
            </button>
          </div>
        </div>

        <div className="card__body">
          {loading ? (
            <p className="muted-text">{t("common.loading")}</p>
          ) : filteredTasks.length === 0 ? (
            <div className="empty-state">
              <h3>{t("tasks.emptyTitle")}</h3>
              <p>{t("tasks.emptyDescription")}</p>
            </div>
          ) : viewMode === "list" ? (
            <div className="task-list">{filteredTasks.map(renderTaskRow)}</div>
          ) : viewMode === "kanban" ? (
            <div className="kanban-board">
              {kanbanColumns.map((status) => {
                const colTasks = filteredTasks.filter((task) => task.status === status);
                return (
                  <div
                    key={status}
                    className="kanban-col"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleKanbanDrop(status, e)}
                  >
                    <div className="kanban-col__head">
                      <h3>{t(`tasks.status.${status}`)}</h3>
                      <Badge>{String(colTasks.length)}</Badge>
                    </div>
                    <div className="kanban-col__list">
                      {colTasks.map((task) => (
                        <article
                          key={task.id}
                          className="kanban-card"
                          draggable
                          onDragStart={(e) => {
                            setDraggedTaskId(task.id);
                            e.dataTransfer.setData("text/plain", task.id);
                          }}
                          onClick={() => openEditModal(task)}
                        >
                          <div className="kanban-card__title">{task.title}</div>
                          <div className="kanban-card__meta">
                            <Badge tone={priorityTone(task.priority)}>
                              {t(`tasks.priority.${task.priority}`)}
                            </Badge>
                            {task.dueDate ? <span>{task.dueDate}</span> : null}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : viewMode === "matrix" ? (
            <div className="matrix-grid">
              {(
                [
                  ["q1", matrix.q1],
                  ["q2", matrix.q2],
                  ["q3", matrix.q3],
                  ["q4", matrix.q4],
                ] as const
              ).map(([key, items]) => (
                <div key={key} className={`matrix-quadrant matrix-quadrant--${key}`}>
                  <div className="kanban-col__head">
                    <h3>{t(`tasks.matrix.${key}Title`)}</h3>
                    <Badge>{String(items.length)}</Badge>
                  </div>
                  {items.length === 0 ? (
                    <p className="muted-text">{t("tasks.matrix.empty")}</p>
                  ) : (
                    <div className="kanban-col__list">
                      {items.map((task) => (
                        <article
                          key={task.id}
                          className="kanban-card"
                          onClick={() => openEditModal(task)}
                        >
                          <div className="kanban-card__title">{task.title}</div>
                          <div className="kanban-card__meta">
                            <Badge tone={priorityTone(task.priority)}>
                              {t(`tasks.priority.${task.priority}`)}
                            </Badge>
                            {task.dueDate ? <span>{task.dueDate}</span> : null}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="timeline-list">
              {timelineTasks.length === 0 ? (
                <p className="muted-text">{t("tasks.timelineEmpty")}</p>
              ) : (
                timelineTasks.map((task) => (
                  <div key={task.id} className="timeline-row" onClick={() => openEditModal(task)}>
                    <div className="timeline-row__date">
                      <strong>{task.dueDate ?? task.startDate ?? t("tasks.unscheduled")}</strong>
                      {task.startTime ? (
                        <span className="muted-text">
                          {task.startTime}
                          {task.endTime ? `–${task.endTime}` : ""}
                        </span>
                      ) : null}
                    </div>
                    <div className="timeline-row__card">
                      <span>{task.title}</span>
                      <div className="task-item__actions">
                        <Badge tone={priorityTone(task.priority)}>
                          {t(`tasks.priority.${task.priority}`)}
                        </Badge>
                        <Badge>{t(`tasks.status.${task.status}`)}</Badge>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {runtimeAvailable ? (
        <div className="two-col-grid">
          <section className="card">
            <div className="card__head">
              <h2 className="card__title">{t("tasks.categoriesTitle")}</h2>
            </div>
            <div className="card__body">
              <form className="inline-form" onSubmit={(e) => void handleAddCategory(e)}>
                <input
                  type="text"
                  className="input"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder={t("tasks.newCategoryPlaceholder")}
                />
                <button type="submit" className="button">
                  <Plus size={14} aria-hidden="true" />
                  {t("tasks.addCategory")}
                </button>
              </form>
              {categories.length > 0 ? (
                <div className="category-chips">
                  {categories.map((cat) => (
                    <span
                      key={cat.id}
                      className="task-item__category chip-removable"
                      style={{ borderColor: cat.color, color: cat.color }}
                    >
                      {cat.name}
                      <button
                        type="button"
                        className="chip-remove"
                        onClick={() => void deleteCategory(cat.id)}
                        aria-label={t("tasks.deleteTask")}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </section>

          <section className="card">
            <div className="card__head">
              <h2 className="card__title">{t("tasks.tagsTitle")}</h2>
            </div>
            <div className="card__body">
              <form className="inline-form" onSubmit={(e) => void handleAddTag(e)}>
                <input
                  type="text"
                  className="input"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder={t("tasks.newTagPlaceholder")}
                />
                <button type="submit" className="button">
                  <Plus size={14} aria-hidden="true" />
                  {t("tasks.addTag")}
                </button>
              </form>
              {tags.length > 0 ? (
                <div className="category-chips">
                  {tags.map((tg) => (
                    <span
                      key={tg.id}
                      className="tag-pill chip-removable"
                      style={{ borderColor: tg.color }}
                    >
                      #{tg.name}
                      <button
                        type="button"
                        className="chip-remove"
                        onClick={() => void deleteTag(tg.id)}
                        aria-label={t("tasks.deleteTask")}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {runtimeAvailable ? (
        <section className="card">
          <div className="card__head">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Bell size={16} aria-hidden="true" />
              <h2 className="card__title">{t("tasks.notificationHistory")}</h2>
            </div>
            {notificationLog.length > 0 ? (
              <button
                type="button"
                className="button"
                onClick={() => void clearNotificationLog()}
              >
                {t("tasks.clearHistory")}
              </button>
            ) : null}
          </div>
          <div className="card__body">
            {notificationLog.length === 0 ? (
              <p className="muted-text">{t("tasks.noNotifications")}</p>
            ) : (
              <div className="subtask-list">
                {notificationLog.map((entry) => (
                  <div key={entry.id} className="subtask-row">
                    <span>
                      <strong>{entry.title}</strong>
                      {entry.body ? ` — ${entry.body}` : ""}
                    </span>
                    <span className="muted-text">
                      {entry.action} · {new Date(entry.firedAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      <TaskEditorModal
        open={editorOpen}
        task={editingTask}
        onClose={() => {
          setEditorOpen(false);
          setEditingTask(null);
        }}
      />
    </div>
  );
}

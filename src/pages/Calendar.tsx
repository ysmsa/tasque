import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import { TaskEditorModal } from "../components/tasks/TaskEditorModal";
import { Badge, PageHeader, SectionCard } from "../components/ui/primitives";
import { localeTag } from "../lib/format";
import { addDaysIso, getWeekDates, toIsoDate } from "../lib/taskViews";
import type { Task, TaskPriority, TaskStatus } from "../lib/types";
import { useTaskStore } from "../stores/taskStore";

type CalendarView = "month" | "week" | "day";

const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "completed", "archived"];
const PRIORITY_ORDER: TaskPriority[] = ["low", "medium", "high", "critical"];

export function Calendar() {
  const { t, i18n } = useTranslation();
  const { tasks, categories, runtimeAvailable, loadAll, createTask, updateTask } = useTaskStore();

  const today = useMemo(() => new Date(), []);
  const todayIso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());

  const [calView, setCalView] = useState<CalendarView>("month");
  const [viewDate, setViewDate] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [quickTitle, setQuickTitle] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const monthLabel = new Intl.DateTimeFormat(localeTag(i18n.language), {
    month: "long",
    year: "numeric",
  }).format(viewDate);

  const weekdays = t("calendar.weekdays", { returnObjects: true }) as string[];

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (statusFilter !== "all" && task.status !== statusFilter) return false;
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
      if (categoryFilter !== "all" && (task.categoryId ?? "") !== categoryFilter) return false;
      return true;
    });
  }, [tasks, statusFilter, priorityFilter, categoryFilter]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of filteredTasks) {
      if (!task.dueDate) continue;
      const key = task.dueDate.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [filteredTasks]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ date: string | null; day: number | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ date: null, day: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ date: toIsoDate(year, month, day), day });
    }
    return cells;
  }, [year, month]);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const selectedTasks = tasksByDate.get(selectedDate) ?? [];

  const handleQuickAdd = async (e: FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || !runtimeAvailable) return;
    await createTask({ title, dueDate: selectedDate });
    setQuickTitle("");
  };

  const handleDropOnDate = (targetDate: string, e: DragEvent) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain");
    if (taskId) {
      void updateTask({ id: taskId, dueDate: targetDate });
      setSelectedDate(targetDate);
    }
  };

  const stepPeriod = (dir: -1 | 1) => {
    if (calView === "month") {
      setViewDate(new Date(year, month + dir, 1));
    } else if (calView === "week") {
      const next = addDaysIso(selectedDate, dir * 7);
      setSelectedDate(next);
      const [y, m] = next.split("-").map(Number);
      setViewDate(new Date(y, m - 1, 1));
    } else {
      const next = addDaysIso(selectedDate, dir);
      setSelectedDate(next);
      const [y, m] = next.split("-").map(Number);
      setViewDate(new Date(y, m - 1, 1));
    }
  };

  return (
    <div className="page">
      <PageHeader
        title={t("calendar.title")}
        description={t("calendar.subtitle")}
        meta={
          <div className="calendar-nav">
            <div className="segmented" role="group">
              {(["month", "week", "day"] as CalendarView[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`segmented__item${calView === mode ? " segmented__item--active" : ""}`}
                  onClick={() => setCalView(mode)}
                >
                  {t(`calendar.view${mode.charAt(0).toUpperCase()}${mode.slice(1)}`)}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="button"
              onClick={() => stepPeriod(-1)}
              aria-label={t("calendar.prevMonth")}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="calendar-nav__label">
              {calView === "day" ? selectedDate : monthLabel}
            </span>
            <button
              type="button"
              className="button"
              onClick={() => stepPeriod(1)}
              aria-label={t("calendar.nextMonth")}
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelectedDate(todayIso);
              }}
            >
              {t("calendar.today")}
            </button>
          </div>
        }
      />

      {!runtimeAvailable ? (
        <div className="alert" role="status">
          <TriangleAlert size={18} aria-hidden="true" />
          <div className="alert__body">
            <p className="alert__title">{t("calendar.runtimeRequired")}</p>
          </div>
        </div>
      ) : null}

      <div className="tasks-toolbar card" style={{ borderBottom: "none" }}>
        <select
          className="select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | "all")}
        >
          <option value="all">{t("calendar.allStatuses")}</option>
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
        >
          <option value="all">{t("calendar.allPriorities")}</option>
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
        >
          <option value="all">{t("calendar.allCategories")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <span className="muted-text">{t("calendar.dragHint")}</span>
      </div>

      <div className="calendar-layout">
        <section className="card">
          {calView === "month" ? (
            <div className="calendar-grid">
              {weekdays.map((wd) => (
                <div key={wd} className="calendar-weekday">
                  {wd}
                </div>
              ))}
              {calendarCells.map((cell, idx) => {
                if (!cell.date || cell.day === null) {
                  return <div key={`empty-${idx}`} className="calendar-cell calendar-cell--empty" />;
                }
                const dayTasks = tasksByDate.get(cell.date) ?? [];
                const isToday = cell.date === todayIso;
                const isSelected = cell.date === selectedDate;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    className={`calendar-cell${isToday ? " calendar-cell--today" : ""}${
                      isSelected ? " calendar-cell--selected" : ""
                    }`}
                    onClick={() => setSelectedDate(cell.date!)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDropOnDate(cell.date!, e)}
                  >
                    <span className="calendar-cell__day">{cell.day}</span>
                    {dayTasks.length > 0 ? (
                      <span className="calendar-cell__count">{dayTasks.length}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : calView === "week" ? (
            <div className="calendar-week-grid">
              {weekDates.map((iso, idx) => {
                const dayTasks = tasksByDate.get(iso) ?? [];
                const isSelected = iso === selectedDate;
                return (
                  <div
                    key={iso}
                    className={`calendar-week-col${isSelected ? " calendar-cell--selected" : ""}`}
                    onClick={() => setSelectedDate(iso)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDropOnDate(iso, e)}
                  >
                    <div className="calendar-week-col__head">
                      <strong>{weekdays[idx]}</strong>
                      <span className="muted-text">{iso.slice(5)}</span>
                    </div>
                    <div className="kanban-col__list">
                      {dayTasks.map((task) => (
                        <div
                          key={task.id}
                          className="kanban-card"
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingTask(task);
                            setEditorOpen(true);
                          }}
                        >
                          <div className="kanban-card__title">{task.title}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card__body">
              <div className="task-list">
                {selectedTasks.length === 0 ? (
                  <p className="muted-text">{t("calendar.noTasksOnDay")}</p>
                ) : (
                  selectedTasks.map((task) => (
                    <div
                      key={task.id}
                      className="calendar-task-row"
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        setEditingTask(task);
                        setEditorOpen(true);
                      }}
                    >
                      <span>
                        {task.startTime ? `${task.startTime} · ` : ""}
                        {task.title}
                      </span>
                      <Badge>{t(`tasks.status.${task.status}`)}</Badge>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>

        <SectionCard title={t("calendar.selectedDay")} description={selectedDate}>
          {selectedTasks.length === 0 ? (
            <p className="muted-text">{t("calendar.noTasksOnDay")}</p>
          ) : (
            <div className="task-list">
              {selectedTasks.map((task) => (
                <div
                  key={task.id}
                  className="calendar-task-row"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                  onClick={() => {
                    setEditingTask(task);
                    setEditorOpen(true);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <span>{task.title}</span>
                  <Badge>{t(`tasks.status.${task.status}`)}</Badge>
                </div>
              ))}
            </div>
          )}

          {runtimeAvailable ? (
            <form className="inline-form" onSubmit={(e) => void handleQuickAdd(e)}>
              <input
                type="text"
                className="input"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={t("calendar.addForDay")}
              />
              <button type="submit" className="button button--primary">
                <Plus size={14} aria-hidden="true" />
              </button>
            </form>
          ) : null}
        </SectionCard>
      </div>

      <TaskEditorModal
        open={editorOpen}
        task={editingTask}
        defaultDueDate={selectedDate}
        onClose={() => {
          setEditorOpen(false);
          setEditingTask(null);
        }}
      />
    </div>
  );
}

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Clock, ListTodo, MapPin, NotebookPen, Plus, Trash2, TriangleAlert, X } from "lucide-react";
import { Badge, PageHeader, StatCard } from "../components/ui/primitives";
import type { ScheduleBlock, ScheduleBlockType } from "../lib/types";
import { useNoteStore } from "../stores/noteStore";
import { useScheduleStore } from "../stores/scheduleStore";
import { useTaskStore } from "../stores/taskStore";

const BLOCK_TYPES: ScheduleBlockType[] = ["study", "work", "focus", "break", "other"];
const COLORS = ["#4f46e5", "#0e7490", "#15803d", "#b45309", "#b91c1c", "#7c3aed"];

function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if (Number.isNaN(sh) || Number.isNaN(sm) || Number.isNaN(eh) || Number.isNaN(em)) return 0;
  return Math.max(0, eh * 60 + em - (sh * 60 + sm));
}

export function Schedule() {
  const { t } = useTranslation();
  const { blocks, loading, runtimeAvailable, loadAll, createBlock, updateBlock, deleteBlock } =
    useScheduleStore();
  const { tasks, loadAll: loadTasks, createTask } = useTaskStore();
  const { notes, loadAll: loadNotes, createNote } = useNoteStore();
  const [quickCreated, setQuickCreated] = useState(false);

  const [typeFilter, setTypeFilter] = useState<ScheduleBlockType | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleBlock | null>(null);

  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:30");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [blockType, setBlockType] = useState<ScheduleBlockType>("study");
  const [color, setColor] = useState(COLORS[0]);
  const [location, setLocation] = useState("");

  useEffect(() => {
    void loadAll();
    void loadTasks();
    void loadNotes();
  }, [loadAll, loadTasks, loadNotes]);

  const weekdays = t("calendar.weekdays", { returnObjects: true }) as string[];
  const todayIsoWeekday = ((new Date().getDay() + 6) % 7) + 1;

  const filteredBlocks = useMemo(() => {
    if (typeFilter === "all") return blocks;
    return blocks.filter((b) => b.blockType === typeFilter);
  }, [blocks, typeFilter]);

  const stats = useMemo(() => {
    let totalMinutes = 0;
    let todayCount = 0;
    for (const b of filteredBlocks) {
      totalMinutes += minutesBetween(b.startTime, b.endTime);
      if (b.dayOfWeek === todayIsoWeekday) todayCount += 1;
    }
    return {
      hours: (totalMinutes / 60).toFixed(1),
      total: filteredBlocks.length,
      today: todayCount,
    };
  }, [filteredBlocks, todayIsoWeekday]);

  const openCreate = (day = todayIsoWeekday) => {
    setEditing(null);
    setDayOfWeek(day);
    setStartTime("09:00");
    setEndTime("10:30");
    setTitle("");
    setTopic("");
    setBlockType("study");
    setColor(COLORS[0]);
    setLocation("");
    setModalOpen(true);
  };

  const openEdit = (block: ScheduleBlock) => {
    setEditing(block);
    setDayOfWeek(block.dayOfWeek);
    setStartTime(block.startTime);
    setEndTime(block.endTime);
    setTitle(block.title);
    setTopic(block.topic);
    setBlockType(block.blockType);
    setColor(block.color);
    setLocation(block.location);
    setQuickCreated(false);
    setModalOpen(true);
  };

  const relatedItems = useMemo(() => {
    if (!editing) return { tasks: [], notes: [] };
    const needle = editing.title.trim().toLowerCase();
    if (!needle) return { tasks: [], notes: [] };
    return {
      tasks: tasks
        .filter((task) => `${task.title} ${task.description}`.toLowerCase().includes(needle))
        .slice(0, 4),
      notes: notes
        .filter((note) => `${note.title} ${note.content}`.toLowerCase().includes(needle))
        .slice(0, 4),
    };
  }, [editing, tasks, notes]);

  const handleQuickCreateTask = async () => {
    if (!editing) return;
    const taskTitle = editing.topic ? `${editing.title}: ${editing.topic}` : editing.title;
    await createTask({ title: taskTitle, startTime: editing.startTime, endTime: editing.endTime });
    setQuickCreated(true);
  };

  const handleQuickCreateNote = async () => {
    if (!editing) return;
    const noteTitle = editing.topic ? `${editing.title} — ${editing.topic}` : editing.title;
    await createNote({
      title: noteTitle,
      content: `# ${noteTitle}\n\n- **${editing.startTime} – ${editing.endTime}**\n`,
    });
    setQuickCreated(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      await updateBlock({
        id: editing.id,
        dayOfWeek,
        startTime,
        endTime,
        title: title.trim(),
        topic: topic.trim(),
        blockType,
        color,
        location: location.trim(),
      });
    } else {
      await createBlock({
        dayOfWeek,
        startTime,
        endTime,
        title: title.trim(),
        topic: topic.trim(),
        blockType,
        color,
        location: location.trim(),
      });
    }
    setModalOpen(false);
  };

  const handleDelete = async () => {
    if (!editing || !window.confirm(t("schedule.deleteConfirm"))) return;
    await deleteBlock(editing.id);
    setModalOpen(false);
  };

  return (
    <div className="page">
      <PageHeader
        title={t("schedule.title")}
        description={t("schedule.subtitle")}
        meta={
          <div className="calendar-nav">
            <select
              className="select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ScheduleBlockType | "all")}
              aria-label={t("schedule.typeLabel")}
            >
              <option value="all">{t("schedule.allTypes")}</option>
              {BLOCK_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  {t(`schedule.types.${bt}`)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="button button--primary"
              onClick={() => openCreate(todayIsoWeekday)}
              disabled={!runtimeAvailable}
            >
              <Plus size={16} aria-hidden="true" />
              {t("schedule.newBlock")}
            </button>
          </div>
        }
      />

      {!runtimeAvailable ? (
        <div className="alert" role="status">
          <TriangleAlert size={18} aria-hidden="true" />
          <div className="alert__body">
            <p className="alert__title">{t("schedule.runtimeRequired")}</p>
          </div>
        </div>
      ) : null}

      <div className="stat-grid">
        <StatCard label={t("schedule.totalHours")} value={`${stats.hours}h`} />
        <StatCard label={t("schedule.totalBlocks")} value={String(stats.total)} />
        <StatCard label={t("schedule.todayBlocks")} value={String(stats.today)} />
      </div>

      {loading ? (
        <p className="muted-text">{t("common.loading")}</p>
      ) : (
        <section className="schedule-grid">
          {weekdays.map((dayLabel, idx) => {
            const isoDay = idx + 1;
            const isToday = isoDay === todayIsoWeekday;
            const dayBlocks = filteredBlocks.filter((b) => b.dayOfWeek === isoDay);

            return (
              <div
                key={isoDay}
                className={`card schedule-day${isToday ? " schedule-day--today" : ""}`}
              >
                <div className="schedule-day__head">
                  <div className="schedule-day__title">
                    <span>{dayLabel}</span>
                    {isToday ? <Badge tone="accent">{t("calendar.today")}</Badge> : null}
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => openCreate(isoDay)}
                    disabled={!runtimeAvailable}
                    aria-label={t("schedule.newBlock")}
                  >
                    <Plus size={15} />
                  </button>
                </div>

                <div className="schedule-day__list">
                  {dayBlocks.length === 0 ? (
                    <p className="muted-text schedule-day__empty">{t("schedule.emptyDay")}</p>
                  ) : (
                    dayBlocks.map((block) => (
                      <article
                        key={block.id}
                        className="schedule-block"
                        style={{ borderLeftColor: block.color }}
                        onClick={() => openEdit(block)}
                      >
                        <div className="schedule-block__time">
                          <Clock size={12} aria-hidden="true" />
                          <span>
                            {block.startTime} – {block.endTime}
                          </span>
                        </div>
                        <div className="schedule-block__title">{block.title}</div>
                        {block.topic ? (
                          <div className="schedule-block__topic">{block.topic}</div>
                        ) : null}
                        <div className="schedule-block__meta">
                          <Badge>{t(`schedule.types.${block.blockType}`)}</Badge>
                          {block.location ? (
                            <span className="schedule-block__loc">
                              <MapPin size={11} aria-hidden="true" />
                              {block.location}
                            </span>
                          ) : null}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {modalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <div className="modal__head">
              <h2>{editing ? t("schedule.editBlock") : t("schedule.newBlock")}</h2>
              <button
                type="button"
                className="icon-button"
                onClick={() => setModalOpen(false)}
                aria-label={t("schedule.cancel")}
              >
                <X size={18} />
              </button>
            </div>

            <form className="modal__body" onSubmit={(e) => void handleSubmit(e)}>
              <label className="field">
                <span>{t("schedule.titleLabel")}</span>
                <input
                  type="text"
                  className="input"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("schedule.titlePlaceholder")}
                />
              </label>

              <label className="field">
                <span>{t("schedule.topicLabel")}</span>
                <input
                  type="text"
                  className="input"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={t("schedule.topicPlaceholder")}
                />
              </label>

              <div className="form-grid">
                <label className="field">
                  <span>{t("schedule.dayLabel")}</span>
                  <select
                    className="select"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value))}
                  >
                    {weekdays.map((wd, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        {wd}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>{t("schedule.typeLabel")}</span>
                  <select
                    className="select"
                    value={blockType}
                    onChange={(e) => setBlockType(e.target.value as ScheduleBlockType)}
                  >
                    {BLOCK_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {t(`schedule.types.${bt}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>{t("schedule.startTime")}</span>
                  <input
                    type="time"
                    className="input"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>{t("schedule.endTime")}</span>
                  <input
                    type="time"
                    className="input"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </label>
              </div>

              <label className="field">
                <span>{t("schedule.locationLabel")}</span>
                <input
                  type="text"
                  className="input"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t("schedule.locationPlaceholder")}
                />
              </label>

              <div className="field">
                <span>{t("schedule.colorLabel")}</span>
                <div className="category-chips">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`color-dot${color === c ? " color-dot--active" : ""}`}
                      style={{ background: c }}
                      onClick={() => setColor(c)}
                    />
                  ))}
                </div>
              </div>

              {editing ? (
                <div className="subtasks-panel">
                  <div className="kanban-col__head" style={{ marginBottom: "8px" }}>
                    <h3 style={{ margin: 0 }}>{t("schedule.relatedTitle")}</h3>
                    {quickCreated ? <Badge tone="success">{t("schedule.createdNotice")}</Badge> : null}
                  </div>
                  <div className="inline-form" style={{ marginBottom: "8px" }}>
                    <button
                      type="button"
                      className="button"
                      onClick={() => void handleQuickCreateTask()}
                    >
                      <ListTodo size={14} aria-hidden="true" />
                      {t("schedule.createTaskFromBlock")}
                    </button>
                    <button
                      type="button"
                      className="button"
                      onClick={() => void handleQuickCreateNote()}
                    >
                      <NotebookPen size={14} aria-hidden="true" />
                      {t("schedule.createNoteFromBlock")}
                    </button>
                  </div>
                  <div className="category-chips">
                    {relatedItems.tasks.map((task) => (
                      <Badge key={task.id} tone="accent">
                        {task.title}
                      </Badge>
                    ))}
                    {relatedItems.notes.map((note) => (
                      <Badge key={note.id}>{note.title}</Badge>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="modal__foot">
                {editing ? (
                  <button
                    type="button"
                    className="button button--danger"
                    onClick={() => void handleDelete()}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    {t("schedule.delete")}
                  </button>
                ) : (
                  <span />
                )}
                <div className="modal__foot-right">
                  <button type="button" className="button" onClick={() => setModalOpen(false)}>
                    {t("schedule.cancel")}
                  </button>
                  <button type="submit" className="button button--primary">
                    {t("schedule.save")}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

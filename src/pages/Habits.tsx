import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Check, Flame, Plus, Trash2, TriangleAlert, Trophy, X } from "lucide-react";
import { Badge, PageHeader } from "../components/ui/primitives";
import { addDaysIso, toIsoDate } from "../lib/taskViews";
import type { HabitFrequency } from "../lib/types";
import { useHabitStore } from "../stores/habitStore";

const COLORS = ["#4f46e5", "#0e7490", "#15803d", "#b45309", "#b91c1c", "#7c3aed"];

export function Habits() {
  const { t } = useTranslation();
  const { items, loading, runtimeAvailable, loadAll, createHabit, deleteHabit, logHabit } =
    useHabitStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState("1");
  const [unit, setUnit] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [frequency, setFrequency] = useState<HabitFrequency>("daily");

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const todayIso = useMemo(() => {
    const now = new Date();
    return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const last28Days = useMemo(
    () => Array.from({ length: 28 }, (_, i) => addDaysIso(todayIso, i - 27)),
    [todayIso],
  );

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createHabit({
      name: name.trim(),
      description: description.trim(),
      color,
      frequency,
      targetPerPeriod: Math.max(1, Number.parseInt(target, 10) || 1),
      unit: unit.trim(),
    });
    setName("");
    setDescription("");
    setTarget("1");
    setUnit("");
    setModalOpen(false);
  };

  return (
    <div className="page">
      <PageHeader
        title={t("habits.title")}
        description={t("habits.subtitle")}
        meta={
          <button
            type="button"
            className="button button--primary"
            onClick={() => setModalOpen(true)}
            disabled={!runtimeAvailable}
          >
            <Plus size={16} aria-hidden="true" />
            {t("habits.newHabit")}
          </button>
        }
      />

      {!runtimeAvailable ? (
        <div className="alert" role="status">
          <TriangleAlert size={18} aria-hidden="true" />
          <div className="alert__body">
            <p className="alert__title">{t("habits.runtimeRequired")}</p>
          </div>
        </div>
      ) : null}

      {loading ? (
        <p className="muted-text">{t("common.loading")}</p>
      ) : items.length === 0 ? (
        <div className="card empty-state">
          <h3>{t("habits.emptyTitle")}</h3>
          <p>{t("habits.emptyDescription")}</p>
        </div>
      ) : (
        <div className="habits-grid">
          {items.map(({ habit, todayCount, currentStreak, bestStreak, logs }) => {
            const logMap = new Map(logs.map((l) => [l.logDate, l.count]));
            const targetVal = Math.max(1, habit.targetPerPeriod);
            const pct = Math.min(100, Math.round((todayCount / targetVal) * 100));
            const doneToday = todayCount >= targetVal;

            return (
              <article key={habit.id} className="card habit-card">
                <div className="card__head">
                  <div>
                    <h2 className="card__title" style={{ color: habit.color }}>
                      {habit.name}
                    </h2>
                    {habit.description ? (
                      <p className="card__description">{habit.description}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => {
                      if (window.confirm(t("habits.deleteConfirm"))) {
                        void deleteHabit(habit.id);
                      }
                    }}
                    aria-label={t("tasks.deleteTask")}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="card__body">
                  <div className="habit-badges">
                    <Badge tone={doneToday ? "success" : "neutral"}>
                      <Flame size={12} aria-hidden="true" /> {t("habits.currentStreak")}:{" "}
                      {currentStreak} {t("habits.days")}
                    </Badge>
                    <Badge tone="accent">
                      <Trophy size={12} aria-hidden="true" /> {t("habits.bestStreak")}:{" "}
                      {bestStreak} {t("habits.days")}
                    </Badge>
                  </div>

                  <div className="habit-progress">
                    <div className="habit-progress__meta">
                      <span>
                        {t("habits.todayProgress")}:{" "}
                        <strong>
                          {todayCount} / {targetVal}
                        </strong>{" "}
                        {habit.unit}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="habit-progress__bar">
                      <div
                        className="habit-progress__fill"
                        style={{ width: `${pct}%`, background: habit.color }}
                      />
                    </div>
                  </div>

                  <div className="habit-actions">
                    <button
                      type="button"
                      className="button"
                      onClick={() => void logHabit(habit.id, todayIso, Math.max(0, todayCount - 1))}
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      className="button"
                      onClick={() => void logHabit(habit.id, todayIso, todayCount + 1)}
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      className="button button--primary"
                      onClick={() =>
                        void logHabit(habit.id, todayIso, doneToday ? 0 : targetVal)
                      }
                    >
                      <Check size={14} aria-hidden="true" />
                      {t("habits.completeToday")}
                    </button>
                  </div>

                  <div>
                    <span className="muted-text">{t("habits.last28Days")}</span>
                    <div className="habit-heatmap">
                      {last28Days.map((day) => {
                        const c = logMap.get(day) ?? 0;
                        const completed = c >= targetVal;
                        const partial = c > 0 && !completed;
                        return (
                          <button
                            key={day}
                            type="button"
                            title={`${day}: ${c}/${targetVal}`}
                            className={`habit-cell${completed ? " habit-cell--done" : ""}${
                              partial ? " habit-cell--partial" : ""
                            }`}
                            style={
                              completed
                                ? { background: habit.color, borderColor: habit.color }
                                : partial
                                  ? { borderColor: habit.color }
                                  : undefined
                            }
                            onClick={() =>
                              void logHabit(habit.id, day, completed ? 0 : targetVal)
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <div className="modal__head">
              <h2>{t("habits.newHabit")}</h2>
              <button
                type="button"
                className="icon-button"
                onClick={() => setModalOpen(false)}
                aria-label={t("habits.cancel")}
              >
                <X size={18} />
              </button>
            </div>
            <form className="modal__body" onSubmit={(e) => void handleCreate(e)}>
              <label className="field">
                <span>{t("habits.nameLabel")}</span>
                <input
                  type="text"
                  className="input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("habits.namePlaceholder")}
                />
              </label>

              <label className="field">
                <span>{t("habits.descriptionLabel")}</span>
                <input
                  type="text"
                  className="input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              <div className="form-grid">
                <label className="field">
                  <span>{t("habits.frequencyLabel")}</span>
                  <select
                    className="select"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                  >
                    <option value="daily">{t("habits.daily")}</option>
                    <option value="weekly">{t("habits.weekly")}</option>
                  </select>
                </label>

                <label className="field">
                  <span>{t("habits.targetLabel")}</span>
                  <input
                    type="number"
                    min={1}
                    className="input"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>{t("habits.unitLabel")}</span>
                  <input
                    type="text"
                    className="input"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder={t("habits.unitPlaceholder")}
                  />
                </label>
              </div>

              <div className="field">
                <span>{t("habits.colorLabel")}</span>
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

              <div className="modal__foot">
                <button type="button" className="button" onClick={() => setModalOpen(false)}>
                  {t("habits.cancel")}
                </button>
                <button type="submit" className="button button--primary">
                  {t("habits.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

import type { Task } from "./types";

export interface EisenhowerQuadrants {
  /** High/Critical priority AND due today, overdue, or within 2 days. */
  q1: Task[];
  /** High/Critical priority AND due later or no due date. */
  q2: Task[];
  /** Low/Medium priority AND due today, overdue, or within 2 days. */
  q3: Task[];
  /** Low/Medium priority AND due later or no due date. */
  q4: Task[];
}

export function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
}

/** Returns Monday..Sunday ISO dates for the week containing `anchorIso`. */
export function getWeekDates(anchorIso: string): string[] {
  const [y, m, d] = anchorIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekdayMon0 = (dt.getUTCDay() + 6) % 7;
  const monday = addDaysIso(anchorIso, -weekdayMon0);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
}

/** Groups non-archived, non-completed tasks into the 4 Eisenhower quadrants. */
export function groupEisenhower(tasks: Task[], todayIso: string): EisenhowerQuadrants {
  const urgentThreshold = addDaysIso(todayIso, 2);
  const result: EisenhowerQuadrants = { q1: [], q2: [], q3: [], q4: [] };

  for (const task of tasks) {
    if (task.status === "completed" || task.status === "archived") continue;
    const important = task.priority === "high" || task.priority === "critical";
    const due = task.dueDate ? task.dueDate.slice(0, 10) : null;
    const urgent = due !== null && due <= urgentThreshold;

    if (important && urgent) result.q1.push(task);
    else if (important) result.q2.push(task);
    else if (urgent) result.q3.push(task);
    else result.q4.push(task);
  }

  return result;
}

/** Sorts tasks chronologically for Timeline view (dueDate -> startDate -> startTime -> createdAt). */
export function sortTimelineTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const da = a.dueDate ?? a.startDate ?? "9999-12-31";
    const db = b.dueDate ?? b.startDate ?? "9999-12-31";
    if (da !== db) return da.localeCompare(db);

    const ta = a.startTime ?? "23:59";
    const tb = b.startTime ?? "23:59";
    if (ta !== tb) return ta.localeCompare(tb);

    return a.createdAt.localeCompare(b.createdAt);
  });
}

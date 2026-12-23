import { describe, expect, it } from "vitest";
import { addDaysIso, getWeekDates, groupEisenhower, sortTimelineTasks } from "./taskViews";
import type { Task } from "./types";

function makeTask(partial: Partial<Task> & { id: string; title: string }): Task {
  return {
    description: "",
    startDate: null,
    dueDate: null,
    startTime: null,
    endTime: null,
    priority: "medium",
    categoryId: null,
    status: "todo",
    estimatedDuration: 0,
    actualDuration: 0,
    attachments: [],
    linkedNoteIds: [],
    createdAt: "2026-12-20T00:00:00Z",
    updatedAt: "2026-12-20T00:00:00Z",
    ...partial,
  };
}

describe("taskViews", () => {
  it("computes week dates starting Monday", () => {
    // 2026-12-23 is Wednesday
    const week = getWeekDates("2026-12-23");
    expect(week[0]).toBe("2026-12-21");
    expect(week[6]).toBe("2026-12-27");
    expect(addDaysIso("2026-12-30", 3)).toBe("2027-01-02");
  });

  it("groups active tasks into Eisenhower quadrants", () => {
    const today = "2026-12-20";
    const tasks: Task[] = [
      makeTask({ id: "1", title: "Do now", priority: "critical", dueDate: "2026-12-20" }),
      makeTask({ id: "2", title: "Plan", priority: "high", dueDate: "2026-12-30" }),
      makeTask({ id: "3", title: "Delegate", priority: "low", dueDate: "2026-12-21" }),
      makeTask({ id: "4", title: "Eliminate", priority: "medium" }),
      makeTask({ id: "5", title: "Done", priority: "critical", status: "completed", dueDate: "2026-12-20" }),
    ];

    const q = groupEisenhower(tasks, today);
    expect(q.q1.map((t) => t.id)).toEqual(["1"]);
    expect(q.q2.map((t) => t.id)).toEqual(["2"]);
    expect(q.q3.map((t) => t.id)).toEqual(["3"]);
    expect(q.q4.map((t) => t.id)).toEqual(["4"]);
  });

  it("sorts timeline tasks by date and start time", () => {
    const tasks: Task[] = [
      makeTask({ id: "a", title: "Unscheduled" }),
      makeTask({ id: "b", title: "Afternoon", dueDate: "2026-12-20", startTime: "14:00" }),
      makeTask({ id: "c", title: "Morning", dueDate: "2026-12-20", startTime: "09:00" }),
    ];

    expect(sortTimelineTasks(tasks).map((t) => t.id)).toEqual(["c", "b", "a"]);
  });
});

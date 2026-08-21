import { describe, expect, it } from "vitest";

import type { StudyTask } from "./types";
import {
  buildWeekBoard,
  moveWeekBoardTask,
  sameWeekPlacements,
  weekBoardPlacements,
} from "./week-board";

function task(id: string, scheduledDate: string, hour: number, status: StudyTask["status"] = "pending"): StudyTask {
  return {
    id,
    subjectId: "1",
    topicId: null,
    reviewOccurrenceId: null,
    subject: `Matéria ${id}`,
    topic: `Tópico ${id}`,
    activity: "theory",
    durationMinutes: 25,
    completedMinutes: status === "completed" ? 25 : 0,
    status,
    locked: false,
    color: "#2f7d63",
    softColor: "#e5f3ed",
    scheduledLabel: `${hour}:00`,
    scheduledDate,
    scheduledAt: `${scheduledDate}T${String(hour).padStart(2, "0")}:00:00.000Z`,
  };
}

describe("week board helpers", () => {
  const monday = "2026-08-17";
  const tuesday = "2026-08-18";

  it("keeps fixed cards first and pending cards in chronological order", () => {
    const tasks = [task("2", monday, 10), task("3", monday, 9, "completed"), task("1", monday, 8)];
    expect(buildWeekBoard(tasks, [monday])).toEqual({ [monday]: ["3", "1", "2"] });
  });

  it("moves a pending card inside the same day", () => {
    const tasks = [task("1", monday, 8), task("2", monday, 9), task("3", monday, 10)];
    const board = buildWeekBoard(tasks, [monday]);

    expect(moveWeekBoardTask(board, tasks, "1", monday, 2)).toEqual({ [monday]: ["2", "3", "1"] });
  });

  it("moves cards between days without crossing completed anchors", () => {
    const tasks = [task("1", monday, 8), task("2", tuesday, 8, "completed"), task("3", tuesday, 9)];
    const board = buildWeekBoard(tasks, [monday, tuesday]);

    expect(moveWeekBoardTask(board, tasks, "1", tuesday, 0)).toEqual({
      [monday]: [],
      [tuesday]: ["2", "1", "3"],
    });
  });

  it("does not move a completed card", () => {
    const tasks = [task("1", monday, 8, "completed"), task("2", tuesday, 8)];
    const board = buildWeekBoard(tasks, [monday, tuesday]);

    expect(moveWeekBoardTask(board, tasks, "1", tuesday, 1)).toBe(board);
  });

  it("serializes only pending cards with contiguous positions", () => {
    const tasks = [task("1", monday, 8, "completed"), task("2", monday, 9), task("3", tuesday, 8)];
    const board = { [monday]: ["1", "2"], [tuesday]: ["3"] };

    const placements = weekBoardPlacements(board, tasks);
    expect(placements).toEqual([
      { taskId: "2", scheduledDate: monday, position: 0 },
      { taskId: "3", scheduledDate: tuesday, position: 0 },
    ]);
    expect(sameWeekPlacements(placements, [...placements])).toBe(true);
  });
});

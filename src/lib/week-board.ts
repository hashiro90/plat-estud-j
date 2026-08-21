import type { StudyTask } from "@/lib/types";

export type WeekBoard = Record<string, string[]>;

export interface WeekPlacement {
  taskId: string;
  scheduledDate: string;
  position: number;
}

export interface BoardTaskPosition {
  date: string;
  index: number;
}

function taskTime(task: StudyTask) {
  const parsed = Date.parse(task.scheduledAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function isMovableWeekTask(task: StudyTask) {
  return task.status === "pending";
}

export function buildWeekBoard(tasks: StudyTask[], dates: string[]): WeekBoard {
  return Object.fromEntries(
    dates.map((date) => {
      const taskIds = tasks
        .filter((task) => task.scheduledDate === date)
        .sort((left, right) => {
          const fixedOrder = Number(isMovableWeekTask(left)) - Number(isMovableWeekTask(right));
          if (fixedOrder !== 0) return fixedOrder;
          return taskTime(left) - taskTime(right) || left.id.localeCompare(right.id, "pt-BR", { numeric: true });
        })
        .map((task) => task.id);

      return [date, taskIds];
    }),
  );
}

export function findBoardTask(board: WeekBoard, taskId: string): BoardTaskPosition | null {
  for (const [date, taskIds] of Object.entries(board)) {
    const index = taskIds.indexOf(taskId);
    if (index >= 0) return { date, index };
  }
  return null;
}

export function moveWeekBoardTask(
  board: WeekBoard,
  tasks: StudyTask[],
  taskId: string,
  targetDate: string,
  targetIndex: number,
): WeekBoard {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const task = taskById.get(taskId);
  const source = findBoardTask(board, taskId);
  if (!task || !isMovableWeekTask(task) || !source || !(targetDate in board)) return board;

  const sourceWithoutTask = board[source.date].filter((id) => id !== taskId);
  const targetWithoutTask = source.date === targetDate
    ? sourceWithoutTask
    : board[targetDate].filter((id) => id !== taskId);
  const firstMovableIndex = targetWithoutTask.findIndex((id) => {
    const targetTask = taskById.get(id);
    return targetTask ? isMovableWeekTask(targetTask) : false;
  });
  const minimumIndex = firstMovableIndex < 0 ? targetWithoutTask.length : firstMovableIndex;
  const insertionIndex = Math.min(targetWithoutTask.length, Math.max(minimumIndex, Math.round(targetIndex)));
  const targetWithTask = [...targetWithoutTask];
  targetWithTask.splice(insertionIndex, 0, taskId);

  if (source.date === targetDate) {
    if (targetWithTask.every((id, index) => id === board[targetDate][index])) return board;
    return { ...board, [targetDate]: targetWithTask };
  }

  return {
    ...board,
    [source.date]: sourceWithoutTask,
    [targetDate]: targetWithTask,
  };
}

export function weekBoardPlacements(board: WeekBoard, tasks: StudyTask[]): WeekPlacement[] {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const placements: WeekPlacement[] = [];

  for (const [scheduledDate, taskIds] of Object.entries(board)) {
    let position = 0;
    for (const taskId of taskIds) {
      const task = taskById.get(taskId);
      if (!task || !isMovableWeekTask(task)) continue;
      placements.push({ taskId, scheduledDate, position });
      position += 1;
    }
  }

  return placements;
}

export function sameWeekPlacements(left: WeekPlacement[], right: WeekPlacement[]) {
  return left.length === right.length
    && left.every((placement, index) => {
      const candidate = right[index];
      return candidate?.taskId === placement.taskId
        && candidate.scheduledDate === placement.scheduledDate
        && candidate.position === placement.position;
    });
}

import type { TimerState } from "./types";

const TIMER_KEY = "atlas-study-timer-v1";

export interface TimerDraftStore {
  load(fallback: TimerState): TimerState;
  save(timer: TimerState): void;
  clear(): void;
}

export class LocalTimerDraftStore implements TimerDraftStore {
  load(fallback: TimerState): TimerState {
    if (typeof window === "undefined") return fallback;
    try {
      const serialized = window.localStorage.getItem(TIMER_KEY);
      if (!serialized) return fallback;
      const parsed = JSON.parse(serialized) as Partial<TimerState>;
      return {
        sessionId: typeof parsed.sessionId === "string" ? parsed.sessionId : null,
        taskId: typeof parsed.taskId === "string" ? parsed.taskId : null,
        status: parsed.status === "running" || parsed.status === "paused" ? parsed.status : "idle",
        accumulatedSeconds: typeof parsed.accumulatedSeconds === "number" ? parsed.accumulatedSeconds : 0,
        startedAt: typeof parsed.startedAt === "number" ? parsed.startedAt : null,
      };
    } catch {
      return fallback;
    }
  }

  save(timer: TimerState): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
  }

  clear(): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(TIMER_KEY);
  }
}

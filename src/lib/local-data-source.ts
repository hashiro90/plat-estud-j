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
      return serialized ? (JSON.parse(serialized) as TimerState) : fallback;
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

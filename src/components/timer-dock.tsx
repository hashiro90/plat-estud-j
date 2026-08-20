"use client";

import { Check, Pause, Play, Square } from "lucide-react";

import { formatTimer } from "@/lib/format";
import { useStudy } from "@/providers/study-provider";

export function TimerDock() {
  const {
    state,
    activeTask,
    elapsedSeconds,
    pauseTimer,
    resumeTimer,
    finishTimer,
  } = useStudy();

  if (!activeTask || state.timer.status === "idle") return null;

  const running = state.timer.status === "running";

  return (
    <section className="timer-dock" aria-label="Cronômetro em andamento">
      <div className="timer-pulse" aria-hidden="true" />
      <div className="timer-dock-copy">
        <span>Foco em andamento</span>
        <strong>{activeTask.subject}</strong>
      </div>
      <time className="timer-dock-time">{formatTimer(elapsedSeconds)}</time>
      <div className="timer-dock-actions">
        <button
          className="icon-button timer-control"
          type="button"
          onClick={running ? pauseTimer : resumeTimer}
          aria-label={running ? "Pausar cronômetro" : "Retomar cronômetro"}
        >
          {running ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button className="button timer-finish" type="button" onClick={finishTimer}>
          <Check size={17} />
          Concluir
        </button>
        <Square className="timer-square-decoration" size={12} aria-hidden="true" />
      </div>
    </section>
  );
}

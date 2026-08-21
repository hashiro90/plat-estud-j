"use client";

import { Check, LoaderCircle, Pause, Play, Trash2, X } from "lucide-react";
import { useState } from "react";

import { formatTimer } from "@/lib/format";
import { Modal } from "@/components/modal";
import { useStudy } from "@/providers/study-provider";

export function TimerDock() {
  const {
    state,
    activeTask,
    elapsedSeconds,
    pauseTimer,
    resumeTimer,
    finishTimer,
    cancelTimer,
    syncStatus,
  } = useStudy();
  const [discardOpen, setDiscardOpen] = useState(false);

  if (!activeTask || state.timer.status === "idle") return null;

  const running = state.timer.status === "running";

  return (
    <>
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
          disabled={syncStatus === "saving"}
          aria-label={running ? "Pausar cronômetro" : "Retomar cronômetro"}
        >
          {running ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button className="button timer-finish" type="button" onClick={finishTimer} disabled={syncStatus === "saving"}>
          {syncStatus === "saving" ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}
          {syncStatus === "saving" ? "Salvando…" : "Concluir"}
        </button>
        <button className="icon-button timer-control timer-discard" type="button" onClick={() => setDiscardOpen(true)} disabled={syncStatus === "saving"} aria-label="Descartar cronômetro"><X size={18} /></button>
      </div>
    </section>
    <Modal open={discardOpen} onClose={() => setDiscardOpen(false)} title="Descartar este cronômetro?" description="O tempo atual não será registrado." size="small">
      <div className="confirm-copy"><strong>{activeTask.subject} · {activeTask.topic}</strong><p>{formatTimer(elapsedSeconds)} serão descartados e a tarefa continuará pendente.</p></div>
      <div className="form-actions"><button className="button button-ghost" type="button" onClick={() => setDiscardOpen(false)}>Continuar estudando</button><button className="button button-danger" type="button" onClick={() => { cancelTimer(); setDiscardOpen(false); }}><Trash2 size={16} /> Descartar</button></div>
    </Modal>
    </>
  );
}

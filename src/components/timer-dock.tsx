"use client";

import { Check, LoaderCircle, Pause, Play, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";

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
  const [resumeAfterDiscard, setResumeAfterDiscard] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [resumeAfterClose, setResumeAfterClose] = useState(false);
  const [notes, setNotes] = useState("");
  const [pagesRead, setPagesRead] = useState("");
  const [questionsTotal, setQuestionsTotal] = useState("");
  const [questionsCorrect, setQuestionsCorrect] = useState("");
  const [createReview, setCreateReview] = useState(true);
  const [formError, setFormError] = useState("");

  if (!activeTask || state.timer.status === "idle") return null;

  const running = state.timer.status === "running";
  const canCreateReview = Boolean(activeTask.topicId) && activeTask.activity !== "review";

  function openCompletion() {
    setResumeAfterClose(running);
    setFormError("");
    if (running) pauseTimer();
    setCompleteOpen(true);
  }

  function openDiscard() {
    setResumeAfterDiscard(running);
    if (running) pauseTimer();
    setDiscardOpen(true);
  }

  function closeDiscard() {
    if (syncStatus === "saving") return;
    setDiscardOpen(false);
    if (resumeAfterDiscard) resumeTimer();
    setResumeAfterDiscard(false);
  }

  function closeCompletion() {
    if (syncStatus === "saving") return;
    setCompleteOpen(false);
    setFormError("");
    if (resumeAfterClose) resumeTimer();
  }

  function submitCompletion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const total = questionsTotal === "" ? null : Number(questionsTotal);
    const correct = questionsCorrect === "" ? null : Number(questionsCorrect);
    if (correct !== null && (total === null || correct > total)) {
      setFormError("Informe o total de questões e deixe os acertos iguais ou menores que ele.");
      return;
    }
    finishTimer({
      notes,
      pagesRead: pagesRead === "" ? null : Number(pagesRead),
      questionsTotal: total,
      questionsCorrect: correct,
      createReview: canCreateReview && createReview,
    });
    setCompleteOpen(false);
    setFormError("");
  }

  return (
    <>
    <section className="timer-dock" aria-label={running ? "Cronômetro em andamento" : "Cronômetro pausado"}>
      <div className="timer-pulse" aria-hidden="true" />
      <div className="timer-dock-copy">
        <span>{running ? "Foco em andamento" : "Foco pausado"}</span>
        <strong>{activeTask.subject}</strong>
      </div>
      <time className="timer-dock-time" dateTime={`PT${elapsedSeconds}S`}>{formatTimer(elapsedSeconds)}</time>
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
        <button className="button timer-finish" type="button" onClick={openCompletion} disabled={syncStatus === "saving"}>
          {syncStatus === "saving" ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}
          {syncStatus === "saving" ? "Salvando…" : "Concluir"}
        </button>
        <button className="icon-button timer-control timer-discard" type="button" onClick={openDiscard} disabled={syncStatus === "saving"} aria-label="Descartar cronômetro"><X size={18} /></button>
      </div>
    </section>
    <Modal open={completeOpen} onClose={closeCompletion} title="Concluir este estudo" description="Revise o tempo e acrescente detalhes opcionais ao histórico." size="medium">
      <form className="workspace-form" onSubmit={submitCompletion}>
        <div className="timer-completion-summary">
          <div><span>Matéria</span><strong>{activeTask.subject}</strong></div>
          <div><span>Tópico</span><strong>{activeTask.topic}</strong></div>
          <div><span>Tempo ativo</span><strong>{formatTimer(elapsedSeconds)}</strong></div>
        </div>
        {elapsedSeconds < 60 && <p className="form-helper" role="status">Estude por pelo menos 1 minuto antes de salvar esta sessão.</p>}
        <div className="form-grid two-columns">
          <label className="field">
            <span>Páginas <small>opcional</small></span>
            <input type="number" min={0} max={1000000} value={pagesRead} onChange={(event) => setPagesRead(event.target.value)} placeholder="0" />
          </label>
          <div className="field question-fields">
            <span>Questões <small>opcional</small></span>
            <div>
              <input type="number" min={0} max={1000000} value={questionsCorrect} onChange={(event) => setQuestionsCorrect(event.target.value)} placeholder="Acertos" aria-label="Questões corretas" />
              <span>/</span>
              <input type="number" min={0} max={1000000} value={questionsTotal} onChange={(event) => setQuestionsTotal(event.target.value)} placeholder="Total" aria-label="Total de questões" />
            </div>
          </div>
          <label className="field span-two">
            <span>Observação <small>opcional</small></span>
            <textarea rows={3} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="O que avançou, dúvidas ou pontos para retomar…" />
            <small>{notes.length}/2000 caracteres</small>
          </label>
          <label className={`check-field span-two${canCreateReview ? "" : " disabled"}`}>
            <input type="checkbox" checked={canCreateReview && createReview} onChange={(event) => setCreateReview(event.target.checked)} disabled={!canCreateReview} />
            <span>
              <strong>Gerar a primeira revisão</strong>
              <small>{canCreateReview ? "A data seguirá os intervalos configurados neste plano." : "Escolha um tópico em uma tarefa de estudo para gerar uma revisão."}</small>
            </span>
          </label>
        </div>
        {formError && <p className="action-feedback error" role="alert">{formError}</p>}
        <div className="form-actions">
          <button className="button button-ghost" type="button" onClick={closeCompletion} disabled={syncStatus === "saving"}>Continuar estudando</button>
          <button className="button button-primary" type="submit" disabled={syncStatus === "saving" || elapsedSeconds < 60} title={elapsedSeconds < 60 ? "O registro mínimo é de 1 minuto" : undefined}>
            {syncStatus === "saving" ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}
            Salvar sessão
          </button>
        </div>
      </form>
    </Modal>
    <Modal open={discardOpen} onClose={closeDiscard} title="Descartar este cronômetro?" description="O tempo atual não será registrado." size="small">
      <div className="confirm-copy"><strong>{activeTask.subject} · {activeTask.topic}</strong><p>{formatTimer(elapsedSeconds)} serão descartados e a tarefa continuará pendente.</p></div>
      <div className="form-actions"><button className="button button-ghost" type="button" onClick={closeDiscard} disabled={syncStatus === "saving"}>Continuar estudando</button><button className="button button-danger" type="button" onClick={() => { cancelTimer(); setDiscardOpen(false); setResumeAfterDiscard(false); }} disabled={syncStatus === "saving"}><Trash2 size={16} /> Descartar</button></div>
    </Modal>
    </>
  );
}

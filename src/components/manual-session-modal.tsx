"use client";

import { BookOpen, Check, LoaderCircle, RotateCcw } from "lucide-react";
import { useState, type FormEvent } from "react";

import { recordManualSessionAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { Modal } from "@/components/modal";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { PlanTopic, SubjectPlan } from "@/lib/types";

function nowLocalInput() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function ManualSessionModal({
  open,
  onClose,
  onSaved,
  planId,
  subjects,
  topics,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  planId: string;
  subjects: SubjectPlan[];
  topics: PlanTopic[];
}) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [topicId, setTopicId] = useState("");
  const [activity, setActivity] = useState("theory");
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [startedAt, setStartedAt] = useState(nowLocalInput);
  const [notes, setNotes] = useState("");
  const [pagesRead, setPagesRead] = useState("");
  const [questionsTotal, setQuestionsTotal] = useState("");
  const [questionsCorrect, setQuestionsCorrect] = useState("");
  const [createReview, setCreateReview] = useState(true);
  const [saved, setSaved] = useState(false);
  const { pending, feedback, setFeedback, run } = useActionFeedback();

  const selectedSubjectId = subjects.some((subject) => subject.id === subjectId)
    ? subjectId
    : subjects[0]?.id ?? "";

  const subjectTopics = topics.filter((topic) => topic.subjectId === selectedSubjectId);
  const reviewEligible = Boolean(topicId) && activity !== "review";

  function resetForm() {
    setSaved(false);
    setFeedback(null);
    setSubjectId(subjects[0]?.id ?? "");
    setTopicId("");
    setActivity("theory");
    setDurationMinutes(25);
    setStartedAt(nowLocalInput());
    setNotes("");
    setPagesRead("");
    setQuestionsTotal("");
    setQuestionsCorrect("");
    setCreateReview(true);
  }

  function close() {
    resetForm();
    onClose();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const total = questionsTotal === "" ? null : Number(questionsTotal);
    const correct = questionsCorrect === "" ? null : Number(questionsCorrect);
    if (correct !== null && (total === null || correct > total)) {
      setFeedback({ ok: false, message: "Informe o total de questões e deixe os acertos iguais ou menores que ele." });
      return;
    }
    run(() => recordManualSessionAction({
      planId,
      subjectId: selectedSubjectId,
      topicId: topicId || null,
      activity,
      durationMinutes,
      startedAt: new Date(startedAt).toISOString(),
      notes,
      pagesRead: pagesRead ? Number(pagesRead) : null,
      questionsTotal: total,
      questionsCorrect: correct,
      createReview: reviewEligible && createReview,
    }), () => {
      setSaved(true);
      onSaved?.();
    });
  }

  return (
    <Modal open={open} onClose={close} title="Registrar estudo" description="Adicione uma sessão feita fora do cronômetro." size="large">
      {!saved && <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />}
      {saved ? (
        <div className="modal-success-state">
          <span><Check size={25} /></span>
          <strong>Estudo salvo no histórico.</strong>
          <p>As métricas e a fila de revisão já foram atualizadas.</p>
          <div className="form-actions">
            <button className="button button-ghost" type="button" onClick={resetForm}>Registrar outro</button>
            <button className="button button-primary" type="button" onClick={close}>Concluir</button>
          </div>
        </div>
      ) : (
        <form className="workspace-form" onSubmit={submit}>
          <div className="form-grid two-columns">
            <label className="field">
              <span>Matéria</span>
              <select value={selectedSubjectId} onChange={(event) => { setSubjectId(event.target.value); setTopicId(""); }} required>
                {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Tópico <small>opcional</small></span>
              <select value={topicId} onChange={(event) => setTopicId(event.target.value)}>
                <option value="">Sessão livre</option>
                {subjectTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Atividade</span>
              <select value={activity} onChange={(event) => setActivity(event.target.value)}>
                <option value="theory">Teoria</option>
                <option value="questions">Questões</option>
                <option value="review">Revisão</option>
                <option value="other">Outra</option>
              </select>
            </label>
            <label className="field">
              <span>Duração</span>
              <div className="input-with-suffix"><input type="number" min={1} max={1440} step={1} value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} required /><span>min</span></div>
            </label>
            <label className="field span-two">
              <span>Início</span>
              <input type="datetime-local" value={startedAt} max={nowLocalInput()} onChange={(event) => setStartedAt(event.target.value)} required />
            </label>
            <label className="field"><span>Páginas <small>opcional</small></span><input type="number" min={0} max={1000000} value={pagesRead} onChange={(event) => setPagesRead(event.target.value)} placeholder="0" /></label>
            <div className="field question-fields"><span>Questões <small>opcional</small></span><div><input type="number" min={0} max={1000000} value={questionsCorrect} onChange={(event) => setQuestionsCorrect(event.target.value)} placeholder="Acertos" aria-label="Questões corretas" /><span>/</span><input type="number" min={0} max={1000000} value={questionsTotal} onChange={(event) => setQuestionsTotal(event.target.value)} placeholder="Total" aria-label="Total de questões" /></div></div>
            <label className="field span-two"><span>Observação <small>opcional</small></span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} rows={3} placeholder="Material usado, dificuldades, próximo passo…" /><small>{notes.length}/2000 caracteres</small></label>
            <label className={`check-field span-two${reviewEligible ? "" : " disabled"}`}>
              <input type="checkbox" checked={reviewEligible && createReview} onChange={(event) => setCreateReview(event.target.checked)} disabled={!reviewEligible} />
              <span><strong><RotateCcw size={15} /> Gerar revisão deste tópico</strong><small>{!topicId ? "Escolha um tópico para habilitar." : activity === "review" ? "Uma revisão concluída não cria outra fila paralela." : "Usa o ciclo configurado no plano."}</small></span>
            </label>
          </div>
          <div className="form-actions">
            <button className="button button-ghost" type="button" onClick={close}>Cancelar</button>
            <button className="button button-primary" type="submit" disabled={pending || !selectedSubjectId}>{pending ? <LoaderCircle className="spin" size={16} /> : <BookOpen size={16} />} {pending ? "Salvando…" : "Salvar estudo"}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

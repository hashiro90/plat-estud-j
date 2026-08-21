"use client";

import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Edit3,
  Filter,
  History,
  LoaderCircle,
  Plus,
  Search,
  Target,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";

import {
  deleteManualSessionAction,
  loadHistoryPageAction,
  updateManualSessionAction,
} from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { ManualSessionModal } from "@/components/manual-session-modal";
import { Modal } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { ActionResult } from "@/lib/action-result";
import { activityLabel, formatDuration, formatSessionDate } from "@/lib/format";
import type {
  ActivityType,
  HistoryCatalog,
  HistoryFilters,
  HistoryPageData,
  StudySession,
} from "@/lib/types";
import { useStudy } from "@/providers/study-provider";

type ActivityFilter = "all" | ActivityType;
type Period = "7" | "30" | "90";

function datetimeLocal(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function HistoryView({
  initialPage,
  catalog,
}: {
  initialPage: HistoryPageData;
  catalog: HistoryCatalog;
}) {
  const { state } = useStudy();
  const [sessions, setSessions] = useState(initialPage.sessions);
  const [nextCursor, setNextCursor] = useState(initialPage.nextCursor);
  const [query, setQuery] = useState("");
  const [planId, setPlanId] = useState("all");
  const [subjectId, setSubjectId] = useState("all");
  const [activity, setActivity] = useState<ActivityFilter>("all");
  const [period, setPeriod] = useState<Period>("30");
  const [appliedFilters, setAppliedFilters] = useState<HistoryFilters>({
    days: 30,
    planId: null,
    subjectId: null,
    activity: null,
    search: "",
  });
  const [historyFeedback, setHistoryFeedback] = useState<ActionResult | null>(null);
  const [historyPending, startHistoryTransition] = useTransition();
  const [manualOpen, setManualOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<StudySession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudySession | null>(null);
  const [editActivity, setEditActivity] = useState<ActivityType>("theory");
  const [editDuration, setEditDuration] = useState(25);
  const [editStartedAt, setEditStartedAt] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editPages, setEditPages] = useState("");
  const [editQuestions, setEditQuestions] = useState("");
  const [editCorrect, setEditCorrect] = useState("");
  const { pending, feedback, setFeedback, run } = useActionFeedback();

  const totalSeconds = sessions.reduce((sum, session) => sum + session.durationSeconds, 0);
  const questionTotal = sessions.reduce((sum, session) => sum + (session.questionsTotal ?? 0), 0);
  const correctTotal = sessions.reduce((sum, session) => sum + (session.questionsCorrect ?? 0), 0);
  const accuracy = questionTotal ? Math.round((correctTotal / questionTotal) * 100) : null;
  const availableSubjects = catalog.subjects.filter((subject) => planId === "all" || subject.planId === planId);
  const timerBusy = state.timer.status !== "idle";

  function filtersFromControls(days: HistoryFilters["days"] = Number(period) as HistoryFilters["days"]): HistoryFilters {
    return {
      days,
      planId: planId === "all" ? null : planId,
      subjectId: subjectId === "all" ? null : subjectId,
      activity: activity === "all" ? null : activity,
      search: query,
    };
  }

  function requestPage(filters: HistoryFilters, append = false) {
    const cursor = append ? nextCursor : null;
    setHistoryFeedback(null);
    startHistoryTransition(async () => {
      const result = await loadHistoryPageAction(filters, cursor);
      setHistoryFeedback(result.ok ? null : { ok: false, message: result.message });
      if (!result.ok || !result.data) return;
      setSessions((current) => append ? [...current, ...result.data!.sessions] : result.data!.sessions);
      setNextCursor(result.data.nextCursor);
      if (!append) setAppliedFilters(filters);
    });
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    requestPage(filtersFromControls());
  }

  function changePeriod(value: Period) {
    setPeriod(value);
    requestPage(filtersFromControls(Number(value) as HistoryFilters["days"]));
  }

  function reloadCurrentPage() {
    requestPage(appliedFilters);
  }

  function openEdit(session: StudySession) {
    setFeedback(null);
    setEditTarget(session);
    setEditActivity(session.activity);
    setEditDuration(Math.round(session.durationSeconds / 60));
    setEditStartedAt(datetimeLocal(session.startedAt));
    setEditNotes(session.notes ?? "");
    setEditPages(session.pagesRead === undefined ? "" : String(session.pagesRead));
    setEditQuestions(session.questionsTotal === undefined ? "" : String(session.questionsTotal));
    setEditCorrect(session.questionsCorrect === undefined ? "" : String(session.questionsCorrect));
  }

  function closeEdit() {
    setFeedback(null);
    setEditTarget(null);
  }

  function closeDelete() {
    setFeedback(null);
    setDeleteTarget(null);
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget) return;
    const total = editQuestions === "" ? null : Number(editQuestions);
    const correct = editCorrect === "" ? null : Number(editCorrect);
    if (correct !== null && (total === null || correct > total)) {
      setFeedback({ ok: false, message: "Informe o total de questões e deixe os acertos iguais ou menores que ele." });
      return;
    }
    run(() => updateManualSessionAction({
      sessionId: editTarget.id,
      activity: editActivity,
      durationMinutes: editDuration,
      startedAt: new Date(editStartedAt).toISOString(),
      notes: editNotes,
      pagesRead: editPages ? Number(editPages) : null,
      questionsTotal: total,
      questionsCorrect: correct,
    }), () => {
      setEditTarget(null);
      reloadCurrentPage();
    });
  }

  function remove() {
    if (!deleteTarget) return;
    run(() => deleteManualSessionAction(deleteTarget.id), () => {
      setDeleteTarget(null);
      reloadCurrentPage();
    });
  }

  return (
    <div className="page-stack">
      <PageHeader eyebrow="Registro de estudos" title="Histórico" description="Consulte sessões de todos os planos com filtros e paginação estável." action={state.planId ? <button className="button button-primary" type="button" onClick={() => setManualOpen(true)} disabled={!state.subjects.length || timerBusy} title={timerBusy ? "Conclua ou descarte o foco atual antes de registrar outra sessão" : undefined}><Plus size={17} /> Registrar estudo</button> : <Link className="button button-primary" href="/planejamento">Ativar ou criar plano</Link>} />
      {!editTarget && !deleteTarget && <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />}
      <ActionFeedback result={historyFeedback} onDismiss={() => setHistoryFeedback(null)} />

      <section className="history-summary">
        <article><span className="summary-icon"><Clock3 size={19} /></span><div><strong>{formatDuration(totalSeconds)}</strong><small>tempo exibido</small></div></article>
        <article><span className="summary-icon purple"><BookOpen size={19} /></span><div><strong>{sessions.length}</strong><small>{sessions.length === 1 ? "sessão exibida" : "sessões exibidas"}</small></div></article>
        <article><span className="summary-icon orange"><Target size={19} /></span><div><strong>{accuracy === null ? "—" : `${accuracy}%`}</strong><small>{accuracy === null ? "sem questões" : `${correctTotal} de ${questionTotal} acertos`}</small></div></article>
      </section>

      <section className="content-card history-card">
        <div className="history-period-row"><span>Período</span><div className="segmented-control" role="group" aria-label="Período do histórico">{(["7", "30", "90"] as Period[]).map((value) => <button key={value} className={period === value ? "active" : ""} type="button" onClick={() => changePeriod(value)} disabled={historyPending} aria-pressed={period === value}>{value} dias</button>)}</div></div>
        <form className="history-toolbar" onSubmit={applyFilters}>
          <label className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={120} placeholder="Buscar matéria, tópico ou observação" aria-label="Buscar no histórico" /></label>
          <label className="select-field"><Filter size={16} /><select value={planId} onChange={(event) => { setPlanId(event.target.value); setSubjectId("all"); }} aria-label="Filtrar por plano"><option value="all">Todos os planos</option>{catalog.plans.map((plan) => <option value={plan.id} key={plan.id}>{plan.name}{plan.status === "archived" ? " (arquivado)" : ""}</option>)}</select><ChevronDown size={15} /></label>
          <label className="select-field"><select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} aria-label="Filtrar por matéria"><option value="all">Todas as matérias</option>{availableSubjects.map((subject) => <option value={subject.id} key={`${subject.planId}-${subject.id}`}>{subject.name}{planId === "all" ? ` · ${catalog.plans.find((plan) => plan.id === subject.planId)?.name ?? "Plano"}` : ""}</option>)}</select><ChevronDown size={15} /></label>
          <label className="select-field"><select value={activity} onChange={(event) => setActivity(event.target.value as ActivityFilter)} aria-label="Filtrar por atividade"><option value="all">Todas as atividades</option><option value="theory">Teoria</option><option value="questions">Questões</option><option value="review">Revisão</option><option value="other">Outros</option></select><ChevronDown size={15} /></label>
          <button className="button button-soft" type="submit" disabled={historyPending}>{historyPending ? <LoaderCircle className="spin" size={16} /> : <Filter size={16} />} Filtrar</button>
        </form>

        <div className="session-list" aria-busy={historyPending}>
          {sessions.map((session) => (
            <article className="session-row editable-session-row" key={session.id}>
              <div className="session-date"><strong>{formatSessionDate(session.date)}</strong><span>{session.source === "timer" ? "Cronômetro" : "Manual"}</span></div>
              <span className="session-symbol" style={{ color: session.color, background: session.softColor }}><BookOpen size={19} /></span>
              <div className="session-copy"><strong>{session.topic}</strong><span>{session.subject} · {session.planName ?? state.planName}{session.notes ? ` · ${session.notes}` : ""}</span></div>
              <span className="activity-pill">{activityLabel(session.activity)}</span>
              {session.questionsTotal ? <span className="question-score"><CheckCircle2 size={15} /> {session.questionsCorrect ?? 0}/{session.questionsTotal}</span> : <span className="question-score muted">—</span>}
              <strong className="session-duration">{formatDuration(session.durationSeconds)}</strong>
              <div className="row-actions session-actions">{session.source === "manual" ? <><button className="icon-button subtle" type="button" onClick={() => openEdit(session)} aria-label={`Editar sessão de ${session.topic}`}><Edit3 size={15} /></button><button className="icon-button subtle danger-icon" type="button" onClick={() => { setFeedback(null); setDeleteTarget(session); }} aria-label={`Excluir sessão de ${session.topic}`}><Trash2 size={15} /></button></> : <span title="Sessões cronometradas mantêm a duração calculada pelos segmentos">Protegida</span>}</div>
            </article>
          ))}
          {!historyPending && sessions.length === 0 && <div className="empty-state"><span><History size={25} /></span><strong>Nenhum registro encontrado.</strong><p>Ajuste o período ou os filtros.</p></div>}
          {nextCursor && <div className="history-load-more"><button className="button button-soft" type="button" onClick={() => requestPage(appliedFilters, true)} disabled={historyPending}>{historyPending ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />} Carregar mais</button></div>}
        </div>
      </section>

      {state.planId && <ManualSessionModal open={manualOpen} onClose={() => setManualOpen(false)} onSaved={reloadCurrentPage} planId={state.planId} subjects={state.subjects} topics={state.topics} />}

      <Modal open={editTarget !== null} onClose={closeEdit} title="Editar registro manual" description="A alteração recalcula as métricas; revisões já criadas mantêm suas datas." size="large">
        <form className="workspace-form" onSubmit={saveEdit}>
          <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
          <div className="form-grid two-columns">
            <label className="field"><span>Atividade</span><select value={editActivity} onChange={(event) => setEditActivity(event.target.value as ActivityType)}><option value="theory">Teoria</option><option value="questions">Questões</option><option value="review">Revisão</option><option value="other">Outra</option></select></label>
            <label className="field"><span>Duração</span><div className="input-with-suffix"><input type="number" min={1} max={1440} step={1} value={editDuration} onChange={(event) => setEditDuration(Number(event.target.value))} required /><span>min</span></div></label>
            <label className="field span-two"><span>Início</span><input type="datetime-local" value={editStartedAt} onChange={(event) => setEditStartedAt(event.target.value)} required /></label>
            <label className="field"><span>Páginas</span><input type="number" min={0} max={1000000} value={editPages} onChange={(event) => setEditPages(event.target.value)} /></label>
            <div className="field question-fields"><span>Questões</span><div><input type="number" min={0} max={1000000} value={editCorrect} onChange={(event) => setEditCorrect(event.target.value)} placeholder="Acertos" aria-label="Questões corretas" /><span>/</span><input type="number" min={0} max={1000000} value={editQuestions} onChange={(event) => setEditQuestions(event.target.value)} placeholder="Total" aria-label="Total de questões" /></div></div>
            <label className="field span-two"><span>Observação</span><textarea rows={3} maxLength={2000} value={editNotes} onChange={(event) => setEditNotes(event.target.value)} /><small>{editNotes.length}/2000 caracteres</small></label>
          </div>
          <div className="form-actions"><button className="button button-ghost" type="button" onClick={closeEdit}>Cancelar</button><button className="button button-primary" type="submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />} Salvar alterações</button></div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={closeDelete} title="Excluir registro manual?" description="Esta ação remove a sessão das métricas; revisões já criadas serão preservadas." size="small"><ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} /><div className="confirm-copy"><strong>{deleteTarget?.topic}</strong><p>{deleteTarget ? `${formatSessionDate(deleteTarget.date)} · ${formatDuration(deleteTarget.durationSeconds)}` : ""}</p></div><div className="form-actions"><button className="button button-ghost" type="button" onClick={closeDelete}>Cancelar</button><button className="button button-danger" type="button" onClick={remove} disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />} Excluir</button></div></Modal>
    </div>
  );
}

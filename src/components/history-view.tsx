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
import { useMemo, useState, type FormEvent } from "react";

import { deleteManualSessionAction, updateManualSessionAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { ManualSessionModal } from "@/components/manual-session-modal";
import { Modal } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { activityLabel, formatDuration, formatSessionDate } from "@/lib/format";
import type { ActivityType, StudySession } from "@/lib/types";
import { useStudy } from "@/providers/study-provider";

type ActivityFilter = "all" | ActivityType;
type Period = "7" | "30" | "90";

function moveDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function datetimeLocal(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function HistoryView() {
  const { state } = useStudy();
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("all");
  const [activity, setActivity] = useState<ActivityFilter>("all");
  const [period, setPeriod] = useState<Period>("30");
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

  const visibleSessions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    const today = state.week.find((day) => day.isToday)?.date ?? state.week.at(-1)?.date ?? "9999-12-31";
    const cutoff = moveDate(today, -(Number(period) - 1));
    return state.sessions.filter((session) => {
      const matchesQuery = !normalizedQuery || `${session.subject} ${session.topic} ${session.notes ?? ""}`.toLocaleLowerCase("pt-BR").includes(normalizedQuery);
      const matchesSubject = subject === "all" || session.subject === subject;
      const matchesActivity = activity === "all" || session.activity === activity;
      return session.date >= cutoff && session.date <= today && matchesQuery && matchesSubject && matchesActivity;
    });
  }, [activity, period, query, state.sessions, state.week, subject]);

  const totalSeconds = visibleSessions.reduce((sum, session) => sum + session.durationSeconds, 0);
  const questionTotal = visibleSessions.reduce((sum, session) => sum + (session.questionsTotal ?? 0), 0);
  const correctTotal = visibleSessions.reduce((sum, session) => sum + (session.questionsCorrect ?? 0), 0);
  const accuracy = questionTotal ? Math.round((correctTotal / questionTotal) * 100) : null;
  const subjects = Array.from(new Set(state.sessions.map((session) => session.subject)));

  function openEdit(session: StudySession) {
    setEditTarget(session);
    setEditActivity(session.activity);
    setEditDuration(Math.round(session.durationSeconds / 60));
    setEditStartedAt(datetimeLocal(session.startedAt));
    setEditNotes(session.notes ?? "");
    setEditPages(session.pagesRead === undefined ? "" : String(session.pagesRead));
    setEditQuestions(session.questionsTotal === undefined ? "" : String(session.questionsTotal));
    setEditCorrect(session.questionsCorrect === undefined ? "" : String(session.questionsCorrect));
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget) return;
    run(() => updateManualSessionAction({
      sessionId: editTarget.id,
      activity: editActivity,
      durationMinutes: editDuration,
      startedAt: new Date(editStartedAt).toISOString(),
      notes: editNotes,
      pagesRead: editPages ? Number(editPages) : null,
      questionsTotal: editQuestions ? Number(editQuestions) : null,
      questionsCorrect: editCorrect ? Number(editCorrect) : null,
    }), () => setEditTarget(null));
  }

  function remove() {
    if (!deleteTarget) return;
    run(() => deleteManualSessionAction(deleteTarget.id), () => setDeleteTarget(null));
  }

  if (!state.planId) {
    return <div className="page-stack"><PageHeader eyebrow="Registro de estudos" title="Histórico" description="Seus registros aparecerão aqui depois que você criar um plano." /><div className="content-card empty-state generous"><span><History size={26} /></span><strong>Nenhum plano ativo.</strong><p>Crie seu plano para começar a registrar sessões.</p><Link className="button button-primary" href="/planejamento">Criar plano</Link></div></div>;
  }

  return (
    <div className="page-stack">
      <PageHeader eyebrow="Registro de estudos" title="Histórico" description="Consulte seus dados reais e edite registros manuais quando necessário." action={<button className="button button-primary" type="button" onClick={() => setManualOpen(true)} disabled={!state.subjects.length}><Plus size={17} /> Registrar estudo</button>} />
      <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />

      <section className="history-summary">
        <article><span className="summary-icon"><Clock3 size={19} /></span><div><strong>{formatDuration(totalSeconds)}</strong><small>tempo no filtro</small></div></article>
        <article><span className="summary-icon purple"><BookOpen size={19} /></span><div><strong>{visibleSessions.length}</strong><small>{visibleSessions.length === 1 ? "sessão" : "sessões"}</small></div></article>
        <article><span className="summary-icon orange"><Target size={19} /></span><div><strong>{accuracy === null ? "—" : `${accuracy}%`}</strong><small>{accuracy === null ? "sem questões" : `${correctTotal} de ${questionTotal} acertos`}</small></div></article>
      </section>

      <section className="content-card history-card">
        <div className="history-period-row"><span>Período</span><div className="segmented-control">{(["7", "30", "90"] as Period[]).map((value) => <button key={value} className={period === value ? "active" : ""} type="button" onClick={() => setPeriod(value)}>{value} dias</button>)}</div></div>
        <div className="history-toolbar">
          <label className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar matéria, tópico ou observação" /></label>
          <label className="select-field"><Filter size={16} /><select value={subject} onChange={(event) => setSubject(event.target.value)}><option value="all">Todas as matérias</option>{subjects.map((item) => <option value={item} key={item}>{item}</option>)}</select><ChevronDown size={15} /></label>
          <label className="select-field"><select value={activity} onChange={(event) => setActivity(event.target.value as ActivityFilter)}><option value="all">Todas as atividades</option><option value="theory">Teoria</option><option value="questions">Questões</option><option value="review">Revisão</option><option value="other">Outros</option></select><ChevronDown size={15} /></label>
        </div>

        <div className="session-list">
          {visibleSessions.map((session) => (
            <article className="session-row editable-session-row" key={session.id}>
              <div className="session-date"><strong>{formatSessionDate(session.date)}</strong><span>{session.source === "timer" ? "Cronômetro" : "Manual"}</span></div>
              <span className="session-symbol" style={{ color: session.color, background: session.softColor }}><BookOpen size={19} /></span>
              <div className="session-copy"><strong>{session.topic}</strong><span>{session.subject}{session.notes ? ` · ${session.notes}` : ""}</span></div>
              <span className="activity-pill">{activityLabel(session.activity)}</span>
              {session.questionsTotal ? <span className="question-score"><CheckCircle2 size={15} /> {session.questionsCorrect ?? 0}/{session.questionsTotal}</span> : <span className="question-score muted">—</span>}
              <strong className="session-duration">{formatDuration(session.durationSeconds)}</strong>
              <div className="row-actions session-actions">{session.source === "manual" ? <><button className="icon-button subtle" type="button" onClick={() => openEdit(session)} aria-label={`Editar sessão de ${session.topic}`}><Edit3 size={15} /></button><button className="icon-button subtle danger-icon" type="button" onClick={() => setDeleteTarget(session)} aria-label={`Excluir sessão de ${session.topic}`}><Trash2 size={15} /></button></> : <span title="Sessões cronometradas mantêm a duração original">Protegida</span>}</div>
            </article>
          ))}
          {visibleSessions.length === 0 && <div className="empty-state"><span><History size={25} /></span><strong>Nenhum registro encontrado.</strong><p>{state.sessions.length ? "Ajuste o período ou os filtros." : "Registre seu primeiro estudo para começar o histórico."}</p>{!state.sessions.length && state.subjects.length > 0 && <button className="button button-primary" type="button" onClick={() => setManualOpen(true)}><Plus size={16} /> Registrar estudo</button>}</div>}
        </div>
      </section>

      <ManualSessionModal open={manualOpen} onClose={() => setManualOpen(false)} planId={state.planId} subjects={state.subjects} topics={state.topics} />

      <Modal open={editTarget !== null} onClose={() => setEditTarget(null)} title="Editar registro manual" description="A alteração recalcula as métricas; revisões já criadas mantêm suas datas." size="large">
        <form className="workspace-form" onSubmit={saveEdit}>
          <div className="form-grid two-columns">
            <label className="field"><span>Atividade</span><select value={editActivity} onChange={(event) => setEditActivity(event.target.value as ActivityType)}><option value="theory">Teoria</option><option value="questions">Questões</option><option value="review">Revisão</option><option value="other">Outra</option></select></label>
            <label className="field"><span>Duração</span><div className="input-with-suffix"><input type="number" min={1} max={1440} step={5} value={editDuration} onChange={(event) => setEditDuration(Number(event.target.value))} /><span>min</span></div></label>
            <label className="field span-two"><span>Início</span><input type="datetime-local" value={editStartedAt} onChange={(event) => setEditStartedAt(event.target.value)} required /></label>
            <label className="field"><span>Páginas</span><input type="number" min={0} value={editPages} onChange={(event) => setEditPages(event.target.value)} /></label>
            <div className="field question-fields"><span>Questões</span><div><input type="number" min={0} value={editCorrect} onChange={(event) => setEditCorrect(event.target.value)} placeholder="Acertos" /><span>/</span><input type="number" min={0} value={editQuestions} onChange={(event) => setEditQuestions(event.target.value)} placeholder="Total" /></div></div>
            <label className="field span-two"><span>Observação</span><textarea rows={3} maxLength={2000} value={editNotes} onChange={(event) => setEditNotes(event.target.value)} /></label>
          </div>
          <div className="form-actions"><button className="button button-ghost" type="button" onClick={() => setEditTarget(null)}>Cancelar</button><button className="button button-primary" type="submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />} Salvar alterações</button></div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Excluir registro manual?" description="Esta ação remove a sessão das métricas e não pode ser desfeita." size="small"><div className="confirm-copy"><strong>{deleteTarget?.topic}</strong><p>{deleteTarget ? `${formatSessionDate(deleteTarget.date)} · ${formatDuration(deleteTarget.durationSeconds)}` : ""}</p></div><div className="form-actions"><button className="button button-ghost" type="button" onClick={() => setDeleteTarget(null)}>Cancelar</button><button className="button button-danger" type="button" onClick={remove} disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />} Excluir</button></div></Modal>
    </div>
  );
}

"use client";

import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Filter,
  History,
  Search,
  Target,
} from "lucide-react";
import { useMemo, useState } from "react";

import { PageHeader } from "./page-header";
import { activityLabel, formatDuration, formatSessionDate } from "@/lib/format";
import type { ActivityType } from "@/lib/types";
import { useStudy } from "@/providers/study-provider";

type ActivityFilter = "all" | ActivityType;

export function HistoryView() {
  const { state } = useStudy();
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("all");
  const [activity, setActivity] = useState<ActivityFilter>("all");

  const visibleSessions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    return state.sessions.filter((session) => {
      const matchesQuery = !normalizedQuery || `${session.subject} ${session.topic}`.toLocaleLowerCase("pt-BR").includes(normalizedQuery);
      const matchesSubject = subject === "all" || session.subject === subject;
      const matchesActivity = activity === "all" || session.activity === activity;
      return matchesQuery && matchesSubject && matchesActivity;
    });
  }, [activity, query, state.sessions, subject]);

  const totalSeconds = visibleSessions.reduce((sum, session) => sum + session.durationSeconds, 0);
  const questionSessions = visibleSessions.filter((session) => session.questionsTotal);
  const questionTotal = questionSessions.reduce((sum, session) => sum + (session.questionsTotal ?? 0), 0);
  const correctTotal = questionSessions.reduce((sum, session) => sum + (session.questionsCorrect ?? 0), 0);
  const accuracy = questionTotal ? Math.round((correctTotal / questionTotal) * 100) : 0;
  const subjects = Array.from(new Set(state.sessions.map((session) => session.subject)));

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Registro de estudos"
        title="Histórico"
        description="Tudo que você estudou, organizado para ser fácil de consultar."
      />

      <section className="history-summary">
        <article><span className="summary-icon"><Clock3 size={19} /></span><div><strong>{formatDuration(totalSeconds)}</strong><small>tempo registrado</small></div></article>
        <article><span className="summary-icon purple"><BookOpen size={19} /></span><div><strong>{visibleSessions.length}</strong><small>sessões de estudo</small></div></article>
        <article><span className="summary-icon orange"><Target size={19} /></span><div><strong>{accuracy || "—"}{accuracy ? "%" : ""}</strong><small>acerto em questões</small></div></article>
      </section>

      <section className="content-card history-card">
        <div className="history-toolbar">
          <label className="search-field">
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar matéria ou assunto" />
          </label>
          <label className="select-field">
            <Filter size={16} />
            <select value={subject} onChange={(event) => setSubject(event.target.value)}>
              <option value="all">Todas as matérias</option>
              {subjects.map((item) => <option value={item} key={item}>{item}</option>)}
            </select>
            <ChevronDown size={15} />
          </label>
          <label className="select-field">
            <select value={activity} onChange={(event) => setActivity(event.target.value as ActivityFilter)}>
              <option value="all">Todas as atividades</option>
              <option value="theory">Teoria</option>
              <option value="questions">Questões</option>
              <option value="review">Revisão</option>
              <option value="other">Outros</option>
            </select>
            <ChevronDown size={15} />
          </label>
        </div>

        <div className="session-list">
          {visibleSessions.map((session) => (
            <article className="session-row" key={session.id}>
              <div className="session-date"><strong>{formatSessionDate(session.date)}</strong><span>{session.source === "timer" ? "Cronômetro" : "Manual"}</span></div>
              <span className="session-symbol" style={{ color: session.color, background: session.softColor }}><BookOpen size={19} /></span>
              <div className="session-copy"><strong>{session.topic}</strong><span>{session.subject}</span></div>
              <span className="activity-pill">{activityLabel(session.activity)}</span>
              {session.questionsTotal ? (
                <span className="question-score"><CheckCircle2 size={15} /> {session.questionsCorrect}/{session.questionsTotal}</span>
              ) : <span className="question-score muted">—</span>}
              <strong className="session-duration">{formatDuration(session.durationSeconds)}</strong>
            </article>
          ))}

          {visibleSessions.length === 0 && (
            <div className="empty-state"><span><History size={25} /></span><strong>Nenhum registro encontrado.</strong><p>Tente ajustar os filtros da busca.</p></div>
          )}
        </div>
      </section>
    </div>
  );
}

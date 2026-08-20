"use client";

import {
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  GripVertical,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";

import { PageHeader } from "./page-header";
import { clampPercent, formatMinutes } from "@/lib/format";
import { useStudy } from "@/providers/study-provider";

function isoDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function currentWeek() {
  const today = new Date();
  const todayKey = isoDate(today);
  const monday = new Date(today);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const formatter = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });

  const days = Array.from({ length: 7 }, (_, index) => {
    const value = new Date(monday);
    value.setDate(monday.getDate() + index);
    const key = isoDate(value);
    const day = formatter.format(value).replace(".", "").slice(0, 3);
    return {
      day: day[0]?.toUpperCase() + day.slice(1),
      date: String(value.getDate()),
      dateIso: key,
      status: key === todayKey ? "today" : key < todayKey ? "done" : "future",
      value,
    };
  });

  const first = days[0].value;
  const last = days[6].value;
  const month = new Intl.DateTimeFormat("pt-BR", { month: "long" });
  const label = first.getMonth() === last.getMonth()
    ? `Semana de ${first.getDate()} a ${last.getDate()} de ${month.format(last)}`
    : `Semana de ${first.getDate()} de ${month.format(first)} a ${last.getDate()} de ${month.format(last)}`;
  return { days, label };
}

export function PlanningView() {
  const { state, adjustSubjectMinutes, reorganizeWeek } = useStudy();
  const [replanned, setReplanned] = useState(false);
  const week = useMemo(() => currentWeek(), []);

  const totalTarget = state.subjects.reduce((sum, subject) => sum + subject.targetMinutes, 0);
  const studyDays = Math.max(1, state.week.filter((day) => day.targetMinutes > 0).length);
  const pendingReviews = state.reviews.filter((review) => review.status === "pending").length;

  const handleReplan = () => {
    reorganizeWeek();
    setReplanned(true);
    window.setTimeout(() => setReplanned(false), 2800);
  };

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={week.label}
        title="Planejamento"
        description="Seu tempo disponível distribuído de forma clara e ajustável."
        action={
          <button className="button button-primary" type="button" onClick={handleReplan}>
            {replanned ? <Check size={17} /> : <RefreshCw size={17} />}
            {replanned ? "Semana reorganizada" : "Reorganizar semana"}
          </button>
        }
      />

      <section className="planner-summary">
        <div>
          <span className="summary-icon"><CalendarDays size={19} /></span>
          <div><strong>{formatMinutes(totalTarget)}</strong><span>planejados</span></div>
        </div>
        <div>
          <span className="summary-icon purple"><Clock3 size={19} /></span>
          <div><strong>{formatMinutes(Math.round(totalTarget / studyDays))}</strong><span>média por dia</span></div>
        </div>
        <div>
          <span className="summary-icon orange"><Sparkles size={19} /></span>
          <div><strong>{pendingReviews} {pendingReviews === 1 ? "revisão" : "revisões"}</strong><span>já reservadas</span></div>
        </div>
      </section>

      <section className="content-card calendar-card">
        <div className="section-heading-row planner-heading">
          <div>
            <span className="section-kicker neutral">Visão semanal</span>
            <h2>Agenda de estudos</h2>
          </div>
          <button className="select-button" type="button">
            Semana atual <ChevronDown size={15} />
          </button>
        </div>

        <div className="week-calendar">
          {week.days.map((weekday) => {
            const dayTasks = state.tasks.filter((task) => task.scheduledDate === weekday.dateIso);
            return (
              <div className={`calendar-day ${weekday.status}`} key={weekday.day}>
                <div className="calendar-day-head">
                  <span>{weekday.day}</span>
                  <strong>{weekday.date}</strong>
                  {weekday.status === "today" && <small>Hoje</small>}
                </div>
                <div className="calendar-day-body">
                  {dayTasks.map((task) => (
                    <article
                      className={`calendar-task${task.status === "completed" ? " complete" : ""}`}
                      key={`${weekday.day}-${task.id}`}
                      style={{ "--task-color": task.color, "--task-soft": task.softColor } as CSSProperties}
                    >
                      <span className="calendar-task-time">{task.durationMinutes}m</span>
                      <strong>{task.subject.replace("Direito ", "")}</strong>
                      <small>{task.topic}</small>
                    </article>
                  ))}
                  {dayTasks.length === 0 && <span className="rest-day">Livre</span>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="planner-lower-grid">
        <section className="content-card allocation-card">
          <div className="section-heading-row">
            <div>
              <span className="section-kicker neutral">Distribuição inteligente</span>
              <h2>Tempo por disciplina</h2>
            </div>
            <span className="soft-badge">Editável</span>
          </div>

          <div className="allocation-list">
            {state.subjects.map((subject) => {
              const percent = clampPercent((subject.targetMinutes / totalTarget) * 100);
              return (
                <article className="allocation-row" key={subject.id}>
                  <GripVertical className="drag-handle" size={17} aria-hidden="true" />
                  <span className="subject-swatch" style={{ background: subject.color }} />
                  <div className="allocation-copy">
                    <div><strong>{subject.shortName}</strong><span>{percent}% da semana</span></div>
                    <div className="progress-track slim"><span style={{ width: `${percent}%`, background: subject.color }} /></div>
                  </div>
                  <div className="minute-stepper">
                    <button type="button" onClick={() => adjustSubjectMinutes(subject.id, -15)} aria-label={`Reduzir tempo de ${subject.name}`}>
                      <Minus size={14} />
                    </button>
                    <strong>{formatMinutes(subject.targetMinutes)}</strong>
                    <button type="button" onClick={() => adjustSubjectMinutes(subject.id, 15)} aria-label={`Aumentar tempo de ${subject.name}`}>
                      <Plus size={14} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <aside className="planner-explainer">
          <div className="explainer-icon"><Sparkles size={21} /></div>
          <span>Como chegamos aqui</span>
          <h2>Seu plano é explicável.</h2>
          <p>Constitucional recebeu mais tempo porque combina alta importância, tópicos pendentes e boa aderência ao seu ritmo.</p>
          <div className="factor-list">
            <div><span>Importância</span><strong>40%</strong></div>
            <div><span>Dificuldade</span><strong>30%</strong></div>
            <div><span>Cobertura</span><strong>20%</strong></div>
            <div><span>Recência</span><strong>10%</strong></div>
          </div>
        </aside>
      </div>
    </div>
  );
}

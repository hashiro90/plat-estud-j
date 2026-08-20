"use client";

import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import Link from "next/link";

import { PageHeader } from "./page-header";
import { ProgressRing } from "./progress-ring";
import { activityLabel, formatLongDate, formatMinutes } from "@/lib/format";
import { useStudy } from "@/providers/study-provider";

export function TodayDashboard() {
  const {
    state,
    activeTask,
    startTimer,
    completeTask,
    completeReview,
  } = useStudy();

  const pendingTasks = state.tasks.filter((task) => task.status === "pending");
  const focusTask = pendingTasks[0];
  const pendingReviews = state.reviews.filter((review) => review.status === "pending");
  const completedWeekMinutes = state.week.reduce((sum, day) => sum + day.minutes, 0);
  const goalProgress = (completedWeekMinutes / state.weeklyGoalMinutes) * 100;
  const timerBusy = state.timer.status !== "idle";
  const taskIsActive = activeTask?.id === focusTask?.id;

  return (
    <div className="page-stack today-page">
      <PageHeader
        eyebrow={formatLongDate()}
        title="Bom dia! Seu foco começa aqui."
        description="Um passo de cada vez — a semana já está organizada."
        action={
          <button className="icon-button desktop-only" type="button" aria-label="Notificações">
            <Bell size={20} />
            <span className="notification-dot" />
          </button>
        }
      />

      <div className="dashboard-layout">
        <div className="dashboard-primary">
          {focusTask && (
            <section className="focus-card" aria-labelledby="focus-title">
              <div className="focus-glow" aria-hidden="true" />
              <div className="focus-card-header">
                <span className="section-kicker">
                  <Sparkles size={15} />
                  Foco do dia
                </span>
                <span className="status-chip">{focusTask.scheduledLabel}</span>
              </div>
              <div className="focus-card-body">
                <div className="subject-symbol" style={{ background: focusTask.softColor, color: focusTask.color }}>
                  <BookOpen size={25} />
                </div>
                <div className="focus-copy">
                  <p>{focusTask.subject}</p>
                  <h2 id="focus-title">{focusTask.topic}</h2>
                  <div className="focus-meta">
                    <span>
                      <Clock3 size={15} />
                      {focusTask.durationMinutes} min
                    </span>
                    <span className="meta-divider" />
                    <span>{activityLabel(focusTask.activity)}</span>
                  </div>
                </div>
              </div>
              <div className="focus-card-footer">
                <button
                  className="button button-primary focus-button"
                  type="button"
                  disabled={timerBusy && !taskIsActive}
                  onClick={() => !timerBusy && startTimer(focusTask.id)}
                >
                  <Play size={17} fill="currentColor" />
                  {taskIsActive ? "Foco em andamento" : timerBusy ? "Outro foco ativo" : "Iniciar foco"}
                </button>
                <button className="button button-ghost" type="button" onClick={() => completeTask(focusTask.id)}>
                  <Check size={17} />
                  Marcar como feito
                </button>
              </div>
            </section>
          )}

          <section className="content-card task-list-card">
            <div className="section-heading-row">
              <div>
                <span className="section-kicker neutral">Seu roteiro</span>
                <h2>Próximos estudos</h2>
              </div>
              <Link className="text-link" href="/planejamento">
                Ver semana <ArrowRight size={15} />
              </Link>
            </div>

            <div className="task-list">
              {state.tasks.map((task, index) => (
                <article className={`task-row${task.status === "completed" ? " completed" : ""}`} key={task.id}>
                  <button
                    className="task-check"
                    type="button"
                    onClick={() => completeTask(task.id)}
                    aria-label={task.status === "completed" ? `Reabrir ${task.topic}` : `Concluir ${task.topic}`}
                  >
                    {task.status === "completed" ? <Check size={15} /> : <span>{index + 1}</span>}
                  </button>
                  <span className="task-accent" style={{ background: task.color }} />
                  <div className="task-copy">
                    <strong>{task.topic}</strong>
                    <span>{task.subject}</span>
                  </div>
                  <div className="task-meta">
                    <span>{activityLabel(task.activity)}</span>
                    <strong>{task.durationMinutes} min</strong>
                  </div>
                  {task.status === "pending" && (
                    <button
                      className="icon-button subtle"
                      type="button"
                      onClick={() => !timerBusy && startTimer(task.id)}
                      disabled={timerBusy}
                      aria-label={`Iniciar ${task.topic}`}
                    >
                      <Play size={16} fill="currentColor" />
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className="insight-card">
            <div className="insight-icon">
              <Sparkles size={20} />
            </div>
            <div>
              <span>Leitura da sua semana</span>
              <strong>Você rende melhor em blocos de 45–55 minutos.</strong>
              <p>O planejamento já priorizou blocos desse tamanho nos dias mais livres.</p>
            </div>
            <button className="icon-button subtle" type="button" aria-label="Entender recomendação">
              <CircleHelp size={18} />
            </button>
          </section>
        </div>

        <aside className="dashboard-sidebar">
          <section className="content-card weekly-goal-card">
            <div className="section-heading-row compact">
              <div>
                <span className="section-kicker neutral">Esta semana</span>
                <h2>Meta de estudos</h2>
              </div>
              <Target size={20} />
            </div>
            <div className="weekly-goal-summary">
              <ProgressRing
                value={goalProgress}
                size="large"
                label={formatMinutes(completedWeekMinutes)}
                sublabel={`de ${formatMinutes(state.weeklyGoalMinutes)}`}
              />
              <div className="goal-copy">
                <strong>{Math.round(goalProgress)}%</strong>
                <span>da meta concluída</span>
                <p>Faltam {formatMinutes(Math.max(0, state.weeklyGoalMinutes - completedWeekMinutes))}</p>
              </div>
            </div>

            <div className="week-bars" aria-label="Minutos estudados por dia">
              {state.week.map((day) => {
                const height = Math.max(10, Math.min(100, (day.minutes / 130) * 100));
                return (
                  <div className={`week-bar-column${day.isToday ? " today" : ""}`} key={day.day}>
                    <div className="week-bar-track">
                      <span style={{ height: `${height}%` }} />
                    </div>
                    <small>{day.day}</small>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="content-card reviews-preview-card">
            <div className="section-heading-row compact">
              <div>
                <span className="section-kicker neutral">
                  <RotateCcw size={14} /> Revisões
                </span>
                <h2>{pendingReviews.length} pedem atenção</h2>
              </div>
              <Link className="round-link" href="/revisoes" aria-label="Ver todas as revisões">
                <ChevronRight size={18} />
              </Link>
            </div>

            <div className="review-preview-list">
              {pendingReviews.slice(0, 2).map((review) => (
                <article className="review-preview" key={review.id}>
                  <span className="review-dot" style={{ background: review.color }} />
                  <div>
                    <strong>{review.topic}</strong>
                    <span>{review.subject}</span>
                  </div>
                  <button
                    className="mini-check"
                    type="button"
                    onClick={() => completeReview(review.id)}
                    aria-label={`Concluir revisão de ${review.topic}`}
                  >
                    <Check size={14} />
                  </button>
                </article>
              ))}
            </div>
            <Link className="button button-soft full-width" href="/revisoes">
              Organizar revisões
            </Link>
          </section>

          <section className="streak-card">
            <div className="streak-topline">
              <span className="streak-icon">
                <Flame size={21} fill="currentColor" />
              </span>
              <div>
                <strong>{state.currentStreak} dias de constância</strong>
                <span>Seu melhor ritmo até agora</span>
              </div>
            </div>
            <div className="streak-days" aria-label="Constância dos últimos sete dias">
              {["S", "T", "Q", "Q", "S", "S", "D"].map((day, index) => (
                <span className={index < 5 ? "done" : index === 5 ? "today" : ""} key={`${day}-${index}`}>
                  {index < 5 ? <Check size={12} /> : day}
                </span>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

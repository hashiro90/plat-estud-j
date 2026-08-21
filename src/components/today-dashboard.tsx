"use client";

import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Flame,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ManualSessionModal } from "@/components/manual-session-modal";
import { PageHeader } from "@/components/page-header";
import { ProgressRing } from "@/components/progress-ring";
import { activityLabel, formatLongDate, formatMinutes } from "@/lib/format";
import { useStudy } from "@/providers/study-provider";

export function TodayDashboard() {
  const { state, activeTask, startTimer, completeTask } = useStudy();
  const [manualOpen, setManualOpen] = useState(false);

  if (!state.plan || !state.planId) {
    return (
      <div className="page-stack today-page">
        <PageHeader eyebrow={formatLongDate()} title="Seu espaço está pronto." description="Crie um plano com seus próprios dados para começar — nenhum conteúdo demonstrativo será adicionado." />
        <section className="first-action-card">
          <span className="first-action-icon"><Sparkles size={24} /></span>
          <small>Primeira ação</small>
          <h2>Transforme seu objetivo em uma semana possível.</h2>
          <p>Informe o que você precisa estudar e quanto tempo realmente tem. Leva poucos minutos e tudo poderá ser editado depois.</p>
          <Link className="button button-primary" href="/planejamento"><Plus size={17} /> Criar meu plano</Link>
          <div className="first-action-steps"><span><strong>1</strong>Objetivo</span><i /><span><strong>2</strong>Matérias</span><i /><span><strong>3</strong>Semana</span></div>
        </section>
      </div>
    );
  }

  const pendingTasks = state.tasks.filter((task) => task.status === "pending");
  const focusTask = pendingTasks[0];
  const weekDates = new Set(state.week.map((day) => day.date));
  const weekTasks = state.tasks.filter((task) => weekDates.has(task.scheduledDate) && task.status !== "skipped");
  const pendingReviews = state.reviews.filter((review) => review.status === "pending");
  const completedWeekMinutes = state.week.reduce((sum, day) => sum + day.minutes, 0);
  const goalProgress = state.weeklyGoalMinutes ? (completedWeekMinutes / state.weeklyGoalMinutes) * 100 : 0;
  const timerBusy = state.timer.status !== "idle";
  const taskIsActive = activeTask?.id === focusTask?.id;
  const averageSessionMinutes = state.sessions.length
    ? Math.round(state.sessions.reduce((sum, session) => sum + session.durationSeconds, 0) / state.sessions.length / 60)
    : 0;

  return (
    <div className="page-stack today-page">
      <PageHeader
        eyebrow={formatLongDate()}
        title="Seu foco começa aqui."
        description={state.subjects.length ? "Veja o próximo bloco, registre o que aconteceu e ajuste sem culpa." : "Adicione matérias ao plano para gerar seu primeiro roteiro."}
        action={<button className="button button-primary" type="button" onClick={() => setManualOpen(true)} disabled={!state.subjects.length || timerBusy} title={timerBusy ? "Conclua ou descarte o foco atual antes de registrar outra sessão" : undefined}><Plus size={17} /> Registrar estudo</button>}
      />

      <div className="dashboard-layout">
        <div className="dashboard-primary">
          {focusTask ? (
            <section className="focus-card" aria-labelledby="focus-title">
              <div className="focus-glow" aria-hidden="true" />
              <div className="focus-card-header"><span className="section-kicker"><Sparkles size={15} /> Próxima ação</span><span className="status-chip">{focusTask.scheduledLabel}</span></div>
              <div className="focus-card-body">
                <div className="subject-symbol" style={{ background: focusTask.softColor, color: focusTask.color }}><BookOpen size={25} /></div>
                <div className="focus-copy"><p>{focusTask.subject}</p><h2 id="focus-title">{focusTask.topic}</h2><div className="focus-meta"><span><Clock3 size={15} />{focusTask.durationMinutes} min</span><span className="meta-divider" /><span>{activityLabel(focusTask.activity)}</span>{focusTask.locked && <><span className="meta-divider" /><span>Protegido</span></>}</div></div>
              </div>
              <div className="focus-card-footer">
                {focusTask.reviewOccurrenceId ? (
                  <Link className="button button-primary focus-button" href="/revisoes"><RotateCcw size={17} /> Abrir revisão</Link>
                ) : (
                  <>
                    <button className="button button-primary focus-button" type="button" disabled={timerBusy && !taskIsActive} onClick={() => !timerBusy && startTimer(focusTask.id)}><Play size={17} fill="currentColor" />{taskIsActive ? "Foco em andamento" : timerBusy ? "Outro foco ativo" : "Iniciar foco"}</button>
                    <button className="button button-ghost" type="button" onClick={() => completeTask(focusTask.id)} disabled={timerBusy}><Check size={17} />{taskIsActive ? "Conclua pelo cronômetro" : timerBusy ? "Outro foco em andamento" : "Marcar como feito"}</button>
                  </>
                )}
              </div>
            </section>
          ) : (
            <section className="focus-card empty-focus-card">
              <span className="section-kicker"><Sparkles size={15} /> Próxima ação</span>
              <div className="empty-focus-copy"><span><BookOpen size={25} /></span><h2>{state.subjects.length ? "Sua agenda ainda está vazia." : "Adicione as matérias do seu plano."}</h2><p>{state.subjects.length ? "Gere uma semana ou registre um estudo avulso — você escolhe por onde começar." : "Defina importância e dificuldade para a distribuição fazer sentido."}</p></div>
              <div className="focus-card-footer"><Link className="button button-primary" href="/planejamento">{state.subjects.length ? "Montar minha semana" : "Adicionar matérias"}<ArrowRight size={16} /></Link>{state.subjects.length > 0 && <button className="button button-ghost" type="button" onClick={() => setManualOpen(true)}>Registrar estudo</button>}</div>
            </section>
          )}

          <section className="content-card task-list-card">
            <div className="section-heading-row"><div><span className="section-kicker neutral">Seu roteiro</span><h2>Blocos da semana</h2></div><Link className="text-link" href="/planejamento">Editar plano <ArrowRight size={15} /></Link></div>
            <div className="task-list">
              {weekTasks.slice(0, 8).map((task, index) => {
                const canToggle = !task.reviewOccurrenceId && (task.status !== "completed" || task.completedMinutes === 0);
                const scheduleLabel = new Intl.DateTimeFormat("pt-BR", {
                  weekday: "short",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: state.timezone,
                }).format(new Date(task.scheduledAt));
                return (
                <article className={`task-row${task.status === "completed" ? " completed" : ""}`} key={task.id}>
                  <button className="task-check" type="button" onClick={() => completeTask(task.id)} disabled={!canToggle || activeTask?.id === task.id} aria-label={task.reviewOccurrenceId ? `Conclua ${task.topic}, ${scheduleLabel}, pela fila de revisões` : task.status === "completed" ? canToggle ? `Reabrir ${task.topic}, ${scheduleLabel}` : `${task.topic}, ${scheduleLabel}, concluído com sessão registrada` : `Concluir ${task.topic}, ${scheduleLabel}`}>{task.status === "completed" ? <Check size={15} /> : <span>{index + 1}</span>}</button>
                  <span className="task-accent" style={{ background: task.color }} />
                  <div className="task-copy"><strong>{task.topic}</strong><span>{task.subject}</span></div>
                  <div className="task-meta"><span className="task-schedule">{scheduleLabel}</span><span className="task-activity">{activityLabel(task.activity)}</span><strong>{task.durationMinutes} min</strong></div>
                  {task.status === "pending" && (task.reviewOccurrenceId ? <Link className="icon-button subtle" href="/revisoes" aria-label={`Abrir revisão de ${task.topic}, ${scheduleLabel}`}><RotateCcw size={16} /></Link> : <button className="icon-button subtle" type="button" onClick={() => !timerBusy && startTimer(task.id)} disabled={timerBusy} aria-label={`Iniciar ${task.topic}, ${scheduleLabel}`}><Play size={16} fill="currentColor" /></button>)}
                </article>
                );
              })}
              {weekTasks.length === 0 && <div className="empty-state compact-empty"><span><BookOpen size={24} /></span><strong>Nenhum bloco agendado nesta semana.</strong><p>Abra Meu plano para gerar ou adicionar tarefas manualmente.</p></div>}
            </div>
          </section>

          <section className="insight-card honest-insight-card">
            <div className="insight-icon"><Sparkles size={20} /></div>
            <div><span>Leitura dos seus dados</span>{state.sessions.length ? <><strong>Sua média real é de {averageSessionMinutes} minutos por sessão.</strong><p>Calculada com {state.sessions.length} {state.sessions.length === 1 ? "registro" : "registros"} dos últimos 90 dias neste plano.</p></> : <><strong>Registre algumas sessões para descobrir seu ritmo.</strong><p>Os insights só aparecem quando houver dados suficientes — sem estimativas inventadas.</p></>}</div>
          </section>
        </div>

        <aside className="dashboard-sidebar">
          <section className="content-card weekly-goal-card">
            <div className="section-heading-row compact"><div><span className="section-kicker neutral">Esta semana</span><h2>Meta de estudos</h2></div><Target size={20} /></div>
            <div className="weekly-goal-summary"><ProgressRing value={goalProgress} size="large" label={formatMinutes(completedWeekMinutes)} sublabel={`de ${formatMinutes(state.weeklyGoalMinutes)}`} /><div className="goal-copy"><strong>{Math.round(Math.min(100, goalProgress))}%</strong><span>da meta concluída</span><p>Faltam {formatMinutes(Math.max(0, state.weeklyGoalMinutes - completedWeekMinutes))}</p></div></div>
            <div className="week-bars" aria-label="Minutos estudados por dia">{state.week.map((day) => { const maxTarget = Math.max(...state.week.map((item) => Math.max(item.targetMinutes, item.minutes)), 1); const height = Math.max(day.minutes ? 8 : 0, Math.min(100, (day.minutes / maxTarget) * 100)); return <div className={`week-bar-column${day.isToday ? " today" : ""}`} key={day.date}><div className="week-bar-track"><span style={{ height: `${height}%` }} /></div><small>{day.day}</small></div>; })}</div>
          </section>

          <section className="content-card reviews-preview-card">
            <div className="section-heading-row compact"><div><span className="section-kicker neutral"><RotateCcw size={14} /> Revisões</span><h2>{pendingReviews.length} {pendingReviews.length === 1 ? "pendente" : "pendentes"}</h2></div><Link className="round-link" href="/revisoes" aria-label="Ver todas as revisões"><ChevronRight size={18} /></Link></div>
            <div className="review-preview-list">{pendingReviews.slice(0, 3).map((review) => <article className="review-preview" key={review.id}><span className="review-dot" style={{ background: review.color }} /><div><strong>{review.topic}</strong><span>{review.dueLabel} · {review.subject}</span></div></article>)}</div>
            {pendingReviews.length === 0 && <p className="small-empty-copy">Nenhuma revisão pede atenção agora.</p>}
            <Link className="button button-soft full-width" href="/revisoes">Abrir fila de revisões</Link>
          </section>

          <section className="streak-card">
            <div className="streak-topline"><span className="streak-icon"><Flame size={21} fill="currentColor" /></span><div><strong>{state.currentStreak} {state.currentStreak === 1 ? "dia" : "dias"} de constância</strong><span>Conta a partir de 10 minutos no dia</span></div></div>
            <div className="streak-days" aria-label="Constância desta semana">{state.week.map((day) => <span className={day.minutes >= 10 ? "done" : day.isToday ? "today" : ""} key={day.date}>{day.minutes >= 10 ? <Check size={12} /> : day.day.slice(0, 1)}</span>)}</div>
          </section>
        </aside>
      </div>

      <ManualSessionModal open={manualOpen} onClose={() => setManualOpen(false)} planId={state.planId} subjects={state.subjects} topics={state.topics} />
    </div>
  );
}

"use client";

import {
  CalendarDays,
  Check,
  Clock3,
  Edit3,
  Info,
  LoaderCircle,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";

import {
  createTaskAction,
  generateWeekAction,
  skipTaskAction,
  toggleTaskLockAction,
  updateTaskAction,
} from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { Modal } from "@/components/modal";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { activityLabel, formatMinutes } from "@/lib/format";
import type { PlanTopic, PlanningExplanation, StudyTask, SubjectPlan, WeekMetric } from "@/lib/types";

function datetimeLocal(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function defaultTime(date: string) {
  return `${date}T08:00`;
}

function TaskForm({
  planId,
  task,
  initialDate,
  subjects,
  topics,
  pending,
  onSave,
  onCancel,
}: {
  planId: string;
  task: StudyTask | null;
  initialDate: string;
  subjects: SubjectPlan[];
  topics: PlanTopic[];
  pending: boolean;
  onSave: (operation: () => ReturnType<typeof createTaskAction> | ReturnType<typeof updateTaskAction>) => void;
  onCancel: () => void;
}) {
  const [subjectId, setSubjectId] = useState(task?.subjectId ?? subjects[0]?.id ?? "");
  const subjectTopics = topics.filter((topic) => topic.subjectId === subjectId);
  const [topicId, setTopicId] = useState(task?.topicId ?? "");
  const [activity, setActivity] = useState(task?.activity ?? "theory");
  const [durationMinutes, setDurationMinutes] = useState(task?.durationMinutes ?? 25);
  const [scheduledAt, setScheduledAt] = useState(task ? datetimeLocal(task.scheduledAt) : defaultTime(initialDate));
  const [locked, setLocked] = useState(task?.locked ?? false);
  const linkedReview = Boolean(task?.reviewOccurrenceId);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const iso = new Date(scheduledAt).toISOString();
    if (task) {
      onSave(() => updateTaskAction({ taskId: task.id, subjectId, topicId: topicId || null, activity, durationMinutes, scheduledAt: iso, locked }));
    } else {
      onSave(() => createTaskAction({ planId, subjectId, topicId: topicId || null, activity, durationMinutes, scheduledAt: iso, locked }));
    }
  }

  return (
    <form className="workspace-form" onSubmit={submit}>
      <div className="form-grid two-columns">
        <label className="field">
          <span>Matéria</span>
          <select value={subjectId} onChange={(event) => { setSubjectId(event.target.value); setTopicId(""); }} required disabled={linkedReview}>
            {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Tópico <small>opcional</small></span>
          <select value={topicId} onChange={(event) => setTopicId(event.target.value)} disabled={linkedReview}>
            <option value="">Sessão livre</option>
            {subjectTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Atividade</span>
          <select value={activity} onChange={(event) => setActivity(event.target.value as typeof activity)} disabled={linkedReview}>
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
          <span>Data e hora</span>
          <input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} required />
        </label>
        <label className="check-field span-two">
          <input type="checkbox" checked={locked} onChange={(event) => setLocked(event.target.checked)} />
          <span><strong>Proteger este bloco</strong><small>O replanejamento não moverá nem substituirá esta tarefa.</small></span>
        </label>
      </div>
      {linkedReview && <div className="algorithm-note"><Info size={16} /><p>Este bloco pertence à fila de revisões. Você pode alterar horário, duração e proteção; matéria, tópico e atividade permanecem vinculados à ocorrência.</p></div>}
      <div className="form-actions">
        <button className="button button-ghost" type="button" onClick={onCancel}>Cancelar</button>
        <button className="button button-primary" type="submit" disabled={pending || !subjectId}>{pending ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />} {task ? "Salvar bloco" : "Adicionar bloco"}</button>
      </div>
    </form>
  );
}

export function WeekEditor({
  planId,
  subjects,
  topics,
  tasks,
  week,
  explanation,
  timezone,
}: {
  planId: string;
  subjects: SubjectPlan[];
  topics: PlanTopic[];
  tasks: StudyTask[];
  week: WeekMetric[];
  explanation: PlanningExplanation | null;
  timezone: string;
}) {
  const [taskModal, setTaskModal] = useState<{ task: StudyTask | null; date: string } | null>(null);
  const [skipTarget, setSkipTarget] = useState<StudyTask | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const { pending, feedback, setFeedback, run } = useActionFeedback();
  const weekStart = week[0]?.date ?? "";
  const weekEnd = week.at(-1)?.date ?? "";
  const weekTasks = useMemo(() => tasks.filter((task) => task.scheduledDate >= weekStart && task.scheduledDate <= weekEnd && task.status !== "skipped"), [tasks, weekEnd, weekStart]);
  const totalMinutes = weekTasks.reduce((sum, task) => sum + task.durationMinutes, 0);
  const completedMinutes = weekTasks.filter((task) => task.status === "completed").reduce((sum, task) => sum + task.durationMinutes, 0);
  const todayIndex = week.findIndex((day) => day.isToday);
  const availableDays = todayIndex >= 0 ? week.slice(todayIndex) : week;
  const totalAvailable = availableDays.reduce((sum, day) => sum + day.targetMinutes, 0);

  useEffect(() => {
    const calendar = calendarRef.current;
    const today = calendar?.querySelector<HTMLElement>("[data-today='true']");
    if (!calendar || !today || calendar.scrollWidth <= calendar.clientWidth) return;

    const calendarLeft = calendar.getBoundingClientRect().left;
    const todayLeft = today.getBoundingClientRect().left;
    calendar.scrollLeft = Math.max(0, calendar.scrollLeft + todayLeft - calendarLeft - 12);
  }, [weekStart]);

  function saveTask<T>(operation: () => Promise<import("@/lib/action-result").ActionResult<T>>) {
    run(operation, () => setTaskModal(null));
  }

  function openTaskModal(task: StudyTask | null, date: string) {
    setFeedback(null);
    setTaskModal({ task, date });
  }

  function closeTaskModal() {
    setFeedback(null);
    setTaskModal(null);
  }

  function openSkipModal(task: StudyTask) {
    setFeedback(null);
    setSkipTarget(task);
  }

  function closeSkipModal() {
    setFeedback(null);
    setSkipTarget(null);
  }

  function openGenerateModal() {
    setFeedback(null);
    setGenerateOpen(true);
  }

  function closeGenerateModal() {
    setFeedback(null);
    setGenerateOpen(false);
  }

  function skipTask() {
    if (!skipTarget) return;
    run(() => skipTaskAction(skipTarget.id), () => setSkipTarget(null));
  }

  function generateWeek() {
    run(() => generateWeekAction(planId), () => setGenerateOpen(false));
  }

  const weekLabel = weekStart && weekEnd
    ? `${new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(`${weekStart}T12:00:00Z`))} – ${new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(`${weekEnd}T12:00:00Z`))}`
    : "Semana atual";

  return (
    <div className="week-editor-stack">
      {!taskModal && !skipTarget && !generateOpen && <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />}
      <section className="planner-summary modern-summary">
        <div><span className="summary-icon"><CalendarDays size={19} /></span><div><strong>{formatMinutes(totalMinutes)}</strong><span>agendados</span></div></div>
        <div><span className="summary-icon purple"><Clock3 size={19} /></span><div><strong>{formatMinutes(totalAvailable)}</strong><span>{todayIndex >= 0 ? "disponíveis a partir de hoje" : "disponíveis"}</span></div></div>
        <div><span className="summary-icon orange"><Check size={19} /></span><div><strong>{formatMinutes(completedMinutes)}</strong><span>concluídos</span></div></div>
      </section>

      <section className="content-card calendar-card editable-calendar-card">
        <div className="section-heading-row planner-heading">
          <div><span className="section-kicker neutral">{weekLabel}</span><h2>Agenda de estudos</h2><p className="section-description">Selecione um bloco para editar. Em telas menores, deslize a agenda para ver os outros dias.</p></div>
          <div className="header-action-group">
            <button className="button button-soft" type="button" onClick={() => openTaskModal(null, week.find((day) => day.isToday)?.date ?? weekStart)} disabled={!subjects.length}><Plus size={16} /> Bloco manual</button>
            <button
              className="button button-primary"
              type="button"
              onClick={() => weekTasks.length ? openGenerateModal() : generateWeek()}
              disabled={pending || !subjects.length}
            >
              {pending ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />}
              {weekTasks.length ? "Regerar semana" : "Gerar semana"}
            </button>
          </div>
        </div>

        {subjects.length === 0 ? (
          <div className="empty-state generous"><span><CalendarDays size={25} /></span><strong>Cadastre matérias primeiro.</strong><p>A agenda usa seus pesos, tópicos e disponibilidade para distribuir blocos.</p></div>
        ) : (
          <div ref={calendarRef} className="week-calendar editable-week-calendar" role="region" aria-label="Agenda da semana; use as setas horizontais para ver os outros dias" tabIndex={0}>
            {week.map((day) => {
              const dayTasks = weekTasks.filter((task) => task.scheduledDate === day.date);
              const dateNumber = Number(day.date.slice(-2));
              const fullDayLabel = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day.date}T12:00:00Z`));
              return (
                <div className={`calendar-day${day.isToday ? " today" : ""}`} key={day.date} data-today={day.isToday || undefined}>
                  <div className="calendar-day-head"><span>{day.day}</span><strong>{dateNumber}</strong>{day.isToday && <small>Hoje</small>}</div>
                  <div className="calendar-day-capacity"><span style={{ width: `${Math.min(100, day.targetMinutes ? (dayTasks.reduce((sum, task) => sum + task.durationMinutes, 0) / day.targetMinutes) * 100 : 0)}%` }} /><small>{day.targetMinutes ? `${day.targetMinutes} min` : "Livre"}</small></div>
                  <div className="calendar-day-body">
                    {dayTasks.map((task) => (
                      <article className={`calendar-task interactive${task.status === "completed" ? " complete" : ""}`} key={task.id} style={{ "--task-color": task.color, "--task-soft": task.softColor } as CSSProperties}>
                        <button className="task-main-button" type="button" onClick={() => openTaskModal(task, day.date)} aria-label={`Editar ${task.topic} em ${fullDayLabel}`}>
                          <span className="calendar-task-time">{task.durationMinutes}m</span>
                          <strong>{task.subject}</strong>
                          <small>{task.topic}</small>
                          <em>{activityLabel(task.activity)}{task.status === "completed" ? " · concluído" : ""}</em>
                        </button>
                        <div className="calendar-task-actions">
                          <button type="button" onClick={() => run(() => toggleTaskLockAction(task.id, !task.locked))} aria-label={`${task.locked ? "Desproteger" : "Proteger"} bloco de ${task.topic}`}>{task.locked ? <Lock size={13} /> : <LockOpen size={13} />}</button>
                          <button type="button" onClick={() => openTaskModal(task, day.date)} aria-label={`Editar bloco de ${task.topic}`}><Edit3 size={13} /></button>
                          {task.status !== "completed" && <button type="button" onClick={() => openSkipModal(task)} aria-label={`Descartar bloco de ${task.topic}`}><Trash2 size={13} /></button>}
                        </div>
                      </article>
                    ))}
                    <button className="add-day-task" type="button" onClick={() => openTaskModal(null, day.date)} disabled={!subjects.length} aria-label={`Adicionar bloco em ${fullDayLabel}`}><Plus size={13} /> adicionar</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="content-card planning-explanation-card">
        <div className="card-title-row">
          <div className="card-title-icon"><Sparkles size={19} /></div>
          <div><span>Planejamento explicável</span><h2>Por que cada matéria recebeu esse tempo?</h2></div>
        </div>
        {explanation ? (
          <>
            <div className="explanation-metrics">
              <div><span>Capacidade lida</span><strong>{formatMinutes(explanation.availableMinutes)}</strong></div>
              <div><span>Blocos gerados</span><strong>{explanation.generatedTasks}</strong></div>
              <div><span>Revisões priorizadas</span><strong>{explanation.reviewTasks}</strong></div>
              <div><span>Algoritmo</span><strong>{explanation.algorithmVersion}</strong></div>
            </div>
            <div className="allocation-explanation-list">
              {explanation.allocations.map((allocation) => {
                const subject = subjects.find((item) => item.id === allocation.subjectId);
                if (!subject) return null;
                return (
                  <article key={allocation.subjectId}>
                    <span className="subject-swatch" style={{ background: subject.color }} />
                    <div><strong>{subject.name}</strong><span>Prioridade {Math.round(allocation.priorityScore * 100)} / 100</span></div>
                    <div className="progress-track slim"><span style={{ width: `${Math.min(100, allocation.priorityScore * 100)}%`, background: subject.color }} /></div>
                    <strong>{formatMinutes(allocation.allocatedMinutes)}</strong>
                  </article>
                );
              })}
            </div>
            <div className="algorithm-note"><Info size={16} /><p>{explanation.planningMode === "cycle" ? "Modo ciclo: as matérias seguem a ordem configurada e a sequência recomeça ao chegar ao fim." : "Modo semanal: importância 40% · dificuldade 30% · tópicos pendentes 20% · tempo desde o último estudo 10%."} Blocos concluídos e protegidos são preservados.</p></div>
          </>
        ) : (
          <div className="empty-state compact-empty"><span><Sparkles size={24} /></span><strong>A explicação aparecerá após a primeira geração.</strong><p>O cálculo usa somente as configurações deste plano.</p></div>
        )}
      </section>

      <p className="timezone-footnote">Horários exibidos no fuso <strong>{timezone}</strong>.</p>

      <Modal open={taskModal !== null} onClose={closeTaskModal} title={taskModal?.task ? "Editar bloco" : "Adicionar bloco"} description="Mover e redimensionar aqui atualiza a agenda imediatamente.">
        <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
        {taskModal && <TaskForm key={taskModal.task?.id ?? taskModal.date} planId={planId} task={taskModal.task} initialDate={taskModal.date} subjects={subjects} topics={topics} pending={pending} onSave={saveTask} onCancel={closeTaskModal} />}
      </Modal>

      <Modal open={skipTarget !== null} onClose={closeSkipModal} title="Descartar este bloco?" description="A ação não apaga sessões já registradas." size="small">
        <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
        <div className="confirm-copy"><strong>{skipTarget?.topic}</strong><p>O bloco deixa a agenda e não será considerado concluído.</p></div>
        <div className="form-actions"><button className="button button-ghost" type="button" onClick={closeSkipModal}>Cancelar</button><button className="button button-danger" type="button" onClick={skipTask} disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />} Descartar</button></div>
      </Modal>

      <Modal open={generateOpen} onClose={closeGenerateModal} title="Regerar a semana?" description="O planejador recalculará os blocos usando suas configurações atuais." size="small">
        <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
        <div className="confirm-copy">
          <strong>O que será preservado</strong>
          <p>Tarefas concluídas ou protegidas permanecem no lugar. Blocos pendentes e desprotegidos serão substituídos.</p>
        </div>
        <div className="form-actions">
          <button className="button button-ghost" type="button" onClick={closeGenerateModal}>Cancelar</button>
          <button className="button button-primary" type="button" onClick={generateWeek} disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />} Regerar</button>
        </div>
      </Modal>
    </div>
  );
}

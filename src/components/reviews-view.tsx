"use client";

import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MoreHorizontal,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";

import { completeReviewAction, rescheduleReviewAction, skipReviewAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { Modal } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { ReviewBucket, ReviewItem } from "@/lib/types";
import { useStudy } from "@/providers/study-provider";

type ReviewFilter = "all" | ReviewBucket;

const filters: Array<{ value: ReviewFilter; label: string }> = [
  { value: "all", label: "Todas" },
  { value: "overdue", label: "Atrasadas" },
  { value: "today", label: "Hoje" },
  { value: "upcoming", label: "Próximas" },
];

const bucketCopy: Record<ReviewBucket, { label: string; className: string }> = {
  overdue: { label: "Atrasada", className: "danger" },
  today: { label: "Para hoje", className: "today" },
  upcoming: { label: "Em breve", className: "future" },
};

function tomorrowLocal() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function nowLocal() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function ReviewsView() {
  const { state } = useStudy();
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [completeTarget, setCompleteTarget] = useState<ReviewItem | null>(null);
  const [rating, setRating] = useState<"difficult" | "normal" | "easy">("normal");
  const [duration, setDuration] = useState(10);
  const [rescheduleTarget, setRescheduleTarget] = useState<ReviewItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleMinimum, setRescheduleMinimum] = useState("");
  const [skipTarget, setSkipTarget] = useState<ReviewItem | null>(null);
  const { pending: actionPending, feedback, setFeedback, run } = useActionFeedback();

  const pending = state.reviews.filter((review) => review.status === "pending");
  const visibleReviews = useMemo(() => pending.filter((review) => filter === "all" || review.bucket === filter), [filter, pending]);
  const completed = state.reviews.filter((review) => review.status === "completed").length;
  const urgentCount = pending.filter((review) => review.bucket !== "upcoming").length;
  const suggestedMinutes = urgentCount * Math.min(15, state.plan?.minimumBlockMinutes ?? 15);
  const timerBusy = state.timer.status !== "idle";

  if (!state.planId || !state.plan) {
    return <div className="page-stack"><PageHeader eyebrow="Memória em dia" title="Revisões" description="Crie um plano para configurar seus intervalos e começar a fila." /><div className="content-card empty-state generous"><span><RotateCcw size={26} /></span><strong>A fila nasce dos seus estudos.</strong><p>Ao registrar uma sessão com tópico, o Atlas agenda as próximas revisões.</p><Link className="button button-primary" href="/planejamento">Criar plano</Link></div></div>;
  }

  function openComplete(review: ReviewItem) {
    if (timerBusy) return;
    setFeedback(null);
    setCompleteTarget(review);
    setRating("normal");
    setDuration(10);
  }

  function closeComplete() {
    setCompleteTarget(null);
    setFeedback(null);
  }

  function closeReschedule() {
    setRescheduleTarget(null);
    setFeedback(null);
  }

  function closeSkip() {
    setSkipTarget(null);
    setFeedback(null);
  }

  function complete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!completeTarget) return;
    run(() => completeReviewAction(completeTarget.id, rating, duration), () => setCompleteTarget(null));
  }

  function reschedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rescheduleTarget) return;
    run(() => rescheduleReviewAction(rescheduleTarget.id, new Date(rescheduleDate).toISOString()), () => setRescheduleTarget(null));
  }

  function skip() {
    if (!skipTarget) return;
    run(() => skipReviewAction(skipTarget.id), () => setSkipTarget(null));
  }

  return (
    <div className="page-stack">
      <PageHeader eyebrow="Memória em dia" title="Revisões" description="Conclua, classifique, reagende ou ignore cada item de forma explícita." />
      {!completeTarget && !rescheduleTarget && !skipTarget && <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />}

      <section className="review-summary-grid" aria-label="Resumo das revisões">
        <article className="summary-stat danger"><span><AlertCircle size={19} /></span><div><strong>{pending.filter((item) => item.bucket === "overdue").length}</strong><small>{pending.filter((item) => item.bucket === "overdue").length === 1 ? "atrasada" : "atrasadas"}</small></div><p>Prioridade mais alta</p></article>
        <article className="summary-stat green"><span><Clock3 size={19} /></span><div><strong>{pending.filter((item) => item.bucket === "today").length}</strong><small>para hoje</small></div><p>Dentro do prazo</p></article>
        <article className="summary-stat purple"><span><CalendarClock size={19} /></span><div><strong>{pending.filter((item) => item.bucket === "upcoming").length}</strong><small>{pending.filter((item) => item.bucket === "upcoming").length === 1 ? "próxima" : "próximas"}</small></div><p>Já programadas</p></article>
        <article className="summary-stat neutral-stat"><span><CheckCircle2 size={19} /></span><div><strong>{completed}</strong><small>{completed === 1 ? "concluída" : "concluídas"}</small></div><p>No histórico carregado</p></article>
      </section>

      <div className="reviews-layout">
        <section className="content-card reviews-queue-card">
          <div className="section-heading-row review-queue-heading">
            <div><span className="section-kicker neutral"><RotateCcw size={14} /> Fila por prazo</span><h2>O que revisar agora</h2></div>
            <div className="segmented-control" role="group" aria-label="Filtrar revisões">{filters.map((item) => <button className={filter === item.value ? "active" : ""} key={item.value} type="button" onClick={() => setFilter(item.value)} aria-pressed={filter === item.value}>{item.label}</button>)}</div>
          </div>

          <div className="review-queue">
            {visibleReviews.map((review) => {
              const bucket = bucketCopy[review.bucket];
              return (
                <article className="review-card actionable-review-card" key={review.id}>
                  <div className="review-card-symbol" style={{ color: review.color, background: review.softColor }}><RotateCcw size={21} /></div>
                  <div className="review-card-copy"><div className="review-card-topline"><span className={`due-badge ${bucket.className}`}>{bucket.label} · {review.dueLabel}</span><small>{review.intervalLabel}</small></div><strong>{review.topic}</strong><span>{review.subject}</span></div>
                  <div className="review-card-actions">
                    <button className="button button-soft review-complete-button" type="button" onClick={() => openComplete(review)} disabled={timerBusy} title={timerBusy ? "Conclua ou descarte o foco atual antes de registrar uma revisão" : undefined} aria-label={`Concluir revisão de ${review.topic}`}><Check size={16} /> Concluir</button>
                    <details className="action-menu"><summary className="icon-button subtle" aria-label={`Mais ações para ${review.topic}`}><MoreHorizontal size={17} /></summary><div><button type="button" onClick={() => { setFeedback(null); setRescheduleTarget(review); setRescheduleDate(tomorrowLocal()); setRescheduleMinimum(nowLocal()); }}>Reagendar</button><button className="danger-text" type="button" onClick={() => { setFeedback(null); setSkipTarget(review); }}>Ignorar revisão</button></div></details>
                  </div>
                </article>
              );
            })}
            {visibleReviews.length === 0 && <div className="empty-state"><span><CheckCircle2 size={25} /></span><strong>Tudo certo por aqui.</strong><p>Não há revisões pendentes neste filtro.</p></div>}
          </div>
        </section>

        <aside className="review-method-card">
          <span className="explainer-icon"><Sparkles size={21} /></span><small>Seu método configurado</small><h2>Revisar pouco, no momento certo.</h2><p>Os intervalos abaixo são seus e podem ser alterados em Meu plano → Rotina e revisões.</p>
          <div className="review-cycle" aria-label="Ciclo configurado"><span className="done"><Check size={13} /></span>{state.reviewIntervals.map((interval) => <div key={interval}><i /><span>{interval}d</span></div>)}</div>
          <div className="method-note"><Clock3 size={16} /><span>Estimativa para itens urgentes</span><strong>{suggestedMinutes} min</strong></div>
          <Link className="button button-soft full-width" href="/planejamento">Editar ciclo</Link>
        </aside>
      </div>

      <Modal open={completeTarget !== null} onClose={closeComplete} title="Como foi esta revisão?" description={completeTarget ? `${completeTarget.topic} · ${completeTarget.subject}` : undefined}>
        <form className="workspace-form" onSubmit={complete}>
          <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
          <fieldset className="rating-fieldset"><legend>Qualidade da lembrança</legend><div>{([{"value":"difficult","label":"Difícil","copy":"Encurta o próximo intervalo"},{"value":"normal","label":"Normal","copy":"Mantém o ciclo"},{"value":"easy","label":"Fácil","copy":"Amplia o próximo intervalo"}] as const).map((option) => <label className={rating === option.value ? "selected" : ""} key={option.value}><input type="radio" name="rating" value={option.value} checked={rating === option.value} onChange={() => setRating(option.value)} /><span><strong>{option.label}</strong><small>{option.copy}</small></span></label>)}</div></fieldset>
          <label className="field"><span>Tempo usado</span><div className="input-with-suffix"><input type="number" min={1} max={1440} step={1} value={duration} onChange={(event) => setDuration(Number(event.target.value))} required /><span>min</span></div><small>Será registrado como uma sessão de revisão.</small></label>
          <div className="form-actions"><button className="button button-ghost" type="button" onClick={closeComplete}>Cancelar</button><button className="button button-primary" type="submit" disabled={actionPending}>{actionPending ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />} Concluir revisão</button></div>
        </form>
      </Modal>

      <Modal open={rescheduleTarget !== null} onClose={closeReschedule} title="Reagendar revisão" description="A ocorrência atual será encerrada e uma nova será criada na mesma cadeia." size="small">
        <form className="workspace-form" onSubmit={reschedule}><ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} /><label className="field"><span>Nova data e hora</span><input type="datetime-local" value={rescheduleDate} min={rescheduleMinimum} onChange={(event) => setRescheduleDate(event.target.value)} required /></label><div className="form-actions"><button className="button button-ghost" type="button" onClick={closeReschedule}>Cancelar</button><button className="button button-primary" type="submit" disabled={actionPending}>{actionPending ? <LoaderCircle className="spin" size={16} /> : <CalendarClock size={16} />} Reagendar</button></div></form>
      </Modal>

      <Modal open={skipTarget !== null} onClose={closeSkip} title="Ignorar esta revisão?" description="Ela não gerará a próxima etapa." size="small"><ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} /><div className="confirm-copy"><strong>{skipTarget?.topic}</strong><p>A decisão fica registrada, mas não conta como revisão concluída.</p></div><div className="form-actions"><button className="button button-ghost" type="button" onClick={closeSkip}>Cancelar</button><button className="button button-danger" type="button" onClick={skip} disabled={actionPending}>{actionPending ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />} Ignorar</button></div></Modal>
    </div>
  );
}

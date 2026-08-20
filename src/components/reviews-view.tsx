"use client";

import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";

import { PageHeader } from "./page-header";
import type { ReviewBucket } from "@/lib/types";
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

export function ReviewsView() {
  const { state, completeReview } = useStudy();
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const pending = state.reviews.filter((review) => review.status === "pending");
  const visibleReviews = useMemo(
    () => pending.filter((review) => filter === "all" || review.bucket === filter),
    [filter, pending],
  );
  const completed = state.reviews.filter((review) => review.status === "completed").length;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Memória em dia"
        title="Revisões"
        description="Uma fila simples para rever no momento certo, sem perder o ritmo."
      />

      <section className="review-summary-grid" aria-label="Resumo das revisões">
        <article className="summary-stat danger">
          <span><AlertCircle size={19} /></span>
          <div><strong>{pending.filter((item) => item.bucket === "overdue").length}</strong><small>atrasada</small></div>
          <p>Comece por aqui</p>
        </article>
        <article className="summary-stat green">
          <span><Clock3 size={19} /></span>
          <div><strong>{pending.filter((item) => item.bucket === "today").length}</strong><small>para hoje</small></div>
          <p>No seu roteiro</p>
        </article>
        <article className="summary-stat purple">
          <span><CalendarClock size={19} /></span>
          <div><strong>{pending.filter((item) => item.bucket === "upcoming").length}</strong><small>próxima</small></div>
          <p>Já programada</p>
        </article>
        <article className="summary-stat neutral-stat">
          <span><CheckCircle2 size={19} /></span>
          <div><strong>{completed}</strong><small>concluída</small></div>
          <p>Nesta sessão</p>
        </article>
      </section>

      <div className="reviews-layout">
        <section className="content-card reviews-queue-card">
          <div className="section-heading-row review-queue-heading">
            <div>
              <span className="section-kicker neutral"><RotateCcw size={14} /> Fila inteligente</span>
              <h2>O que revisar agora</h2>
            </div>
            <div className="segmented-control" aria-label="Filtrar revisões">
              {filters.map((item) => (
                <button
                  className={filter === item.value ? "active" : ""}
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="review-queue">
            {visibleReviews.map((review) => {
              const bucket = bucketCopy[review.bucket];
              return (
                <article className="review-card" key={review.id}>
                  <div className="review-card-symbol" style={{ color: review.color, background: review.softColor }}>
                    <RotateCcw size={21} />
                  </div>
                  <div className="review-card-copy">
                    <div className="review-card-topline">
                      <span className={`due-badge ${bucket.className}`}>{bucket.label} · {review.dueLabel}</span>
                      <small>{review.intervalLabel}</small>
                    </div>
                    <strong>{review.topic}</strong>
                    <span>{review.subject}</span>
                  </div>
                  <button className="button button-soft review-complete-button" type="button" onClick={() => completeReview(review.id)}>
                    <Check size={16} /> Concluir
                  </button>
                </article>
              );
            })}

            {visibleReviews.length === 0 && (
              <div className="empty-state">
                <span><CheckCircle2 size={25} /></span>
                <strong>Tudo certo por aqui.</strong>
                <p>Não há revisões pendentes neste filtro.</p>
              </div>
            )}
          </div>
        </section>

        <aside className="review-method-card">
          <span className="explainer-icon"><Sparkles size={21} /></span>
          <small>Seu método</small>
          <h2>Revisar pouco, no momento certo.</h2>
          <p>O intervalo cresce conforme você consolida o conteúdo. Assim, a revisão ocupa menos tempo e protege o que já aprendeu.</p>
          <div className="review-cycle" aria-label="Ciclo sugerido de revisões">
            <span className="done"><Check size={13} /></span><i />
            <span>1d</span><i />
            <span>7d</span><i />
            <span>30d</span>
          </div>
          <div className="method-note">
            <Clock3 size={16} />
            <span>Tempo sugerido hoje</span>
            <strong>25 min</strong>
          </div>
        </aside>
      </div>
    </div>
  );
}

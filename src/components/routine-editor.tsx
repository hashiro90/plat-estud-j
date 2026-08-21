"use client";

import { CalendarClock, Check, Clock3, LoaderCircle, RotateCcw } from "lucide-react";
import { useState, type FormEvent } from "react";

import { updateAvailabilityAction, updateReviewSettingsAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { parseReviewIntervals } from "@/lib/review-intervals";
import type { AvailabilityDay } from "@/lib/types";

const dayOrder = [1, 2, 3, 4, 5, 6, 0];

export function RoutineEditor({
  planId,
  availability,
  weeklyGoalMinutes,
  reviewIntervals,
}: {
  planId: string;
  availability: AvailabilityDay[];
  weeklyGoalMinutes: number;
  reviewIntervals: number[];
}) {
  const [values, setValues] = useState(() => Array.from({ length: 7 }, (_, day) => availability.find((item) => item.dayOfWeek === day)?.availableMinutes ?? 0));
  const [intervalText, setIntervalText] = useState(reviewIntervals.join(", "));
  const availabilityAction = useActionFeedback();
  const reviewAction = useActionFeedback();

  const total = values.reduce((sum, value) => sum + value, 0);
  const intervalValidation = parseReviewIntervals(intervalText);

  function setPreset(preset: "weekdays" | "daily" | "clear") {
    if (preset === "weekdays") setValues([0, 60, 60, 60, 60, 60, 0]);
    if (preset === "daily") setValues([45, 45, 45, 45, 45, 45, 45]);
    if (preset === "clear") setValues([0, 0, 0, 0, 0, 0, 0]);
  }

  function saveAvailability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    availabilityAction.run(() => updateAvailabilityAction(planId, values));
  }

  function saveReviews(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (intervalValidation.error) {
      reviewAction.setFeedback({ ok: false, message: intervalValidation.error });
      return;
    }
    reviewAction.run(() => updateReviewSettingsAction(planId, intervalValidation.values));
  }

  return (
    <div className="routine-grid">
      <section className="content-card routine-card">
        <form className="workspace-form" onSubmit={saveAvailability}>
          <div className="card-title-row">
            <div className="card-title-icon"><CalendarClock size={19} /></div>
            <div><span>Sua rotina real</span><h2>Disponibilidade semanal</h2><p>Zero significa dia livre. A geração nunca passa deste limite.</p></div>
          </div>
          <ActionFeedback result={availabilityAction.feedback} onDismiss={() => availabilityAction.setFeedback(null)} />
          <div className="preset-row" aria-label="Atalhos de disponibilidade">
            <button type="button" onClick={() => setPreset("weekdays")}>Seg–sex · 1h</button>
            <button type="button" onClick={() => setPreset("daily")}>Todos · 45min</button>
            <button type="button" onClick={() => setPreset("clear")}>Limpar</button>
          </div>
          <div className="availability-input-grid">
            {dayOrder.map((day) => {
              const metadata = availability.find((item) => item.dayOfWeek === day);
              return (
                <label key={day}>
                  <span>{metadata?.shortLabel}</span>
                  <input type="number" min={0} max={1440} step={15} value={values[day]} onChange={(event) => setValues((current) => current.map((value, index) => index === day ? Number(event.target.value) : value))} aria-label={`Minutos disponíveis em ${metadata?.label}`} />
                  <small>min</small>
                </label>
              );
            })}
          </div>
          <div className={`capacity-comparison${weeklyGoalMinutes > total ? " warning" : ""}`}>
            <div><Clock3 size={17} /><span>Tempo disponível</span><strong>{Math.floor(total / 60)}h {total % 60 ? `${total % 60}min` : ""}</strong></div>
            <div><span>Meta do plano</span><strong>{Math.floor(weeklyGoalMinutes / 60)}h {weeklyGoalMinutes % 60 ? `${weeklyGoalMinutes % 60}min` : ""}</strong></div>
            {weeklyGoalMinutes > total && <p>A meta excede a disponibilidade. O Atlas usará no máximo {total} minutos.</p>}
          </div>
          <div className="form-actions"><button className="button button-primary" type="submit" disabled={availabilityAction.pending}>{availabilityAction.pending ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />} Salvar disponibilidade</button></div>
        </form>
      </section>

      <section className="content-card routine-card">
        <form className="workspace-form" onSubmit={saveReviews}>
          <div className="card-title-row">
            <div className="card-title-icon purple"><RotateCcw size={19} /></div>
            <div><span>Memória</span><h2>Ciclo de revisões</h2><p>Uma sessão com tópico pode criar uma fila espaçada automaticamente.</p></div>
          </div>
          <ActionFeedback result={reviewAction.feedback} onDismiss={() => reviewAction.setFeedback(null)} />
          <label className="field">
            <span>Intervalos em dias</span>
            <input value={intervalText} onChange={(event) => { setIntervalText(event.target.value); reviewAction.setFeedback(null); }} placeholder="1, 7, 30" aria-invalid={Boolean(intervalValidation.error)} aria-describedby={`routine-review-interval-help${intervalValidation.error ? " routine-review-interval-error" : ""}`} required />
            <small id="routine-review-interval-help">Use valores crescentes, separados por vírgula.</small>
            {intervalValidation.error && <small className="field-error-text" id="routine-review-interval-error">{intervalValidation.error}</small>}
          </label>
          <div className="review-preview-cycle" aria-label="Prévia do ciclo">
            <span>Estudo</span>
            {intervalValidation.values.filter((value) => Number.isInteger(value) && value >= 1 && value <= 3650).slice(0, 6).map((item, index) => (
              <div key={`${item}-${index}`}><i /><span>D+{item}</span></div>
            ))}
          </div>
          <div className="method-explanation">
            <RotateCcw size={17} />
            <p>Ao concluir, você informa se a lembrança foi difícil, normal ou fácil. O próximo intervalo é ajustado sem criar duplicatas.</p>
          </div>
          <div className="form-actions"><button className="button button-primary" type="submit" disabled={reviewAction.pending || Boolean(intervalValidation.error)} title={intervalValidation.error ?? undefined}>{reviewAction.pending ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />} Salvar ciclo</button></div>
        </form>
      </section>
    </div>
  );
}

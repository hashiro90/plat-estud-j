"use client";

import { CalendarDays, Check, Clock3, LoaderCircle, RotateCcw, Target } from "lucide-react";
import { useState, type FormEvent } from "react";

import { createPlanAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { parseReviewIntervals } from "@/lib/review-intervals";

const dayOrder = [1, 2, 3, 4, 5, 6, 0];
const dayLabels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function PlanCreateForm({ onCreated }: { onCreated?: () => void }) {
  const [name, setName] = useState("");
  const [objectiveType, setObjectiveType] = useState("competition");
  const [examDate, setExamDate] = useState("");
  const [weeklyGoalMinutes, setWeeklyGoalMinutes] = useState(600);
  const [planningMode, setPlanningMode] = useState("weekly");
  const [availability, setAvailability] = useState([0, 60, 60, 60, 60, 60, 120]);
  const [reviewIntervals, setReviewIntervals] = useState("1, 7, 30");
  const { pending, feedback, setFeedback, run } = useActionFeedback();

  const totalAvailability = availability.reduce((sum, value) => sum + value, 0);
  const intervalValidation = parseReviewIntervals(reviewIntervals);

  function updateDay(day: number, value: number) {
    setAvailability((current) => current.map((minutes, index) => index === day ? Math.max(0, value || 0) : minutes));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (intervalValidation.error) {
      setFeedback({ ok: false, message: intervalValidation.error });
      return;
    }
    run(
      () => createPlanAction({
        name,
        objectiveType,
        examDate: examDate || null,
        weeklyGoalMinutes,
        planningMode,
        availabilityMinutes: availability,
        reviewIntervals: intervalValidation.values,
      }),
      () => onCreated?.(),
    );
  }

  return (
    <form className="workspace-form plan-create-form" onSubmit={submit}>
      <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />

      <div className="form-section-heading">
        <span><Target size={18} /></span>
        <div><strong>1. Seu objetivo</strong><p>Dê um nome que deixe claro para onde você está indo.</p></div>
      </div>
      <div className="form-grid two-columns">
        <label className="field span-two">
          <span>Nome do plano</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: OAB 1ª fase · 2027" maxLength={120} required autoFocus />
        </label>
        <label className="field">
          <span>Tipo de objetivo</span>
          <select value={objectiveType} onChange={(event) => setObjectiveType(event.target.value)}>
            <option value="competition">Concurso</option>
            <option value="university">Faculdade / vestibular</option>
            <option value="certification">Certificação</option>
            <option value="residency">Residência</option>
            <option value="other">Outro</option>
          </select>
        </label>
        <label className="field">
          <span>Data da prova <small>opcional</small></span>
          <input type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} />
        </label>
        <label className="field">
          <span>Meta semanal</span>
          <div className="input-with-suffix"><input type="number" min={25} max={10080} step={5} value={weeklyGoalMinutes} onChange={(event) => setWeeklyGoalMinutes(Number(event.target.value))} required /><span>min</span></div>
        </label>
        <label className="field">
          <span>Organização</span>
          <select value={planningMode} onChange={(event) => setPlanningMode(event.target.value)}>
            <option value="weekly">Semana com dias definidos</option>
            <option value="cycle">Ciclo em sequência</option>
          </select>
        </label>
      </div>

      <div className="form-section-heading">
        <span><Clock3 size={18} /></span>
        <div><strong>2. Tempo disponível</strong><p>Você poderá ajustar isso a qualquer momento.</p></div>
      </div>
      <div className="availability-input-grid compact-grid">
        {dayOrder.map((day) => (
          <label key={day}>
            <span>{dayLabels[day]}</span>
            <input type="number" min={0} max={1440} step={15} value={availability[day]} onChange={(event) => updateDay(day, Number(event.target.value))} aria-label={`Minutos disponíveis em ${dayLabels[day]}`} />
            <small>min</small>
          </label>
        ))}
      </div>
      <div className={`capacity-note${weeklyGoalMinutes > totalAvailability ? " warning" : ""}`}>
        <CalendarDays size={16} />
        <span>Disponibilidade: <strong>{Math.floor(totalAvailability / 60)}h {totalAvailability % 60 ? `${totalAvailability % 60}min` : ""}</strong></span>
        {weeklyGoalMinutes > totalAvailability && <small>A meta é maior que o tempo disponível; a geração respeitará o limite real.</small>}
      </div>

      <div className="form-section-heading">
        <span><RotateCcw size={18} /></span>
        <div><strong>3. Revisões</strong><p>Os valores significam D+1, D+7 e assim por diante.</p></div>
      </div>
      <label className="field">
        <span>Intervalos em dias</span>
        <input value={reviewIntervals} onChange={(event) => { setReviewIntervals(event.target.value); setFeedback(null); }} placeholder="1, 7, 30" aria-invalid={Boolean(intervalValidation.error)} aria-describedby={`plan-create-review-interval-help${intervalValidation.error ? " plan-create-review-interval-error" : ""}`} required />
        <small id="plan-create-review-interval-help">Separe os dias por vírgula, em ordem crescente.</small>
        {intervalValidation.error && <small className="field-error-text" id="plan-create-review-interval-error">{intervalValidation.error}</small>}
      </label>

      <div className="form-actions sticky-actions">
        <button className="button button-primary" type="submit" disabled={pending || Boolean(intervalValidation.error)} title={intervalValidation.error ?? undefined}>
          {pending ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}
          {pending ? "Criando plano…" : "Criar plano e adicionar matérias"}
        </button>
      </div>
    </form>
  );
}

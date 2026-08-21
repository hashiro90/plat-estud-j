"use client";

import { Check, LoaderCircle, Settings2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { updatePlanAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { StudyPlanDetails } from "@/lib/types";

export function PlanSettingsForm({ plan }: { plan: StudyPlanDetails }) {
  const [name, setName] = useState(plan.name);
  const [objectiveType, setObjectiveType] = useState(plan.objectiveType);
  const [examDate, setExamDate] = useState(plan.examDate ?? "");
  const [weeklyGoalMinutes, setWeeklyGoalMinutes] = useState(plan.weeklyGoalMinutes);
  const [planningMode, setPlanningMode] = useState(plan.planningMode);
  const [reviewCapacityPercent, setReviewCapacityPercent] = useState(plan.reviewCapacityPercent);
  const [minimumBlockMinutes, setMinimumBlockMinutes] = useState(plan.minimumBlockMinutes);
  const { pending, feedback, setFeedback, run } = useActionFeedback();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(() => updatePlanAction({
      planId: plan.id,
      name,
      objectiveType,
      examDate: examDate || null,
      weeklyGoalMinutes,
      planningMode,
      reviewCapacityPercent,
      minimumBlockMinutes,
    }));
  }

  return (
    <form className="workspace-form" onSubmit={submit}>
      <div className="card-title-row">
        <div className="card-title-icon"><Settings2 size={19} /></div>
        <div><span>Configurações gerais</span><h2>Objetivo e regras do plano</h2></div>
      </div>
      <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
      <div className="form-grid two-columns">
        <label className="field span-two">
          <span>Nome do plano</span>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required />
        </label>
        <label className="field">
          <span>Objetivo</span>
          <select value={objectiveType} onChange={(event) => setObjectiveType(event.target.value as typeof objectiveType)}>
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
          <div className="input-with-suffix"><input type="number" min={25} max={10080} step={15} value={weeklyGoalMinutes} onChange={(event) => setWeeklyGoalMinutes(Number(event.target.value))} /><span>min</span></div>
        </label>
        <label className="field">
          <span>Modo</span>
          <select value={planningMode} onChange={(event) => setPlanningMode(event.target.value as typeof planningMode)}>
            <option value="weekly">Planejamento semanal</option>
            <option value="cycle">Ciclo de estudos</option>
          </select>
        </label>
        <label className="field">
          <span>Bloco mínimo</span>
          <div className="input-with-suffix"><input type="number" min={10} max={180} step={5} value={minimumBlockMinutes} onChange={(event) => setMinimumBlockMinutes(Number(event.target.value))} /><span>min</span></div>
          <small>A geração cria blocos desse tamanho.</small>
        </label>
        <label className="field">
          <span>Capacidade para revisões</span>
          <div className="input-with-suffix"><input type="number" min={0} max={80} step={5} value={reviewCapacityPercent} onChange={(event) => setReviewCapacityPercent(Number(event.target.value))} /><span>%</span></div>
          <small>Revisões vencidas entram antes de conteúdo novo.</small>
        </label>
      </div>
      <div className="form-actions">
        <button className="button button-primary" type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}
          {pending ? "Salvando…" : "Salvar configurações"}
        </button>
      </div>
    </form>
  );
}

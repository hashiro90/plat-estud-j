"use client";

import {
  Archive,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  Layers3,
  LoaderCircle,
  Plus,
  Settings2,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

import { archivePlanAction, restorePlanAction, switchPlanAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { Modal } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { PlanCreateForm } from "@/components/plan-create-form";
import { PlanSettingsForm } from "@/components/plan-settings-form";
import { RoutineEditor } from "@/components/routine-editor";
import { SubjectsEditor } from "@/components/subjects-editor";
import { WeekEditor } from "@/components/week-editor";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { formatMinutes } from "@/lib/format";
import { useStudy } from "@/providers/study-provider";

type Tab = "overview" | "content" | "routine" | "week";

const tabs: Array<{ value: Tab; label: string; icon: typeof Settings2 }> = [
  { value: "overview", label: "Visão geral", icon: Settings2 },
  { value: "content", label: "Matérias e tópicos", icon: BookOpen },
  { value: "routine", label: "Rotina e revisões", icon: Clock3 },
  { value: "week", label: "Semana", icon: CalendarDays },
];

const objectiveLabels = {
  competition: "Concurso",
  university: "Faculdade / vestibular",
  certification: "Certificação",
  residency: "Residência",
  other: "Outro objetivo",
};

export function PlanningView() {
  const { state } = useStudy();
  const [activeTab, setActiveTab] = useState<Tab>(state.subjects.length ? "overview" : "content");
  const [createOpen, setCreateOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const { pending, feedback, setFeedback, run } = useActionFeedback();
  const activePlan = state.plan;
  const timerBusy = state.timer.status !== "idle";

  function closeArchive() {
    setFeedback(null);
    setArchiveOpen(false);
  }

  if (!activePlan) {
    const inactivePlans = state.plans.filter((plan) => plan.status !== "archived");
    const archivedPlans = state.plans.filter((plan) => plan.status === "archived");
    return (
      <div className="page-stack onboarding-page">
        <PageHeader eyebrow="Primeiros passos" title="Monte seu plano de estudos" description="Você decide o objetivo, as matérias e o tempo disponível. Nada será preenchido com dados fictícios." />
        <div className="onboarding-layout">
          <section className="content-card onboarding-form-card">
            <div className="onboarding-progress" aria-label="Etapas do onboarding"><span className="active">Objetivo</span><i /><span>Conteúdo</span><i /><span>Gerar semana</span></div>
            <PlanCreateForm />
          </section>
          <aside className="onboarding-aside">
            <span className="explainer-icon"><Sparkles size={21} /></span>
            <small>Você está no controle</small>
            <h2>Um plano real, não uma demonstração.</h2>
            <p>Depois de criar, você adiciona as matérias e pode editar cada bloco gerado. O histórico fica separado por plano.</p>
            <ul className="plain-check-list">
              <li><Check size={15} /> Vários planos, um ativo por vez</li>
              <li><Check size={15} /> Pesos e tópicos configuráveis</li>
              <li><Check size={15} /> Disponibilidade por dia</li>
              <li><Check size={15} /> Sem cobrança ou limites comerciais</li>
            </ul>
            {inactivePlans.length > 0 && (
              <div className="existing-plan-list"><strong>Planos disponíveis</strong>{inactivePlans.map((plan) => <button type="button" key={plan.id} disabled={pending} onClick={() => run(() => switchPlanAction(plan.id))}><span>{plan.name}</span><ChevronRight size={15} /></button>)}</div>
            )}
            {archivedPlans.length > 0 && (
              <div className="existing-plan-list archived"><strong>Arquivados</strong>{archivedPlans.map((plan) => <button type="button" key={plan.id} disabled={pending} onClick={() => run(() => restorePlanAction(plan.id))}><span>{plan.name}</span><small>Restaurar</small></button>)}</div>
            )}
            <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
          </aside>
        </div>
      </div>
    );
  }

  const activeSubjects = state.subjects.length;
  const totalTopics = state.topics.length;
  const availableMinutes = state.availability.reduce((sum, day) => sum + day.availableMinutes, 0);
  const currentWeekTasks = state.tasks.filter((task) => state.week.some((day) => day.date === task.scheduledDate) && task.status !== "skipped");

  return (
    <div className="page-stack plan-workspace-page">
      <PageHeader
        eyebrow="Seu sistema de estudos"
        title={activePlan.name}
        description="Configure o conteúdo, ajuste sua rotina e gere uma semana que você pode editar por completo."
        action={<button className="button button-primary" type="button" onClick={() => { setFeedback(null); setCreateOpen(true); }} disabled={timerBusy} title={timerBusy ? "Conclua ou descarte o foco atual primeiro" : undefined}><Plus size={17} /> Novo plano</button>}
      />

      {!createOpen && !archiveOpen && <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />}

      <section className="plan-identity-strip">
        <div className="plan-identity-main">
          <span className="plan-monogram">{activePlan.name.slice(0, 2).toUpperCase()}</span>
          <div><small>Plano ativo</small><strong>{activePlan.name}</strong><span>{objectiveLabels[activePlan.objectiveType]}{activePlan.examDate ? ` · prova em ${new Intl.DateTimeFormat("pt-BR").format(new Date(`${activePlan.examDate}T12:00:00Z`))}` : ""}</span></div>
        </div>
        <div className="plan-quick-metrics">
          <div><BookOpen size={16} /><span><strong>{activeSubjects}</strong> matérias</span></div>
          <div><FileText size={16} /><span><strong>{totalTopics}</strong> tópicos</span></div>
          <div><Clock3 size={16} /><span><strong>{formatMinutes(availableMinutes)}</strong> disponíveis</span></div>
          <div><Layers3 size={16} /><span><strong>{currentWeekTasks.length}</strong> blocos na semana</span></div>
        </div>
      </section>

      <nav className="workspace-tabs" aria-label="Seções do plano">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return <button key={tab.value} className={activeTab === tab.value ? "active" : ""} type="button" onClick={() => { setFeedback(null); setActiveTab(tab.value); }} aria-current={activeTab === tab.value ? "page" : undefined}><Icon size={17} />{tab.label}</button>;
        })}
      </nav>

      {activeTab === "overview" && (
        <div className="plan-overview-grid">
          <section className="content-card plan-settings-card"><PlanSettingsForm key={activePlan.id} plan={activePlan} /></section>
          <aside className="content-card plan-list-card">
            <div className="card-title-row"><div className="card-title-icon purple"><Layers3 size={19} /></div><div><span>Alternar contexto</span><h2>Seus planos</h2></div></div>
            <div className="managed-plan-list">
              {state.plans.filter((plan) => plan.status !== "archived").map((plan) => (
                <article className={plan.id === activePlan.id ? "active" : ""} key={plan.id}>
                  <span>{plan.name.slice(0, 2).toUpperCase()}</span>
                  <div><strong>{plan.name}</strong><small>{plan.id === activePlan.id ? "Ativo agora" : objectiveLabels[plan.objectiveType]}</small></div>
                  {plan.id === activePlan.id ? <Check size={16} /> : <button type="button" title={timerBusy ? "Conclua ou descarte o foco atual para trocar" : undefined} disabled={pending || timerBusy} onClick={() => run(() => switchPlanAction(plan.id))}>Ativar</button>}
                </article>
              ))}
            </div>
            {state.plans.some((plan) => plan.status === "archived") && (
              <details className="archived-plans-details"><summary>Planos arquivados ({state.plans.filter((plan) => plan.status === "archived").length})</summary><div>{state.plans.filter((plan) => plan.status === "archived").map((plan) => <button type="button" key={plan.id} disabled={pending || timerBusy} onClick={() => run(() => restorePlanAction(plan.id))}><span>{plan.name}</span><small>Restaurar e ativar</small></button>)}</div></details>
            )}
            <button className="button button-soft full-width" type="button" onClick={() => { setFeedback(null); setCreateOpen(true); }} disabled={timerBusy}><Plus size={16} /> Criar outro plano</button>
            <button className="archive-plan-link" type="button" onClick={() => { setFeedback(null); setArchiveOpen(true); }} disabled={timerBusy}><Archive size={15} /> Arquivar plano ativo</button>
          </aside>
        </div>
      )}

      {activeTab === "content" && <SubjectsEditor key={activePlan.id} planId={activePlan.id} subjects={state.subjects} topics={state.topics} archivedSubjects={state.archivedSubjects} archivedTopics={state.archivedTopics} />}
      {activeTab === "routine" && <RoutineEditor key={activePlan.id} planId={activePlan.id} availability={state.availability} weeklyGoalMinutes={activePlan.weeklyGoalMinutes} reviewIntervals={state.reviewIntervals} />}
      {activeTab === "week" && <WeekEditor key={activePlan.id} planId={activePlan.id} subjects={state.subjects} topics={state.topics} tasks={state.tasks} week={state.week} explanation={state.planningExplanation} timezone={state.timezone} reorderDisabled={timerBusy} />}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Criar outro plano" description="O novo plano ficará ativo; seus dados atuais permanecem guardados." size="large">
        <PlanCreateForm onCreated={() => { setCreateOpen(false); setActiveTab("content"); }} />
      </Modal>

      <Modal open={archiveOpen} onClose={closeArchive} title="Arquivar plano ativo?" description="Nada será apagado do histórico." size="small">
        <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
        <div className="confirm-copy"><strong>{activePlan.name}</strong><p>O plano sai da rotina atual. Se houver outro plano disponível, ele será ativado automaticamente.</p></div>
        <div className="form-actions"><button className="button button-ghost" type="button" onClick={closeArchive}>Cancelar</button><button className="button button-danger" type="button" disabled={pending || timerBusy} onClick={() => run(() => archivePlanAction(activePlan.id), () => setArchiveOpen(false))}>{pending ? <LoaderCircle className="spin" size={16} /> : <Archive size={16} />} Arquivar</button></div>
      </Modal>
    </div>
  );
}

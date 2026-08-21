"use client";

import {
  Archive,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  CircleDot,
  Edit3,
  LoaderCircle,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";

import {
  archiveSubjectAction,
  archiveTopicAction,
  createSubjectAction,
  createTopicAction,
  moveSubjectAction,
  moveTopicAction,
  restoreSubjectAction,
  restoreTopicAction,
  updateSubjectAction,
  updateTopicAction,
} from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { Modal } from "@/components/modal";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { PlanTopic, SubjectPlan, TopicStatus } from "@/lib/types";

const palette = ["#2f7d63", "#6c5aa7", "#c66b3d", "#35729a", "#b6574f", "#9b7a32", "#83566f"];

const statusCopy: Record<TopicStatus, string> = {
  not_started: "Não iniciado",
  in_progress: "Em andamento",
  completed: "Concluído",
};

function SubjectForm({
  subject,
  planId,
  pending,
  onSubmit,
  onCancel,
}: {
  subject: SubjectPlan | null;
  planId: string;
  pending: boolean;
  onSubmit: (operation: () => ReturnType<typeof createSubjectAction> | ReturnType<typeof updateSubjectAction>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(subject?.name ?? "");
  const [shortName, setShortName] = useState(subject?.shortName ?? "");
  const [color, setColor] = useState(subject?.color ?? palette[0]);
  const [importance, setImportance] = useState(subject?.importance ?? 3);
  const [difficulty, setDifficulty] = useState(subject?.difficulty ?? 3);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (subject) {
      onSubmit(() => updateSubjectAction({ subjectId: subject.id, name, shortName, color, importance, difficulty }));
    } else {
      onSubmit(() => createSubjectAction({ planId, name, shortName: shortName || name.slice(0, 40), color, importance, difficulty }));
    }
  }

  return (
    <form className="workspace-form" onSubmit={submit}>
      <div className="form-grid two-columns">
        <label className="field span-two">
          <span>Nome da matéria</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Direito Constitucional" maxLength={120} required autoFocus />
        </label>
        <label className="field">
          <span>Nome curto</span>
          <input value={shortName} onChange={(event) => setShortName(event.target.value)} placeholder="Ex.: Constitucional" maxLength={40} />
        </label>
        <div className="field">
          <span>Cor</span>
          <div className="color-picker-row">
            {palette.map((item) => (
              <button key={item} className={color === item ? "selected" : ""} style={{ background: item }} type="button" onClick={() => setColor(item)} aria-label={`Usar cor ${item}`} aria-pressed={color === item}>
                {color === item && <Check size={13} />}
              </button>
            ))}
            <input type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label="Escolher outra cor" />
          </div>
        </div>
        <label className="field">
          <span>Importância</span>
          <select value={importance} onChange={(event) => setImportance(Number(event.target.value))}>
            {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} · {value < 3 ? "Baixa" : value > 3 ? "Alta" : "Média"}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Dificuldade</span>
          <select value={difficulty} onChange={(event) => setDifficulty(Number(event.target.value))}>
            {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} · {value < 3 ? "Fácil" : value > 3 ? "Difícil" : "Média"}</option>)}
          </select>
        </label>
      </div>
      <div className="form-actions">
        <button className="button button-ghost" type="button" onClick={onCancel}>Cancelar</button>
        <button className="button button-primary" type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}
          {pending ? "Salvando…" : subject ? "Salvar matéria" : "Adicionar matéria"}
        </button>
      </div>
    </form>
  );
}

export function SubjectsEditor({
  planId,
  subjects,
  topics,
  archivedSubjects,
  archivedTopics,
}: {
  planId: string;
  subjects: SubjectPlan[];
  topics: PlanTopic[];
  archivedSubjects: SubjectPlan[];
  archivedTopics: PlanTopic[];
}) {
  const [subjectModal, setSubjectModal] = useState<SubjectPlan | "new" | null>(null);
  const [topicModal, setTopicModal] = useState<PlanTopic | null>(null);
  const [topicName, setTopicName] = useState("");
  const [topicStatus, setTopicStatus] = useState<TopicStatus>("not_started");
  const [newTopicNames, setNewTopicNames] = useState<Record<string, string>>({});
  const [archiveTarget, setArchiveTarget] = useState<{ type: "subject" | "topic"; id: string; name: string } | null>(null);
  const { pending, feedback, setFeedback, run } = useActionFeedback();

  const topicsBySubject = useMemo(() => {
    const map = new Map<string, PlanTopic[]>();
    topics.forEach((topic) => map.set(topic.subjectId, [...(map.get(topic.subjectId) ?? []), topic]));
    return map;
  }, [topics]);

  function runAndClose<T>(operation: () => Promise<import("@/lib/action-result").ActionResult<T>>) {
    run(operation, () => {
      setSubjectModal(null);
      setTopicModal(null);
    });
  }

  function addTopic(event: FormEvent<HTMLFormElement>, subjectId: string) {
    event.preventDefault();
    const name = newTopicNames[subjectId] ?? "";
    run(() => createTopicAction({ planId, subjectId, name }), () => {
      setNewTopicNames((current) => ({ ...current, [subjectId]: "" }));
    });
  }

  function openTopic(topic: PlanTopic) {
    setFeedback(null);
    setTopicModal(topic);
    setTopicName(topic.name);
    setTopicStatus(topic.status);
  }

  function closeSubjectModal() {
    setFeedback(null);
    setSubjectModal(null);
  }

  function closeTopicModal() {
    setFeedback(null);
    setTopicModal(null);
  }

  function closeArchiveModal() {
    setFeedback(null);
    setArchiveTarget(null);
  }

  function saveTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!topicModal) return;
    runAndClose(() => updateTopicAction({ topicId: topicModal.id, name: topicName, status: topicStatus }));
  }

  function confirmArchive() {
    if (!archiveTarget) return;
    const operation = archiveTarget.type === "subject"
      ? () => archiveSubjectAction(archiveTarget.id)
      : () => archiveTopicAction(archiveTarget.id);
    run(operation, () => setArchiveTarget(null));
  }

  return (
    <section className="content-card plan-content-card">
      <div className="section-heading-row">
        <div>
          <span className="section-kicker neutral"><BookOpen size={14} /> Conteúdo do plano</span>
          <h2>Matérias e tópicos</h2>
          <p className="section-description">Importância, dificuldade e cobertura entram no cálculo da semana.</p>
        </div>
        <button className="button button-primary" type="button" onClick={() => { setFeedback(null); setSubjectModal("new"); }}>
          <Plus size={17} /> Adicionar matéria
        </button>
      </div>

      {!subjectModal && !topicModal && !archiveTarget && <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />}

      {subjects.length === 0 ? (
        <div className="empty-state generous">
          <span><BookOpen size={26} /></span>
          <strong>Adicione sua primeira matéria.</strong>
          <p>Depois você poderá cadastrar tópicos e gerar uma semana equilibrada.</p>
          <button className="button button-primary" type="button" onClick={() => { setFeedback(null); setSubjectModal("new"); }}><Plus size={16} /> Adicionar matéria</button>
        </div>
      ) : (
        <div className="subject-editor-list">
          {subjects.map((subject, subjectIndex) => {
            const subjectTopics = topicsBySubject.get(subject.id) ?? [];
            return (
              <details className="subject-editor-card" key={subject.id} open={subjects.length <= 3}>
                <summary>
                  <span className="subject-color-block" style={{ background: subject.color }} />
                  <div className="subject-summary-copy">
                    <strong>{subject.name}</strong>
                    <span>{subjectTopics.length} {subjectTopics.length === 1 ? "tópico" : "tópicos"} · importância {subject.importance}/5 · dificuldade {subject.difficulty}/5</span>
                  </div>
                  <div className="coverage-chip">{subject.topicsTotal ? Math.round((subject.topicsCompleted / subject.topicsTotal) * 100) : 0}%</div>
                  <div className="row-actions" onClick={(event) => event.preventDefault()}>
                    <button className="icon-button subtle" type="button" disabled={pending || subjectIndex === 0} onClick={() => run(() => moveSubjectAction(subject.id, "up"))} aria-label={`Mover ${subject.name} para cima`}><ArrowUp size={15} /></button>
                    <button className="icon-button subtle" type="button" disabled={pending || subjectIndex === subjects.length - 1} onClick={() => run(() => moveSubjectAction(subject.id, "down"))} aria-label={`Mover ${subject.name} para baixo`}><ArrowDown size={15} /></button>
                    <button className="icon-button subtle" type="button" onClick={() => { setFeedback(null); setSubjectModal(subject); }} aria-label={`Editar ${subject.name}`}><Edit3 size={15} /></button>
                    <button className="icon-button subtle danger-icon" type="button" onClick={() => { setFeedback(null); setArchiveTarget({ type: "subject", id: subject.id, name: subject.name }); }} aria-label={`Arquivar ${subject.name}`}><Archive size={15} /></button>
                  </div>
                  <ChevronDown className="details-chevron" size={17} />
                </summary>

                <div className="topic-editor-list">
                  {subjectTopics.map((topic, topicIndex) => (
                    <article className="topic-editor-row" key={topic.id}>
                      <CircleDot size={14} className={`topic-status-icon ${topic.status}`} />
                      <div><strong>{topic.name}</strong><span>{statusCopy[topic.status]}</span></div>
                      <select
                        value={topic.status}
                        onChange={(event) => run(() => updateTopicAction({ topicId: topic.id, name: topic.name, status: event.target.value }))}
                        aria-label={`Status de ${topic.name}`}
                        disabled={pending}
                      >
                        <option value="not_started">Não iniciado</option>
                        <option value="in_progress">Em andamento</option>
                        <option value="completed">Concluído</option>
                      </select>
                      <div className="row-actions">
                        <button className="icon-button subtle" type="button" disabled={pending || topicIndex === 0} onClick={() => run(() => moveTopicAction(topic.id, "up"))} aria-label={`Mover ${topic.name} para cima`}><ArrowUp size={14} /></button>
                        <button className="icon-button subtle" type="button" disabled={pending || topicIndex === subjectTopics.length - 1} onClick={() => run(() => moveTopicAction(topic.id, "down"))} aria-label={`Mover ${topic.name} para baixo`}><ArrowDown size={14} /></button>
                        <button className="icon-button subtle" type="button" onClick={() => openTopic(topic)} aria-label={`Editar ${topic.name}`}><Edit3 size={14} /></button>
                        <button className="icon-button subtle danger-icon" type="button" onClick={() => { setFeedback(null); setArchiveTarget({ type: "topic", id: topic.id, name: topic.name }); }} aria-label={`Arquivar ${topic.name}`}><Trash2 size={14} /></button>
                      </div>
                    </article>
                  ))}

                  {subjectTopics.length === 0 && <p className="inline-empty">Nenhum tópico. Você pode gerar blocos livres ou detalhar o conteúdo abaixo.</p>}
                  <form className="inline-add-form" onSubmit={(event) => addTopic(event, subject.id)}>
                    <input value={newTopicNames[subject.id] ?? ""} onChange={(event) => setNewTopicNames((current) => ({ ...current, [subject.id]: event.target.value }))} placeholder="Adicionar tópico, capítulo ou assunto" maxLength={180} required aria-label={`Novo tópico em ${subject.name}`} />
                    <button className="button button-soft" type="submit" disabled={pending} aria-label={`Adicionar tópico em ${subject.name}`}><Plus size={15} /> Adicionar</button>
                  </form>
                </div>
              </details>
            );
          })}
        </div>
      )}

      {(archivedSubjects.length > 0 || archivedTopics.length > 0) && (
        <details className="archived-content-details">
          <summary><Archive size={15} /> Conteúdo arquivado ({archivedSubjects.length + archivedTopics.length}) <ChevronDown size={16} /></summary>
          <div className="archived-content-list">
            {archivedSubjects.map((subject) => (
              <article key={`subject-${subject.id}`}>
                <span className="subject-swatch" style={{ background: subject.color }} />
                <div><strong>{subject.name}</strong><small>Matéria · {subject.topicsTotal} {subject.topicsTotal === 1 ? "tópico preservado" : "tópicos preservados"}</small></div>
                <button className="button button-soft" type="button" disabled={pending} onClick={() => run(() => restoreSubjectAction(subject.id))}><RotateCcw size={14} /> Restaurar</button>
              </article>
            ))}
            {archivedTopics.map((topic) => {
              const subject = subjects.find((item) => item.id === topic.subjectId);
              return (
                <article key={`topic-${topic.id}`}>
                  <CircleDot size={15} className={`topic-status-icon ${topic.status}`} />
                  <div><strong>{topic.name}</strong><small>Tópico · {subject?.name ?? "Matéria ativa"}</small></div>
                  <button className="button button-soft" type="button" disabled={pending} onClick={() => run(() => restoreTopicAction(topic.id))}><RotateCcw size={14} /> Restaurar</button>
                </article>
              );
            })}
          </div>
        </details>
      )}

      <Modal open={subjectModal !== null} onClose={closeSubjectModal} title={subjectModal === "new" ? "Nova matéria" : "Editar matéria"} description="Esses pesos ajudam o Atlas a explicar a distribuição de tempo.">
        <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
        {subjectModal && (
          <SubjectForm
            key={subjectModal === "new" ? "new" : subjectModal.id}
            subject={subjectModal === "new" ? null : subjectModal}
            planId={planId}
            pending={pending}
            onSubmit={(operation) => runAndClose(operation)}
            onCancel={closeSubjectModal}
          />
        )}
      </Modal>

      <Modal open={topicModal !== null} onClose={closeTopicModal} title="Editar tópico" size="small">
        <form className="workspace-form" onSubmit={saveTopic}>
          <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
          <label className="field"><span>Nome</span><input value={topicName} onChange={(event) => setTopicName(event.target.value)} maxLength={180} required autoFocus /></label>
          <label className="field"><span>Status</span><select value={topicStatus} onChange={(event) => setTopicStatus(event.target.value as TopicStatus)}><option value="not_started">Não iniciado</option><option value="in_progress">Em andamento</option><option value="completed">Concluído</option></select></label>
          <div className="form-actions"><button className="button button-ghost" type="button" onClick={closeTopicModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />} Salvar</button></div>
        </form>
      </Modal>

      <Modal open={archiveTarget !== null} onClose={closeArchiveModal} title={`Arquivar ${archiveTarget?.type === "subject" ? "matéria" : "tópico"}?`} description="Nada será apagado do histórico." size="small">
        <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
        <div className="confirm-copy"><strong>{archiveTarget?.name}</strong><p>O item deixa de aparecer no plano e na próxima geração. Sessões já registradas continuam disponíveis.</p></div>
        <div className="form-actions"><button className="button button-ghost" type="button" onClick={closeArchiveModal}>Cancelar</button><button className="button button-danger" type="button" onClick={confirmArchive} disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <Archive size={16} />} Arquivar</button></div>
      </Modal>
    </section>
  );
}

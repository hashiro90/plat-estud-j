"use client";

import { AlertTriangle, Check, Database, Download, LoaderCircle, Lock, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { deleteAccountAction, updateProfileAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { Modal } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { useActionFeedback } from "@/hooks/use-action-feedback";

const timezones = [
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Fortaleza",
  "America/Recife",
  "America/Bahia",
  "America/Cuiaba",
  "America/Rio_Branco",
];

export function SettingsView({
  displayName,
  email,
  timezone,
  weekStartsOn,
}: {
  displayName: string;
  email: string;
  timezone: string;
  weekStartsOn: number;
}) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [zone, setZone] = useState(timezone);
  const [weekStart, setWeekStart] = useState(weekStartsOn);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const { pending, feedback, setFeedback, run } = useActionFeedback();

  function closeDelete() {
    if (pending) return;
    setFeedback(null);
    setDeleteConfirmation("");
    setDeleteOpen(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(() => updateProfileAction({ displayName: name, timezone: zone, weekStartsOn: weekStart }));
  }

  function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(
      () => deleteAccountAction(deleteConfirmation),
      () => {
        router.replace("/entrar?conta=excluida");
        router.refresh();
      },
    );
  }

  return (
    <div className="page-stack settings-page">
      <PageHeader eyebrow="Preferências" title="Configurações" description="Perfil, datas e acesso aos seus dados em um só lugar." />
      {!deleteOpen && <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />}
      <div className="settings-grid">
        <section className="content-card settings-card">
          <form className="workspace-form" onSubmit={submit}>
            <div className="card-title-row"><div className="card-title-icon"><UserRound size={19} /></div><div><span>Perfil</span><h2>Nome e calendário</h2></div></div>
            <div className="form-grid two-columns">
              <label className="field span-two"><span>Nome de exibição</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label>
              <label className="field span-two"><span>E-mail</span><input value={email} readOnly aria-readonly="true" /><small>O e-mail é gerenciado pela conta convidada no Supabase.</small></label>
              <label className="field"><span>Fuso horário</span><select value={zone} onChange={(event) => setZone(event.target.value)}>{!timezones.includes(zone) && <option value={zone}>{zone}</option>}{timezones.map((item) => <option key={item} value={item}>{item.replace("America/", "").replaceAll("_", " ")}</option>)}</select></label>
              <label className="field"><span>Primeiro dia da semana</span><select value={weekStart} onChange={(event) => setWeekStart(Number(event.target.value))}><option value={1}>Segunda-feira</option><option value={0}>Domingo</option><option value={6}>Sábado</option></select></label>
            </div>
            <div className="form-actions"><button className="button button-primary" type="submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />} Salvar preferências</button></div>
          </form>
        </section>

        <section className="content-card settings-card data-settings-card">
          <div className="card-title-row"><div className="card-title-icon purple"><Database size={19} /></div><div><span>Portabilidade</span><h2>Baixar seus dados</h2><p>Os arquivos são gerados na hora e protegidos pela sua sessão.</p></div></div>
          <div className="export-option-list">
            <article><span><Download size={18} /></span><div><strong>Exportação completa</strong><p>Planos, matérias, tópicos, tarefas, sessões e revisões em JSON.</p></div><a className="button button-soft" href="/api/export?format=json" download>Baixar JSON</a></article>
            <article><span><Download size={18} /></span><div><strong>Histórico de sessões</strong><p>Arquivo CSV compatível com Excel e Google Sheets.</p></div><a className="button button-soft" href="/api/export?format=csv" download>Baixar CSV</a></article>
          </div>
          <div className="privacy-note"><Lock size={17} /><div><strong>Dados privados por padrão</strong><p>As políticas RLS do Supabase limitam cada consulta ao usuário autenticado. A aplicação usa somente a chave publicável.</p></div></div>
        </section>

        <section className="content-card settings-card danger-settings-card">
          <div className="card-title-row"><div className="card-title-icon danger"><AlertTriangle size={19} /></div><div><span>Zona de risco</span><h2>Excluir minha conta</h2><p>Remove definitivamente o acesso e todos os planos, tarefas, sessões e revisões associados.</p></div></div>
          <button className="button button-danger" type="button" onClick={() => { setFeedback(null); setDeleteConfirmation(""); setDeleteOpen(true); }} disabled={pending}><Trash2 size={16} /> Excluir conta e dados</button>
        </section>
      </div>

      <Modal open={deleteOpen} onClose={closeDelete} title="Excluir conta definitivamente?" description="Esta ação é irreversível e encerra seu acesso imediatamente." size="small">
        <form className="workspace-form" onSubmit={deleteAccount}>
          <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
          <div className="destructive-warning"><AlertTriangle size={19} /><div><strong>Todos os dados de {email} serão apagados.</strong><p>Exporte seus dados antes de continuar, se quiser guardar uma cópia.</p></div></div>
          <label className="field"><span>Digite EXCLUIR para confirmar</span><input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} autoComplete="off" required autoFocus /></label>
          <div className="form-actions"><button className="button button-ghost" type="button" onClick={closeDelete} disabled={pending}>Cancelar</button><button className="button button-danger" type="submit" disabled={pending || deleteConfirmation !== "EXCLUIR"}>{pending ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />} Excluir definitivamente</button></div>
        </form>
      </Modal>
    </div>
  );
}

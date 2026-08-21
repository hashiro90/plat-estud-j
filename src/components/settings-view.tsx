"use client";

import { Check, Database, Download, LoaderCircle, Lock, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";

import { updateProfileAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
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
  const [name, setName] = useState(displayName);
  const [zone, setZone] = useState(timezone);
  const [weekStart, setWeekStart] = useState(weekStartsOn);
  const { pending, feedback, setFeedback, run } = useActionFeedback();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(() => updateProfileAction({ displayName: name, timezone: zone, weekStartsOn: weekStart }));
  }

  return (
    <div className="page-stack settings-page">
      <PageHeader eyebrow="Preferências" title="Configurações" description="Perfil, datas e acesso aos seus dados em um só lugar." />
      <ActionFeedback result={feedback} onDismiss={() => setFeedback(null)} />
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
      </div>
    </div>
  );
}

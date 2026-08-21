"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Clock3,
  Flame,
  Minus,
  Sparkles,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { clampPercent, formatMinutes } from "@/lib/format";
import { useStudy } from "@/providers/study-provider";

type Period = "7" | "30" | "90";

function moveDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function StatsView() {
  const { state } = useStudy();
  const [period, setPeriod] = useState<Period>("7");
  const periodDays = Number(period);
  const today = state.week.find((day) => day.isToday)?.date ?? state.week.at(-1)?.date ?? "1970-01-01";
  const currentStart = moveDate(today, -(periodDays - 1));
  const previousStart = moveDate(currentStart, -periodDays);

  const currentSessions = useMemo(() => state.sessions.filter((session) => session.date >= currentStart && session.date <= today), [currentStart, state.sessions, today]);
  const previousSessions = useMemo(() => state.sessions.filter((session) => session.date >= previousStart && session.date < currentStart), [currentStart, previousStart, state.sessions]);
  const currentMinutes = Math.round(currentSessions.reduce((sum, session) => sum + session.durationSeconds, 0) / 60);
  const previousMinutes = Math.round(previousSessions.reduce((sum, session) => sum + session.durationSeconds, 0) / 60);
  const changePercent = previousMinutes ? Math.round(((currentMinutes - previousMinutes) / previousMinutes) * 100) : null;
  const averageMinutes = currentSessions.length ? Math.round(currentMinutes / currentSessions.length) : 0;
  const weekTotal = state.week.reduce((sum, day) => sum + day.minutes, 0);

  const dailyTotals = useMemo(() => {
    const map = new Map<string, number>();
    currentSessions.forEach((session) => map.set(session.date, (map.get(session.date) ?? 0) + session.durationSeconds / 60));
    return map;
  }, [currentSessions]);
  const activeDays = Array.from(dailyTotals.values()).filter((minutes) => minutes >= 10).length;
  const bestEntry = Array.from(dailyTotals.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;

  const buckets = useMemo(() => {
    const bucketSize = periodDays === 7 ? 1 : periodDays === 30 ? 3 : 7;
    const days = Array.from({ length: periodDays }, (_, index) => moveDate(currentStart, index));
    const result: Array<{ key: string; label: string; minutes: number }> = [];
    for (let index = 0; index < days.length; index += bucketSize) {
      const group = days.slice(index, index + bucketSize);
      const minutes = Math.round(group.reduce((sum, date) => sum + (dailyTotals.get(date) ?? 0), 0));
      const first = group[0];
      const label = periodDays === 7
        ? new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(new Date(`${first}T12:00:00Z`)).replace(".", "").slice(0, 3)
        : new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(`${first}T12:00:00Z`)).replace(".", "");
      result.push({ key: first, label, minutes });
    }
    return result;
  }, [currentStart, dailyTotals, periodDays]);
  const maxBucket = Math.max(...buckets.map((bucket) => bucket.minutes), 1);

  if (!state.planId) {
    return <div className="page-stack"><PageHeader eyebrow="Seu progresso" title="Estatísticas" description="Os indicadores serão calculados a partir dos seus próprios registros." /><div className="content-card empty-state generous"><span><BarChart3 size={26} /></span><strong>Ainda não há um plano ativo.</strong><p>Crie um plano e registre estudos para acompanhar tendências reais.</p><Link className="button button-primary" href="/planejamento">Criar plano</Link></div></div>;
  }

  const TrendIcon = changePercent === null || changePercent === 0 ? Minus : changePercent > 0 ? ArrowUpRight : ArrowDownRight;

  return (
    <div className="page-stack">
      <PageHeader eyebrow="Seu progresso" title="Estatísticas" description="Indicadores calculados somente com sessões registradas neste plano." action={<div className="segmented-control period-control" role="group" aria-label="Período das estatísticas">{(["7", "30", "90"] as Period[]).map((value) => <button className={period === value ? "active" : ""} key={value} type="button" onClick={() => setPeriod(value)} aria-pressed={period === value}>{value} dias</button>)}</div>} />

      <section className="metric-grid">
        <article className="metric-card featured"><div><span>Tempo de estudo</span><Clock3 size={20} /></div><strong>{formatMinutes(currentMinutes)}</strong><p><span className={changePercent !== null && changePercent < 0 ? "negative-trend" : ""}><TrendIcon size={14} /> {changePercent === null ? "sem período anterior" : `${Math.abs(changePercent)}%`}</span>{changePercent !== null && " vs. período anterior"}</p></article>
        <article className="metric-card"><div><span>Dias com estudo</span><Flame size={20} /></div><strong>{activeDays} de {periodDays}</strong><p>Conta a partir de 10 minutos</p></article>
        <article className="metric-card"><div><span>Meta semanal</span><Target size={20} /></div><strong>{state.weeklyGoalMinutes ? clampPercent((weekTotal / state.weeklyGoalMinutes) * 100) : 0}%</strong><p>{formatMinutes(weekTotal)} de {formatMinutes(state.weeklyGoalMinutes)}</p></article>
        <article className="metric-card"><div><span>Sessões</span><BookOpen size={20} /></div><strong>{currentSessions.length}</strong><p>{currentSessions.length ? `Média real de ${averageMinutes} min` : "Nenhuma no período"}</p></article>
      </section>

      <div className="stats-main-grid">
        <section className="content-card rhythm-card">
          <div className="section-heading-row"><div><span className="section-kicker neutral"><BarChart3 size={14} /> Ritmo no período</span><h2>{periodDays === 7 ? "Minutos por dia" : periodDays === 30 ? "Blocos de 3 dias" : "Minutos por semana"}</h2></div><span className="trend-badge honest-trend"><TrendIcon size={14} />{changePercent === null ? "Primeiro período" : changePercent === 0 ? "Estável" : changePercent > 0 ? "Acima do anterior" : "Abaixo do anterior"}</span></div>
          <div className="rhythm-chart" role="img" aria-label={`Minutos estudados no período: ${buckets.map((bucket) => `${bucket.label}, ${bucket.minutes} minutos`).join("; ")}`}>
            <div className="chart-y-axis"><span>{maxBucket}m</span><span>{Math.round(maxBucket * .66)}m</span><span>{Math.round(maxBucket * .33)}m</span><span>0</span></div>
            <div className="chart-plot"><div className="chart-grid-lines"><i /><i /><i /><i /></div><div className="chart-bars">{buckets.map((bucket) => <div className="rhythm-column" key={bucket.key}><span className="bar-value">{bucket.minutes ? `${bucket.minutes}m` : ""}</span><div className="rhythm-track"><i style={{ height: `${(bucket.minutes / maxBucket) * 100}%` }} /></div><small>{bucket.label}</small></div>)}</div></div>
          </div>
        </section>

        <aside className="best-day-card">
          <span className="explainer-icon"><Sparkles size={21} /></span><small>Destaque do período</small>
          {bestEntry ? <><h2>{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "short" }).format(new Date(`${bestEntry[0]}T12:00:00Z`))}</h2><strong>{formatMinutes(Math.round(bestEntry[1]))}</strong><p>Foi o dia com mais tempo líquido registrado no período selecionado.</p><div className="best-day-foot"><span>Sessões no dia</span><strong>{currentSessions.filter((session) => session.date === bestEntry[0]).length}</strong></div></> : <><h2>Sem destaque ainda.</h2><p>Registre seu primeiro estudo neste período para preencher este cartão.</p></>}
        </aside>
      </div>

      <section className="content-card subject-progress-card">
        <div className="section-heading-row"><div><span className="section-kicker neutral">Desempenho por matéria</span><h2>Cobertura e atividade no período</h2></div><span className="soft-badge">{state.subjects.length} {state.subjects.length === 1 ? "matéria" : "matérias"}</span></div>
        <div className="subject-progress-list detailed-subject-stats">
          {state.subjects.map((subject) => {
            const subjectSessions = currentSessions.filter((session) => session.subjectId === subject.id);
            const subjectMinutes = Math.round(subjectSessions.reduce((sum, session) => sum + session.durationSeconds, 0) / 60);
            const questions = subjectSessions.reduce((sum, session) => sum + (session.questionsTotal ?? 0), 0);
            const correct = subjectSessions.reduce((sum, session) => sum + (session.questionsCorrect ?? 0), 0);
            const topicProgress = subject.topicsTotal ? clampPercent((subject.topicsCompleted / subject.topicsTotal) * 100) : 0;
            return <article key={subject.id}><span className="subject-swatch" style={{ background: subject.color }} /><div className="subject-progress-copy"><strong>{subject.name}</strong><span>{subject.topicsCompleted} de {subject.topicsTotal} tópicos · {subjectSessions.length} {subjectSessions.length === 1 ? "sessão" : "sessões"}</span></div><div className="subject-progress-bar"><span style={{ width: `${topicProgress}%`, background: subject.color }} /></div><strong className="subject-progress-value">{topicProgress}%</strong><div className="subject-stat-tail"><strong>{formatMinutes(subjectMinutes)}</strong><span>{questions ? `${Math.round((correct / questions) * 100)}% em ${questions} questões` : "sem questões"}</span></div></article>;
          })}
          {state.subjects.length === 0 && <div className="empty-state"><span><BookOpen size={24} /></span><strong>Nenhuma matéria cadastrada.</strong><p>Adicione matérias para separar seus indicadores.</p></div>}
        </div>
      </section>
    </div>
  );
}

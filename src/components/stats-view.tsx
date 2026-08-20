"use client";

import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Clock3,
  Flame,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";

import { PageHeader } from "./page-header";
import { clampPercent, formatMinutes } from "@/lib/format";
import { useStudy } from "@/providers/study-provider";

type Period = "7" | "30" | "90";

export function StatsView() {
  const { state } = useStudy();
  const [period, setPeriod] = useState<Period>("7");
  const weekTotal = state.week.reduce((sum, day) => sum + day.minutes, 0);
  const sessionTotal = state.sessions.reduce((sum, session) => sum + session.durationSeconds, 0);
  const multiplier = period === "7" ? 1 : period === "30" ? 3.7 : 10.2;
  const displayedMinutes = Math.round((sessionTotal / 60) * multiplier);
  const highestDay = state.week.reduce((best, day) => day.minutes > best.minutes ? day : best, state.week[0]);
  const maxMinutes = Math.max(...state.week.map((day) => day.minutes), 1);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Seu progresso"
        title="Estatísticas"
        description="Sinais claros sobre seu ritmo, sem transformar estudo em competição."
        action={
          <div className="segmented-control period-control" aria-label="Período das estatísticas">
            {(["7", "30", "90"] as Period[]).map((value) => (
              <button className={period === value ? "active" : ""} key={value} type="button" onClick={() => setPeriod(value)}>{value} dias</button>
            ))}
          </div>
        }
      />

      <section className="metric-grid">
        <article className="metric-card featured">
          <div><span>Tempo de estudo</span><Clock3 size={20} /></div>
          <strong>{formatMinutes(displayedMinutes)}</strong>
          <p><span><ArrowUpRight size={14} /> 18%</span> acima do período anterior</p>
        </article>
        <article className="metric-card">
          <div><span>Constância</span><Flame size={20} /></div>
          <strong>{state.currentStreak} dias</strong>
          <p>Melhor sequência atual</p>
        </article>
        <article className="metric-card">
          <div><span>Meta semanal</span><Target size={20} /></div>
          <strong>{clampPercent((weekTotal / state.weeklyGoalMinutes) * 100)}%</strong>
          <p>{formatMinutes(weekTotal)} de {formatMinutes(state.weeklyGoalMinutes)}</p>
        </article>
        <article className="metric-card">
          <div><span>Sessões</span><BookOpen size={20} /></div>
          <strong>{Math.round(state.sessions.length * multiplier)}</strong>
          <p>Média de 52 min por sessão</p>
        </article>
      </section>

      <div className="stats-main-grid">
        <section className="content-card rhythm-card">
          <div className="section-heading-row">
            <div><span className="section-kicker neutral"><BarChart3 size={14} /> Ritmo semanal</span><h2>Minutos por dia</h2></div>
            <span className="trend-badge"><TrendingUp size={14} /> Em evolução</span>
          </div>
          <div className="rhythm-chart" aria-label="Gráfico de minutos estudados na semana">
            <div className="chart-y-axis"><span>120m</span><span>80m</span><span>40m</span><span>0</span></div>
            <div className="chart-plot">
              <div className="chart-grid-lines"><i /><i /><i /><i /></div>
              <div className="chart-bars">
                {state.week.map((day) => (
                  <div className={`rhythm-column${day.isToday ? " today" : ""}`} key={day.day}>
                    <span className="bar-value">{day.minutes ? `${day.minutes}m` : ""}</span>
                    <div className="rhythm-track"><i style={{ height: `${(day.minutes / maxMinutes) * 100}%` }} /></div>
                    <small>{day.day}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <aside className="best-day-card">
          <span className="explainer-icon"><Sparkles size={21} /></span>
          <small>Destaque da semana</small>
          <h2>{highestDay.day} foi seu melhor dia.</h2>
          <strong>{formatMinutes(highestDay.minutes)}</strong>
          <p>Você completou dois blocos longos e manteve pausas regulares.</p>
          <div className="best-day-foot"><span>Ritmo ideal</span><strong>45–55 min</strong></div>
        </aside>
      </div>

      <section className="content-card subject-progress-card">
        <div className="section-heading-row">
          <div><span className="section-kicker neutral">Cobertura do edital</span><h2>Progresso por disciplina</h2></div>
          <span className="soft-badge">{state.subjects.length} matérias</span>
        </div>
        <div className="subject-progress-list">
          {state.subjects.map((subject) => {
            const topicProgress = clampPercent((subject.topicsCompleted / subject.topicsTotal) * 100);
            return (
              <article key={subject.id}>
                <span className="subject-swatch" style={{ background: subject.color }} />
                <div className="subject-progress-copy"><strong>{subject.name}</strong><span>{subject.topicsCompleted} de {subject.topicsTotal} tópicos</span></div>
                <div className="subject-progress-bar"><span style={{ width: `${topicProgress}%`, background: subject.color }} /></div>
                <strong className="subject-progress-value">{topicProgress}%</strong>
                <span className="subject-study-time">{formatMinutes(subject.completedMinutes)}</span>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

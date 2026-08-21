"use client";

import {
  Check,
  ChevronDown,
  CloudAlert,
  CloudCheck,
  LoaderCircle,
  LogOut,
  Plus,
  Settings,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { DesktopNav, MobileNav } from "./app-nav";
import { Logo } from "./logo";
import { TimerDock } from "./timer-dock";
import { logoutAction } from "@/app/auth-actions";
import { switchPlanAction } from "@/app/(app)/study-actions";
import { ActionFeedback } from "@/components/action-feedback";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useStudy } from "@/providers/study-provider";

interface AppShellProps {
  children: ReactNode;
  user: {
    displayName: string;
    email: string;
  };
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "AT";
}

export function AppShell({ children, user }: AppShellProps) {
  const { state, syncStatus, syncMessage } = useStudy();
  const planAction = useActionFeedback();
  const timerBusy = state.timer.status !== "idle";
  const SyncIcon = syncStatus === "error"
    ? CloudAlert
    : syncStatus === "saving"
      ? LoaderCircle
      : CloudCheck;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Logo />
        <details className="plan-switcher-menu">
          <summary className="plan-switcher">
            <div className="plan-icon">{state.planName.slice(0, 2).toUpperCase()}</div>
            <div><span>Plano ativo</span><strong>{state.planName}</strong></div>
            <ChevronDown size={16} />
          </summary>
          <div className="plan-switcher-popover">
            <span className="popover-label">Trocar de plano</span>
            {timerBusy && <p>Conclua ou descarte o foco atual antes de trocar.</p>}
            {state.plans.filter((plan) => plan.status !== "archived").map((plan) => (
              <button key={plan.id} type="button" disabled={planAction.pending || plan.id === state.planId || timerBusy} onClick={() => planAction.run(() => switchPlanAction(plan.id))}>
                <span className="mini-plan-icon">{plan.name.slice(0, 2).toUpperCase()}</span>
                <span><strong>{plan.name}</strong><small>{plan.id === state.planId ? "Ativo" : "Abrir plano"}</small></span>
                {plan.id === state.planId && <Check size={14} />}
              </button>
            ))}
            {state.plans.filter((plan) => plan.status !== "archived").length === 0 && <p>Nenhum plano criado.</p>}
            <Link href="/planejamento"><Plus size={15} /> Criar ou gerenciar planos</Link>
          </div>
        </details>
        <DesktopNav />

        <div className="sidebar-footer">
          <div className={`local-mode sync-${syncStatus}`} title={syncMessage}>
            <SyncIcon className={syncStatus === "saving" ? "spin" : ""} size={17} />
            <div>
              <strong>{syncStatus === "error" ? "Atenção" : "Supabase conectado"}</strong>
              <span>{syncStatus === "saving" ? "Salvando…" : syncStatus === "error" ? "Tentar novamente" : "Dados privados"}</span>
            </div>
          </div>
          <div className="profile-row">
            <span className="avatar" aria-hidden="true">{initials(user.displayName)}</span>
            <span className="profile-copy">
              <strong>{user.displayName}</strong>
              <span>{user.email || "Conta convidada"}</span>
            </span>
            <form action={logoutAction}>
              <button className="icon-button profile-logout" type="submit" aria-label={`Sair da conta de ${user.email || user.displayName}`} title="Sair da conta"><LogOut size={16} /></button>
            </form>
          </div>
        </div>
      </aside>

      <div className="mobile-topbar">
        <Logo />
        <div className="mobile-topbar-actions">
          <Link className="mobile-plan-link" href="/planejamento">{state.planId ? state.planName : "Criar plano"}</Link>
          <Link className="icon-button" href="/configuracoes" aria-label="Abrir configurações"><Settings size={19} /></Link>
          <form action={logoutAction}><button className="icon-button" type="submit" aria-label="Sair da conta"><LogOut size={19} /></button></form>
        </div>
      </div>

      <div className="app-viewport">
        <main className="app-main">{children}</main>
      </div>
      <TimerDock />
      <MobileNav />
      {planAction.feedback && <div className="global-action-feedback"><ActionFeedback result={planAction.feedback} onDismiss={() => planAction.setFeedback(null)} /></div>}
      {syncStatus === "error" && !planAction.feedback && <div className="global-action-feedback"><ActionFeedback result={{ ok: false, message: syncMessage }} /></div>}
    </div>
  );
}

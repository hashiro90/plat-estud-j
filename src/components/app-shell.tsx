"use client";

import {
  ChevronDown,
  CloudAlert,
  CloudCheck,
  LoaderCircle,
  LogOut,
} from "lucide-react";
import type { ReactNode } from "react";

import { DesktopNav, MobileNav } from "./app-nav";
import { Logo } from "./logo";
import { TimerDock } from "./timer-dock";
import { logoutAction } from "@/app/auth-actions";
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
  const SyncIcon = syncStatus === "error"
    ? CloudAlert
    : syncStatus === "saving"
      ? LoaderCircle
      : CloudCheck;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Logo />
        <div className="plan-switcher">
          <div className="plan-icon">AL</div>
          <div>
            <span>Plano ativo</span>
            <strong>{state.planName}</strong>
          </div>
          <ChevronDown size={16} />
        </div>
        <DesktopNav />

        <div className="sidebar-footer">
          <div className={`local-mode sync-${syncStatus}`} title={syncMessage}>
            <SyncIcon className={syncStatus === "saving" ? "spin" : ""} size={17} />
            <div>
              <strong>{syncStatus === "error" ? "Atenção" : "Supabase conectado"}</strong>
              <span>{syncStatus === "saving" ? "Salvando…" : syncStatus === "error" ? "Tentar novamente" : "Dados privados"}</span>
            </div>
          </div>
          <form action={logoutAction}>
            <button className="profile-row profile-button" type="submit" title="Sair da conta">
              <span className="avatar">{initials(user.displayName)}</span>
              <span className="profile-copy">
                <strong>{user.displayName}</strong>
                <span>{user.email || "Conta convidada"}</span>
              </span>
              <LogOut size={15} />
            </button>
          </form>
        </div>
      </aside>

      <div className="mobile-topbar">
        <Logo />
        <form action={logoutAction}>
          <button className="icon-button" type="submit" aria-label="Sair da conta">
            <LogOut size={19} />
          </button>
        </form>
      </div>

      <div className="app-viewport">
        <main className="app-main">{children}</main>
      </div>
      <TimerDock />
      <MobileNav />
    </div>
  );
}

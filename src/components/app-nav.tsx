"use client";

import {
  BarChart3,
  CalendarDays,
  History,
  LayoutDashboard,
  RotateCcw,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Hoje", icon: LayoutDashboard },
  { href: "/planejamento", label: "Meu plano", icon: CalendarDays },
  { href: "/revisoes", label: "Revisões", icon: RotateCcw },
  { href: "/historico", label: "Histórico", icon: History },
  { href: "/estatisticas", label: "Estatísticas", icon: BarChart3 },
];

function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === href : pathname.startsWith(href);
}

export function DesktopNav() {
  const pathname = usePathname();

  return (
    <nav className="desktop-nav" aria-label="Navegação principal">
      <p className="nav-label">Meu estudo</p>
      {items.map((item) => {
        const Icon = item.icon;
        const active = isCurrent(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-link${active ? " active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={19} strokeWidth={active ? 2.3 : 1.9} />
            <span>{item.label}</span>
          </Link>
        );
      })}

      <p className="nav-label nav-label-secondary">Preferências</p>
      <Link
        href="/configuracoes"
        className={`nav-link${isCurrent(pathname, "/configuracoes") ? " active" : ""}`}
        aria-current={isCurrent(pathname, "/configuracoes") ? "page" : undefined}
      >
        <Settings size={19} strokeWidth={1.9} />
        <span>Configurações</span>
      </Link>
    </nav>
  );
}

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-nav" aria-label="Navegação principal móvel">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isCurrent(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`mobile-nav-link${active ? " active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
            <span>{item.label === "Meu plano" ? "Plano" : item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

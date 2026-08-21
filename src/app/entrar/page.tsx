import { Check, LockKeyhole, Sparkles } from "lucide-react";

import { Logo } from "@/components/logo";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; conta?: string }>;
}) {
  const parameters = await searchParams;
  const next = parameters.next?.startsWith("/") && !parameters.next.startsWith("//")
    ? parameters.next
    : "/";

  return (
    <main className="login-page">
      <section className="login-story">
        <Logo light />
        <div className="login-story-copy">
          <span className="login-eyebrow"><Sparkles size={15} /> Seu estudo, com direção</span>
          <h1>Menos tempo organizando. Mais tempo aprendendo.</h1>
          <p>Um espaço privado para transformar disponibilidade em um plano simples e possível.</p>
          <div className="login-benefits">
            <span><Check size={15} /> Planejamento semanal ajustável</span>
            <span><Check size={15} /> Foco, revisões e histórico juntos</span>
            <span><Check size={15} /> Sem pagamentos ou planos comerciais</span>
          </div>
        </div>
        <small>Feito para acompanhar o seu ritmo.</small>
      </section>
      <section className="login-form-panel">
        <div className="login-form-card">
          <span className="login-lock"><LockKeyhole size={20} /></span>
          <small>ACESSO PRIVADO</small>
          <h2>Bem-vindo ao Atlas.</h2>
          <p>Entre com a conta convidada. Seu plano e seu histórico ficam protegidos no Supabase.</p>
          {parameters.conta === "excluida" && <p className="auth-message success">Sua conta e seus dados foram excluídos.</p>}
          <LoginForm next={next} />
          <div className="login-divider"><span /> acesso por convite <span /></div>
          <p className="login-footnote">Não há cadastro público, pagamentos ou planos comerciais.</p>
        </div>
      </section>
    </main>
  );
}

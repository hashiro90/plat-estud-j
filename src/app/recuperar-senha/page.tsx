import { ArrowLeft, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { PasswordResetForm } from "@/components/password-reset-form";

export default function PasswordRecoveryPage() {
  return (
    <main className="login-page">
      <section className="login-story">
        <Logo light />
        <div className="login-story-copy">
          <span className="login-eyebrow"><Sparkles size={15} /> Retome seu acesso</span>
          <h1>Um link seguro e você volta ao seu plano.</h1>
          <p>Enviaremos a recuperação apenas para uma conta convidada já existente.</p>
          <div className="login-benefits">
            <span><ShieldCheck size={15} /> Sessão protegida pelo Supabase Auth</span>
            <span><LockKeyhole size={15} /> O link expira e só pode ser usado uma vez</span>
          </div>
        </div>
        <small>Seus dados continuam privados durante a recuperação.</small>
      </section>
      <section className="login-form-panel">
        <div className="login-form-card">
          <span className="login-lock"><LockKeyhole size={20} /></span>
          <small>RECUPERAR SENHA</small>
          <h2>Vamos reencontrar sua conta.</h2>
          <p>Digite o mesmo e-mail usado no convite do Atlas.</p>
          <PasswordResetForm />
          <Link className="auth-back-link" href="/entrar"><ArrowLeft size={14} /> Voltar para entrar</Link>
        </div>
      </section>
    </main>
  );
}

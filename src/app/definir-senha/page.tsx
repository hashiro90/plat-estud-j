import { KeyRound, ShieldCheck, Sparkles } from "lucide-react";

import { Logo } from "@/components/logo";
import { UpdatePasswordForm } from "@/components/update-password-form";

export default function UpdatePasswordPage() {
  return (
    <main className="login-page">
      <section className="login-story">
        <Logo light />
        <div className="login-story-copy">
          <span className="login-eyebrow"><Sparkles size={15} /> Última etapa</span>
          <h1>Escolha uma senha forte e siga estudando.</h1>
          <p>Esta alteração vale para o seu acesso privado ao Atlas.</p>
          <div className="login-benefits">
            <span><ShieldCheck size={15} /> Pelo menos 8 caracteres</span>
            <span><KeyRound size={15} /> Use uma senha exclusiva para esta conta</span>
          </div>
        </div>
        <small>A sessão de recuperação precisa estar válida.</small>
      </section>
      <section className="login-form-panel">
        <div className="login-form-card">
          <span className="login-lock"><KeyRound size={20} /></span>
          <small>NOVA SENHA</small>
          <h2>Defina seu novo acesso.</h2>
          <p>Depois de salvar, você será levado ao seu plano.</p>
          <UpdatePasswordForm />
        </div>
      </section>
    </main>
  );
}

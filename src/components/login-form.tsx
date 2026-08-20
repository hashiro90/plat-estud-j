"use client";

import { KeyRound, Mail } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";

import { loginAction, type AuthFormState } from "@/app/auth-actions";
import { AuthSubmitButton } from "@/components/auth-submit-button";

const initialState: AuthFormState = { status: "idle", message: "" };

export function LoginForm({ next = "/" }: { next?: string }) {
  const [state, formAction] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="auth-form">
      <input type="hidden" name="next" value={next} />
      <label className="login-input">
        <Mail size={17} />
        <input name="email" type="email" autoComplete="email" required aria-label="E-mail" />
        <span>E-mail</span>
      </label>
      <label className="login-input">
        <KeyRound size={17} />
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-label="Senha"
        />
        <span>Senha</span>
      </label>
      {state.message && <p className={`auth-message ${state.status}`}>{state.message}</p>}
      <AuthSubmitButton idleLabel="Entrar no Atlas" />
      <Link className="auth-text-link" href="/recuperar-senha">
        Esqueci minha senha
      </Link>
    </form>
  );
}

"use client";

import { KeyRound } from "lucide-react";
import { useActionState } from "react";

import { updatePasswordAction, type AuthFormState } from "@/app/auth-actions";
import { AuthSubmitButton } from "@/components/auth-submit-button";

const initialState: AuthFormState = { status: "idle", message: "" };

export function UpdatePasswordForm() {
  const [state, formAction] = useActionState(updatePasswordAction, initialState);
  return (
    <form action={formAction} className="auth-form">
      <label className="login-input">
        <KeyRound size={17} />
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          aria-label="Nova senha"
        />
        <span>Nova senha</span>
      </label>
      <label className="login-input">
        <KeyRound size={17} />
        <input
          name="password_confirmation"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          aria-label="Confirmar nova senha"
        />
        <span>Confirmar senha</span>
      </label>
      {state.message && <p className={`auth-message ${state.status}`}>{state.message}</p>}
      <AuthSubmitButton idleLabel="Salvar nova senha" />
    </form>
  );
}

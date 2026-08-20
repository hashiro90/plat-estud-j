"use client";

import { Mail } from "lucide-react";
import { useActionState } from "react";

import {
  requestPasswordResetAction,
  type AuthFormState,
} from "@/app/auth-actions";
import { AuthSubmitButton } from "@/components/auth-submit-button";

const initialState: AuthFormState = { status: "idle", message: "" };

export function PasswordResetForm() {
  const [state, formAction] = useActionState(requestPasswordResetAction, initialState);
  return (
    <form action={formAction} className="auth-form">
      <label className="login-input">
        <Mail size={17} />
        <input name="email" type="email" autoComplete="email" required aria-label="E-mail" />
        <span>E-mail da conta</span>
      </label>
      {state.message && <p className={`auth-message ${state.status}`}>{state.message}</p>}
      <AuthSubmitButton idleLabel="Enviar link seguro" />
    </form>
  );
}

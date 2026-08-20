"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { requireAuthIdentity } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AuthFormState {
  status: "idle" | "error" | "success";
  message: string;
}

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function safeDestination(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export async function loginAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = field(formData, "email").toLowerCase();
  const password = field(formData, "password");

  if (!email || !email.includes("@") || !password) {
    return { status: "error", message: "Informe seu e-mail e sua senha." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { status: "error", message: "E-mail ou senha incorretos." };
  }

  redirect(safeDestination(field(formData, "next")));
}

export async function requestPasswordResetAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = field(formData, "email").toLowerCase();
  if (!email || !email.includes("@")) {
    return { status: "error", message: "Informe um e-mail válido." };
  }

  const requestHeaders = await headers();
  const origin =
    requestHeaders.get("origin") ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:4317";
  const supabase = await createServerSupabaseClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/definir-senha`,
  });

  return {
    status: "success",
    message: "Se esse e-mail estiver cadastrado, o link de recuperação chegará em instantes.",
  };
}

export async function updatePasswordAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const password = field(formData, "password");
  const confirmation = field(formData, "password_confirmation");

  if (password.length < 8) {
    return { status: "error", message: "A nova senha precisa ter pelo menos 8 caracteres." };
  }
  if (password !== confirmation) {
    return { status: "error", message: "As senhas não coincidem." };
  }

  await requireAuthIdentity();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { status: "error", message: "Não foi possível atualizar a senha. Solicite outro link." };
  }

  redirect("/");
}

export async function logoutAction() {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  redirect("/entrar");
}

import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AuthIdentity {
  userId: string;
  email: string;
}

export const requireAuthIdentity = cache(async (): Promise<AuthIdentity> => {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims?.sub) redirect("/entrar");

  return {
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
  };
});

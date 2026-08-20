"use server";

import { revalidatePath } from "next/cache";

import { requireAuthIdentity } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function numericId(value: string) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) throw new Error("Identificador inválido.");
  return parsed;
}

function check(error: { message: string } | null, context: string) {
  if (error) throw new Error(`${context}: ${error.message}`);
}

export async function setTaskCompletedAction(taskId: string, completed: boolean) {
  await requireAuthIdentity();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("study_tasks")
    .update({
      status: completed ? "completed" : "pending",
      completed_at: completed ? new Date().toISOString() : null,
    })
    .eq("id", numericId(taskId));
  check(error, "Não foi possível atualizar a tarefa");
  revalidatePath("/", "layout");
}

export async function recordTaskSessionAction(taskId: string, durationSeconds: number) {
  await requireAuthIdentity();
  const safeDuration = Math.max(60, Math.min(86_400, Math.round(durationSeconds)));
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("record_task_session", {
    p_task_id: numericId(taskId),
    p_duration_seconds: safeDuration,
  });
  check(error, "Não foi possível concluir a sessão");
  revalidatePath("/", "layout");
}

export async function completeReviewAction(reviewId: string) {
  await requireAuthIdentity();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("complete_review_occurrence", {
    p_review_id: numericId(reviewId),
    p_rating: "normal",
  });
  check(error, "Não foi possível concluir a revisão");
  revalidatePath("/", "layout");
}

export async function updateSubjectMinutesAction(subjectId: string, targetMinutes: number) {
  await requireAuthIdentity();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("plan_subjects")
    .update({ target_minutes: Math.max(25, Math.min(10_080, Math.round(targetMinutes))) })
    .eq("id", numericId(subjectId));
  check(error, "Não foi possível atualizar o tempo da disciplina");
  revalidatePath("/", "layout");
}

export async function reorganizeWeekAction() {
  await requireAuthIdentity();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("reorganize_study_week");
  check(error, "Não foi possível reorganizar a semana");

  revalidatePath("/", "layout");
}

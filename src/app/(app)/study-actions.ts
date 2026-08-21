"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { requireAuthIdentity } from "@/lib/auth/session";
import { loadHistoryPage } from "@/lib/study-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { HistoryCursor, HistoryFilters, HistoryPageData } from "@/lib/types";
import type { WeekPlacement } from "@/lib/week-board";

const objectiveTypes = ["competition", "university", "certification", "residency", "other"] as const;
const planningModes = ["weekly", "cycle"] as const;
const activityTypes = ["theory", "questions", "review", "other"] as const;
const topicStatuses = ["not_started", "in_progress", "completed"] as const;

function numericId(value: string, label = "Identificador") {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) throw new Error(`${label} inválido.`);
  return parsed;
}

function integer(value: number, minimum: number, maximum: number, label: string) {
  const parsed = Math.round(value);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${label} deve ficar entre ${minimum} e ${maximum}.`);
  }
  return parsed;
}

function requiredText(value: string, maximum: number, label: string) {
  const normalized = value.trim();
  if (!normalized) throw new Error(`${label} é obrigatório.`);
  if (normalized.length > maximum) throw new Error(`${label} deve ter até ${maximum} caracteres.`);
  return normalized;
}

function optionalText(value: string | null | undefined, maximum: number, label: string) {
  const normalized = value?.trim() || null;
  if (normalized && normalized.length > maximum) throw new Error(`${label} deve ter até ${maximum} caracteres.`);
  return normalized;
}

function hexColor(value: string) {
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) throw new Error("Escolha uma cor válida.");
  return value.toLowerCase();
}

function softColor(value: string) {
  const color = hexColor(value);
  const components = [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16));
  const softened = components.map((component) => Math.round(component * 0.13 + 255 * 0.87));
  return `#${softened.map((component) => component.toString(16).padStart(2, "0")).join("")}`;
}

function isoDate(value: string | null | undefined, label: string) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T12:00:00Z`))) {
    throw new Error(`${label} inválida.`);
  }
  return value;
}

function isoTimestamp(value: string, label: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`${label} inválida.`);
  return date.toISOString();
}

function validReviewIntervals(values: number[]) {
  const intervals = values.map((value) => integer(value, 1, 3650, "Intervalo de revisão"));
  if (!intervals.length || intervals.length > 20) throw new Error("Informe de 1 a 20 intervalos de revisão.");
  if (new Set(intervals).size !== intervals.length || intervals.some((value, index) => index > 0 && value <= intervals[index - 1])) {
    throw new Error("Os intervalos devem ser únicos e estar em ordem crescente.");
  }
  return intervals;
}

function check(error: { message: string } | null, context: string) {
  if (error) throw new Error(`${context}: ${error.message}`);
}

function friendlyMessage(error: unknown, fallback: string) {
  const raw = error instanceof Error ? error.message : fallback;
  const translations: Array<[string, string]> = [
    ["Add at least one subject", "Adicione pelo menos uma matéria antes de gerar a semana."],
    ["This week has no remaining availability", "Não há mais disponibilidade nesta semana. Adicione um bloco manual ou prepare a próxima semana."],
    ["Configure at least one day", "Defina tempo disponível em pelo menos um dia."],
    ["Study plan not found", "Plano não encontrado ou sem permissão."],
    ["Subject not found", "Matéria não encontrada ou arquivada."],
    ["Topic not found", "Tópico não encontrado ou arquivado."],
    ["Pending review not found", "Esta revisão já foi atualizada."],
    ["Task is not pending", "Esta tarefa já foi concluída ou descartada."],
    ["Complete review from review queue", "Conclua este bloco pela fila de revisões."],
    ["study_sessions_one_open_per_user_idx", "Já existe um cronômetro ativo nesta conta. Atualize a página para retomá-lo."],
    ["Active timer not found", "Este cronômetro já foi encerrado em outro lugar. Atualize a página."],
    ["Open timer segment not found", "O segmento ativo do cronômetro não foi encontrado. Atualize a página."],
    ["Timer exceeds the 24 hour limit", "O cronômetro atingiu o limite de 24 horas."],
    ["Finish active timer before reordering week", "Conclua ou descarte o foco atual antes de reorganizar a semana."],
    ["Week placements do not match pending tasks", "A agenda mudou em outra aba. Atualize a página e tente novamente."],
    ["Week placements changed during reorder", "A agenda mudou durante a organização. Atualize a página e tente novamente."],
    ["Invalid week placements", "A nova ordem da semana é inválida. Atualize a página e tente novamente."],
    ["Invalid week reorder request", "Não foi possível identificar a semana que será reorganizada."],
    ["duplicate key value", "Já existe um item igual ou esta ação já foi concluída."],
  ];
  return translations.find(([source]) => raw.includes(source))?.[1] ?? raw ?? fallback;
}

function success<T = undefined>(message: string, data?: T): ActionResult<T> {
  return { ok: true, message, data };
}

function failure(error: unknown, fallback: string): ActionResult {
  return { ok: false, message: friendlyMessage(error, fallback) };
}

function refreshWorkspace() {
  revalidatePath("/", "layout");
}

export async function loadHistoryPageAction(
  filters: HistoryFilters,
  cursor: HistoryCursor | null = null,
): Promise<ActionResult<HistoryPageData>> {
  try {
    const page = await loadHistoryPage(filters, cursor);
    return success("Histórico atualizado.", page);
  } catch (error) {
    return { ...failure(error, "Não foi possível carregar o histórico."), data: undefined };
  }
}

export async function createPlanAction(input: {
  name: string;
  objectiveType: string;
  examDate?: string | null;
  weeklyGoalMinutes: number;
  planningMode: string;
  availabilityMinutes: number[];
  reviewIntervals: number[];
}): Promise<ActionResult<{ id: string }>> {
  await requireAuthIdentity();
  try {
    const name = requiredText(input.name, 120, "Nome do plano");
    if (!objectiveTypes.includes(input.objectiveType as (typeof objectiveTypes)[number])) throw new Error("Selecione um objetivo válido.");
    if (!planningModes.includes(input.planningMode as (typeof planningModes)[number])) throw new Error("Selecione um modo de planejamento válido.");
    if (input.availabilityMinutes.length !== 7) throw new Error("Informe a disponibilidade dos sete dias.");
    const availability = input.availabilityMinutes.map((value) => integer(value, 0, 1440, "Disponibilidade diária"));
    const intervals = validReviewIntervals(input.reviewIntervals);

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("create_study_plan", {
      p_name: name,
      p_objective_type: input.objectiveType,
      p_exam_date: isoDate(input.examDate, "Data da prova") ?? undefined,
      p_weekly_goal_minutes: integer(input.weeklyGoalMinutes, 25, 10080, "Meta semanal"),
      p_planning_mode: input.planningMode,
      p_availability_minutes: availability,
      p_review_intervals: intervals,
    });
    check(error, "Não foi possível criar o plano");
    if (data === null) throw new Error("O plano não retornou um identificador.");
    refreshWorkspace();
    return success("Plano criado. Agora adicione suas matérias.", { id: String(data) });
  } catch (error) {
    return { ...failure(error, "Não foi possível criar o plano."), data: undefined };
  }
}

export async function updatePlanAction(input: {
  planId: string;
  name: string;
  objectiveType: string;
  examDate?: string | null;
  weeklyGoalMinutes: number;
  planningMode: string;
  reviewCapacityPercent: number;
  minimumBlockMinutes: number;
}): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    if (!objectiveTypes.includes(input.objectiveType as (typeof objectiveTypes)[number])) throw new Error("Selecione um objetivo válido.");
    if (!planningModes.includes(input.planningMode as (typeof planningModes)[number])) throw new Error("Selecione um modo de planejamento válido.");
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("study_plans")
      .update({
        name: requiredText(input.name, 120, "Nome do plano"),
        objective_type: input.objectiveType,
        exam_date: isoDate(input.examDate, "Data da prova"),
        weekly_goal_minutes: integer(input.weeklyGoalMinutes, 25, 10080, "Meta semanal"),
        planning_mode: input.planningMode,
        review_capacity_percent: integer(input.reviewCapacityPercent, 0, 80, "Reserva para revisões"),
        minimum_block_minutes: integer(input.minimumBlockMinutes, 10, 180, "Bloco mínimo"),
      })
      .eq("id", numericId(input.planId, "Plano"))
      .eq("user_id", identity.userId)
      .neq("status", "archived")
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível atualizar o plano");
    if (!data) throw new Error("Plano não encontrado ou arquivado.");
    refreshWorkspace();
    return success("Configurações do plano salvas.");
  } catch (error) {
    return failure(error, "Não foi possível atualizar o plano.");
  }
}

export async function switchPlanAction(planId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("set_active_study_plan", { p_plan_id: numericId(planId, "Plano") });
    check(error, "Não foi possível trocar de plano");
    refreshWorkspace();
    return success("Plano ativo alterado.");
  } catch (error) {
    return failure(error, "Não foi possível trocar de plano.");
  }
}

export async function archivePlanAction(planId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("archive_study_plan", { p_plan_id: numericId(planId, "Plano") });
    check(error, "Não foi possível arquivar o plano");
    refreshWorkspace();
    return success("Plano arquivado; o histórico foi preservado.");
  } catch (error) {
    return failure(error, "Não foi possível arquivar o plano.");
  }
}

export async function restorePlanAction(planId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("restore_study_plan", { p_plan_id: numericId(planId, "Plano") });
    check(error, "Não foi possível restaurar o plano");
    refreshWorkspace();
    return success("Plano restaurado e ativado.");
  } catch (error) {
    return failure(error, "Não foi possível restaurar o plano.");
  }
}

export async function createSubjectAction(input: {
  planId: string;
  name: string;
  shortName: string;
  color: string;
  importance: number;
  difficulty: number;
}): Promise<ActionResult<{ id: string }>> {
  const identity = await requireAuthIdentity();
  try {
    const planId = numericId(input.planId, "Plano");
    const supabase = await createServerSupabaseClient();
    const orderResult = await supabase
      .from("plan_subjects")
      .select("sort_order")
      .eq("plan_id", planId)
      .eq("user_id", identity.userId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    check(orderResult.error, "Não foi possível ordenar a matéria");
    const color = hexColor(input.color);
    const { data, error } = await supabase
      .from("plan_subjects")
      .insert({
        plan_id: planId,
        user_id: identity.userId,
        name: requiredText(input.name, 120, "Nome da matéria"),
        short_name: requiredText(input.shortName || input.name, 40, "Nome curto"),
        color,
        soft_color: softColor(color),
        importance: integer(input.importance, 1, 5, "Importância"),
        difficulty: integer(input.difficulty, 1, 5, "Dificuldade"),
        target_minutes: 1,
        sort_order: (orderResult.data?.sort_order ?? -1) + 1,
      })
      .select("id")
      .single();
    check(error, "Não foi possível criar a matéria");
    if (!data) throw new Error("A matéria não retornou um identificador.");
    refreshWorkspace();
    return success("Matéria adicionada.", { id: String(data.id) });
  } catch (error) {
    return { ...failure(error, "Não foi possível criar a matéria."), data: undefined };
  }
}

export async function updateSubjectAction(input: {
  subjectId: string;
  name: string;
  shortName: string;
  color: string;
  importance: number;
  difficulty: number;
}): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const color = hexColor(input.color);
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("plan_subjects")
      .update({
        name: requiredText(input.name, 120, "Nome da matéria"),
        short_name: requiredText(input.shortName || input.name, 40, "Nome curto"),
        color,
        soft_color: softColor(color),
        importance: integer(input.importance, 1, 5, "Importância"),
        difficulty: integer(input.difficulty, 1, 5, "Dificuldade"),
      })
      .eq("id", numericId(input.subjectId, "Matéria"))
      .eq("user_id", identity.userId)
      .is("archived_at", null)
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível atualizar a matéria");
    if (!data) throw new Error("Matéria não encontrada ou arquivada.");
    refreshWorkspace();
    return success("Matéria atualizada.");
  } catch (error) {
    return failure(error, "Não foi possível atualizar a matéria.");
  }
}

export async function archiveSubjectAction(subjectId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const id = numericId(subjectId, "Matéria");
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("archive_plan_subject", { p_subject_id: id });
    check(error, "Não foi possível arquivar a matéria");
    if (data === null) throw new Error("Matéria não encontrada ou arquivada.");
    refreshWorkspace();
    return success("Matéria arquivada; sessões antigas continuam no histórico.");
  } catch (error) {
    return failure(error, "Não foi possível arquivar a matéria.");
  }
}

export async function restoreSubjectAction(subjectId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("restore_plan_subject", {
      p_subject_id: numericId(subjectId, "Matéria"),
    });
    check(error, "Não foi possível restaurar a matéria");
    if (data === null) throw new Error("Matéria arquivada não encontrada.");
    refreshWorkspace();
    return success("Matéria e tópicos relacionados restaurados.");
  } catch (error) {
    return failure(error, "Não foi possível restaurar a matéria.");
  }
}

export async function moveSubjectAction(subjectId: string, direction: "up" | "down"): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const id = numericId(subjectId, "Matéria");
    const supabase = await createServerSupabaseClient();
    const currentResult = await supabase
      .from("plan_subjects")
      .select("id, plan_id, sort_order")
      .eq("id", id)
      .eq("user_id", identity.userId)
      .is("archived_at", null)
      .maybeSingle();
    check(currentResult.error, "Não foi possível carregar a matéria");
    if (!currentResult.data) throw new Error("Matéria não encontrada.");
    let neighborQuery = supabase
      .from("plan_subjects")
      .select("id, sort_order")
      .eq("plan_id", currentResult.data.plan_id)
      .eq("user_id", identity.userId)
      .is("archived_at", null);
    neighborQuery = direction === "up"
      ? neighborQuery.lt("sort_order", currentResult.data.sort_order).order("sort_order", { ascending: false })
      : neighborQuery.gt("sort_order", currentResult.data.sort_order).order("sort_order", { ascending: true });
    const neighborResult = await neighborQuery.limit(1).maybeSingle();
    check(neighborResult.error, "Não foi possível localizar a posição");
    if (!neighborResult.data) return success("A matéria já está no limite da lista.");
    const first = await supabase.from("plan_subjects").update({ sort_order: neighborResult.data.sort_order }).eq("id", id).eq("user_id", identity.userId);
    check(first.error, "Não foi possível mover a matéria");
    const second = await supabase.from("plan_subjects").update({ sort_order: currentResult.data.sort_order }).eq("id", neighborResult.data.id).eq("user_id", identity.userId);
    check(second.error, "Não foi possível concluir a ordenação");
    refreshWorkspace();
    return success("Ordem das matérias atualizada.");
  } catch (error) {
    return failure(error, "Não foi possível mover a matéria.");
  }
}

export async function createTopicAction(input: { planId: string; subjectId: string; name: string }): Promise<ActionResult<{ id: string }>> {
  const identity = await requireAuthIdentity();
  try {
    const planId = numericId(input.planId, "Plano");
    const subjectId = numericId(input.subjectId, "Matéria");
    const supabase = await createServerSupabaseClient();
    const orderResult = await supabase
      .from("plan_topics")
      .select("sort_order")
      .eq("subject_id", subjectId)
      .eq("user_id", identity.userId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    check(orderResult.error, "Não foi possível ordenar o tópico");
    const { data, error } = await supabase
      .from("plan_topics")
      .insert({
        plan_id: planId,
        subject_id: subjectId,
        user_id: identity.userId,
        name: requiredText(input.name, 180, "Nome do tópico"),
        status: "not_started",
        sort_order: (orderResult.data?.sort_order ?? -1) + 1,
      })
      .select("id")
      .single();
    check(error, "Não foi possível criar o tópico");
    if (!data) throw new Error("O tópico não retornou um identificador.");
    refreshWorkspace();
    return success("Tópico adicionado.", { id: String(data.id) });
  } catch (error) {
    return { ...failure(error, "Não foi possível criar o tópico."), data: undefined };
  }
}

export async function updateTopicAction(input: { topicId: string; name: string; status: string }): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    if (!topicStatuses.includes(input.status as (typeof topicStatuses)[number])) throw new Error("Selecione um status válido.");
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("plan_topics")
      .update({ name: requiredText(input.name, 180, "Nome do tópico"), status: input.status })
      .eq("id", numericId(input.topicId, "Tópico"))
      .eq("user_id", identity.userId)
      .is("archived_at", null)
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível atualizar o tópico");
    if (!data) throw new Error("Tópico não encontrado ou arquivado.");
    refreshWorkspace();
    return success("Tópico atualizado.");
  } catch (error) {
    return failure(error, "Não foi possível atualizar o tópico.");
  }
}

export async function archiveTopicAction(topicId: string): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("plan_topics")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", numericId(topicId, "Tópico"))
      .eq("user_id", identity.userId)
      .is("archived_at", null)
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível arquivar o tópico");
    if (!data) throw new Error("Tópico não encontrado ou arquivado.");
    refreshWorkspace();
    return success("Tópico arquivado; o histórico foi preservado.");
  } catch (error) {
    return failure(error, "Não foi possível arquivar o tópico.");
  }
}

export async function restoreTopicAction(topicId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("restore_plan_topic", {
      p_topic_id: numericId(topicId, "Tópico"),
    });
    check(error, "Não foi possível restaurar o tópico");
    if (data === null) throw new Error("Tópico arquivado não encontrado.");
    refreshWorkspace();
    return success("Tópico restaurado.");
  } catch (error) {
    return failure(error, "Não foi possível restaurar o tópico.");
  }
}

export async function moveTopicAction(topicId: string, direction: "up" | "down"): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const id = numericId(topicId, "Tópico");
    const supabase = await createServerSupabaseClient();
    const currentResult = await supabase
      .from("plan_topics")
      .select("id, subject_id, sort_order")
      .eq("id", id)
      .eq("user_id", identity.userId)
      .is("archived_at", null)
      .maybeSingle();
    check(currentResult.error, "Não foi possível carregar o tópico");
    if (!currentResult.data) throw new Error("Tópico não encontrado.");
    let neighborQuery = supabase
      .from("plan_topics")
      .select("id, sort_order")
      .eq("subject_id", currentResult.data.subject_id)
      .eq("user_id", identity.userId)
      .is("archived_at", null);
    neighborQuery = direction === "up"
      ? neighborQuery.lt("sort_order", currentResult.data.sort_order).order("sort_order", { ascending: false })
      : neighborQuery.gt("sort_order", currentResult.data.sort_order).order("sort_order", { ascending: true });
    const neighborResult = await neighborQuery.limit(1).maybeSingle();
    check(neighborResult.error, "Não foi possível localizar a posição");
    if (!neighborResult.data) return success("O tópico já está no limite da lista.");
    const first = await supabase.from("plan_topics").update({ sort_order: neighborResult.data.sort_order }).eq("id", id).eq("user_id", identity.userId);
    check(first.error, "Não foi possível mover o tópico");
    const second = await supabase.from("plan_topics").update({ sort_order: currentResult.data.sort_order }).eq("id", neighborResult.data.id).eq("user_id", identity.userId);
    check(second.error, "Não foi possível concluir a ordenação");
    refreshWorkspace();
    return success("Ordem dos tópicos atualizada.");
  } catch (error) {
    return failure(error, "Não foi possível mover o tópico.");
  }
}

export async function updateAvailabilityAction(planId: string, values: number[]): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    if (values.length !== 7) throw new Error("Informe a disponibilidade dos sete dias.");
    const availability = values.map((value) => integer(value, 0, 1440, "Disponibilidade diária"));
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("set_plan_availability", {
      p_plan_id: numericId(planId, "Plano"),
      p_availability_minutes: availability,
    });
    check(error, "Não foi possível salvar a disponibilidade");
    refreshWorkspace();
    return success("Disponibilidade semanal salva.");
  } catch (error) {
    return failure(error, "Não foi possível salvar a disponibilidade.");
  }
}

export async function updateReviewSettingsAction(planId: string, intervals: number[]): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const values = validReviewIntervals(intervals);
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("review_profiles")
      .update({ interval_days: values })
      .eq("plan_id", numericId(planId, "Plano"))
      .eq("user_id", identity.userId)
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível atualizar os intervalos");
    if (!data) throw new Error("Perfil de revisão não encontrado.");
    refreshWorkspace();
    return success("Ciclo de revisões atualizado.");
  } catch (error) {
    return failure(error, "Não foi possível atualizar as revisões.");
  }
}

export async function generateWeekAction(planId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("generate_study_week", {
      p_plan_id: numericId(planId, "Plano"),
      p_week_start: undefined,
    });
    check(error, "Não foi possível gerar a semana");
    refreshWorkspace();
    return success("Semana gerada com sua disponibilidade atual.");
  } catch (error) {
    return failure(error, "Não foi possível gerar a semana.");
  }
}

export async function reorderStudyWeekAction(input: {
  planId: string;
  weekStart: string;
  placements: WeekPlacement[];
}): Promise<ActionResult<{ updated: number }>> {
  await requireAuthIdentity();
  try {
    const planId = numericId(input.planId, "Plano");
    const weekStart = isoDate(input.weekStart, "Início da semana");
    if (!weekStart) throw new Error("Início da semana inválido.");
    if (!Array.isArray(input.placements) || input.placements.length > 300) {
      throw new Error("A semana aceita até 300 blocos por reorganização.");
    }

    const weekEndDate = new Date(`${weekStart}T12:00:00Z`);
    weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);
    const weekEnd = weekEndDate.toISOString().slice(0, 10);
    const taskIds = new Set<number>();
    const dayPositions = new Map<string, number[]>();
    const placements = input.placements.map((placement) => {
      const taskId = numericId(placement.taskId, "Tarefa");
      const scheduledDate = isoDate(placement.scheduledDate, "Data do bloco");
      const position = integer(placement.position, 0, 299, "Posição do bloco");
      if (!scheduledDate || scheduledDate < weekStart || scheduledDate > weekEnd) {
        throw new Error("A data do bloco precisa pertencer à semana aberta.");
      }
      if (taskIds.has(taskId)) throw new Error("A nova ordem contém uma tarefa repetida.");
      taskIds.add(taskId);
      dayPositions.set(scheduledDate, [...(dayPositions.get(scheduledDate) ?? []), position]);
      return { task_id: taskId, scheduled_date: scheduledDate, position };
    });

    for (const positions of dayPositions.values()) {
      positions.sort((left, right) => left - right);
      if (positions.some((position, index) => position !== index)) {
        throw new Error("As posições dos blocos precisam ser contínuas em cada dia.");
      }
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("reorder_study_week", {
      p_plan_id: planId,
      p_week_start: weekStart,
      p_placements: placements,
    });
    check(error, "Não foi possível reorganizar a semana");
    refreshWorkspace();
    return success("Nova ordem salva na agenda.", { updated: data ?? 0 });
  } catch (error) {
    return { ...failure(error, "Não foi possível reorganizar a semana."), data: undefined };
  }
}

export async function createTaskAction(input: {
  planId: string;
  subjectId: string;
  topicId?: string | null;
  activity: string;
  durationMinutes: number;
  scheduledAt: string;
  locked?: boolean;
}): Promise<ActionResult<{ id: string }>> {
  const identity = await requireAuthIdentity();
  try {
    if (!activityTypes.includes(input.activity as (typeof activityTypes)[number])) throw new Error("Selecione uma atividade válida.");
    const planId = numericId(input.planId, "Plano");
    const subjectId = numericId(input.subjectId, "Matéria");
    const topicId = input.topicId ? numericId(input.topicId, "Tópico") : null;
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("study_tasks")
      .insert({
        plan_id: planId,
        user_id: identity.userId,
        subject_id: subjectId,
        topic_id: topicId,
        task_type: input.activity,
        scheduled_for: isoTimestamp(input.scheduledAt, "Data da tarefa"),
        planned_seconds: integer(input.durationMinutes, 1, 1440, "Duração") * 60,
        locked: Boolean(input.locked),
      })
      .select("id")
      .single();
    check(error, "Não foi possível criar a tarefa");
    if (!data) throw new Error("A tarefa não retornou um identificador.");
    refreshWorkspace();
    return success("Bloco adicionado à semana.", { id: String(data.id) });
  } catch (error) {
    return { ...failure(error, "Não foi possível criar a tarefa."), data: undefined };
  }
}

export async function updateTaskAction(input: {
  taskId: string;
  subjectId: string;
  topicId?: string | null;
  activity: string;
  durationMinutes: number;
  scheduledAt: string;
  locked: boolean;
}): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    if (!activityTypes.includes(input.activity as (typeof activityTypes)[number])) throw new Error("Selecione uma atividade válida.");
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("study_tasks")
      .update({
        subject_id: numericId(input.subjectId, "Matéria"),
        topic_id: input.topicId ? numericId(input.topicId, "Tópico") : null,
        task_type: input.activity,
        scheduled_for: isoTimestamp(input.scheduledAt, "Data da tarefa"),
        planned_seconds: integer(input.durationMinutes, 1, 1440, "Duração") * 60,
        locked: input.locked,
      })
      .eq("id", numericId(input.taskId, "Tarefa"))
      .eq("user_id", identity.userId)
      .neq("status", "completed")
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível atualizar a tarefa");
    if (!data) throw new Error("Tarefa concluída ou não encontrada.");
    refreshWorkspace();
    return success("Bloco atualizado.");
  } catch (error) {
    return failure(error, "Não foi possível atualizar a tarefa.");
  }
}

export async function toggleTaskLockAction(taskId: string, locked: boolean): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("study_tasks")
      .update({ locked })
      .eq("id", numericId(taskId, "Tarefa"))
      .eq("user_id", identity.userId)
      .neq("status", "completed")
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível alterar o bloqueio");
    if (!data) throw new Error("Tarefa concluída ou não encontrada.");
    refreshWorkspace();
    return success(locked ? "Bloco protegido do replanejamento." : "Bloco liberado para replanejamento.");
  } catch (error) {
    return failure(error, "Não foi possível alterar o bloqueio.");
  }
}

export async function skipTaskAction(taskId: string): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("study_tasks")
      .update({ status: "skipped" })
      .eq("id", numericId(taskId, "Tarefa"))
      .eq("user_id", identity.userId)
      .neq("status", "completed")
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível descartar a tarefa");
    if (!data) throw new Error("Tarefa concluída ou não encontrada.");
    refreshWorkspace();
    return success("Bloco descartado sem apagar o histórico.");
  } catch (error) {
    return failure(error, "Não foi possível descartar a tarefa.");
  }
}

export async function setTaskCompletedAction(taskId: string, completed: boolean): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("study_tasks")
      .update({ status: completed ? "completed" : "pending", completed_at: completed ? new Date().toISOString() : null })
      .eq("id", numericId(taskId, "Tarefa"))
      .eq("user_id", identity.userId)
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível atualizar a tarefa");
    if (!data) throw new Error("Tarefa não encontrada.");
    refreshWorkspace();
    return success(completed ? "Tarefa concluída." : "Tarefa reaberta.");
  } catch (error) {
    return failure(error, "Não foi possível atualizar a tarefa.");
  }
}

export async function startTaskTimerAction(taskId: string): Promise<ActionResult<{ id: string }>> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("start_task_timer", {
      p_task_id: numericId(taskId, "Tarefa"),
    });
    check(error, "Não foi possível iniciar o cronômetro");
    if (data === null) throw new Error("O cronômetro não retornou um identificador.");
    refreshWorkspace();
    return success("Cronômetro iniciado e protegido na nuvem.", { id: String(data) });
  } catch (error) {
    return { ...failure(error, "Não foi possível iniciar o cronômetro."), data: undefined };
  }
}

export async function pauseTaskTimerAction(sessionId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("pause_task_timer", {
      p_session_id: numericId(sessionId, "Cronômetro"),
    });
    check(error, "Não foi possível pausar o cronômetro");
    refreshWorkspace();
    return success("Cronômetro pausado; o intervalo não contará como estudo.");
  } catch (error) {
    return failure(error, "Não foi possível pausar o cronômetro.");
  }
}

export async function resumeTaskTimerAction(sessionId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("resume_task_timer", {
      p_session_id: numericId(sessionId, "Cronômetro"),
    });
    check(error, "Não foi possível retomar o cronômetro");
    refreshWorkspace();
    return success("Cronômetro retomado.");
  } catch (error) {
    return failure(error, "Não foi possível retomar o cronômetro.");
  }
}

export async function discardTaskTimerAction(sessionId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("discard_task_timer", {
      p_session_id: numericId(sessionId, "Cronômetro"),
    });
    check(error, "Não foi possível descartar o cronômetro");
    refreshWorkspace();
    return success("Cronômetro descartado; nenhuma sessão foi contabilizada.");
  } catch (error) {
    return failure(error, "Não foi possível descartar o cronômetro.");
  }
}

export async function completeActiveTimerAction(input: {
  sessionId: string;
  notes?: string;
  pagesRead?: number | null;
  questionsTotal?: number | null;
  questionsCorrect?: number | null;
  createReview: boolean;
}): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const metric = (value: number | null | undefined, label: string) => value === null || value === undefined ? null : integer(value, 0, 1_000_000, label);
    const total = metric(input.questionsTotal, "Questões");
    const correct = metric(input.questionsCorrect, "Acertos");
    if (correct !== null && (total === null || correct > total)) throw new Error("Acertos não podem superar o total de questões.");
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("complete_active_timer_v2", {
      p_session_id: numericId(input.sessionId, "Cronômetro"),
      p_notes: optionalText(input.notes, 2000, "Observação") ?? undefined,
      p_pages_read: metric(input.pagesRead, "Páginas") ?? undefined,
      p_questions_total: total ?? undefined,
      p_questions_correct: correct ?? undefined,
      p_create_review: input.createReview,
    });
    check(error, "Não foi possível concluir o cronômetro");
    refreshWorkspace();
    return success("Sessão salva e tarefa concluída.");
  } catch (error) {
    return failure(error, "Não foi possível concluir o cronômetro.");
  }
}

export async function recordTaskSessionAction(input: {
  taskId: string;
  durationSeconds: number;
  notes?: string;
  pagesRead?: number | null;
  questionsTotal?: number | null;
  questionsCorrect?: number | null;
  createReview: boolean;
}): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const safeDuration = integer(input.durationSeconds, 60, 86400, "Duração");
    const metric = (value: number | null | undefined, label: string) => value === null || value === undefined ? null : integer(value, 0, 1_000_000, label);
    const total = metric(input.questionsTotal, "Questões");
    const correct = metric(input.questionsCorrect, "Acertos");
    if (correct !== null && (total === null || correct > total)) throw new Error("Acertos não podem superar o total de questões.");
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("record_task_session_v2", {
      p_task_id: numericId(input.taskId, "Tarefa"),
      p_duration_seconds: safeDuration,
      p_notes: optionalText(input.notes, 2000, "Observação") ?? undefined,
      p_pages_read: metric(input.pagesRead, "Páginas") ?? undefined,
      p_questions_total: total ?? undefined,
      p_questions_correct: correct ?? undefined,
      p_create_review: input.createReview,
    });
    check(error, "Não foi possível concluir a sessão");
    refreshWorkspace();
    return success("Sessão salva e tarefa concluída.");
  } catch (error) {
    return failure(error, "Não foi possível concluir a sessão.");
  }
}

export async function recordManualSessionAction(input: {
  planId: string;
  subjectId: string;
  topicId?: string | null;
  activity: string;
  durationMinutes: number;
  startedAt: string;
  notes?: string;
  pagesRead?: number | null;
  questionsTotal?: number | null;
  questionsCorrect?: number | null;
  createReview: boolean;
}): Promise<ActionResult<{ id: string }>> {
  await requireAuthIdentity();
  try {
    if (!activityTypes.includes(input.activity as (typeof activityTypes)[number])) throw new Error("Selecione uma atividade válida.");
    const metric = (value: number | null | undefined, label: string) => value === null || value === undefined ? null : integer(value, 0, 1_000_000, label);
    const total = metric(input.questionsTotal, "Questões");
    const correct = metric(input.questionsCorrect, "Acertos");
    if (correct !== null && (total === null || correct > total)) throw new Error("Acertos não podem superar o total de questões.");
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("record_manual_session", {
      p_plan_id: numericId(input.planId, "Plano"),
      p_subject_id: numericId(input.subjectId, "Matéria"),
      p_topic_id: input.topicId ? numericId(input.topicId, "Tópico") : undefined,
      p_activity_type: input.activity,
      p_duration_minutes: integer(input.durationMinutes, 1, 1440, "Duração"),
      p_started_at: isoTimestamp(input.startedAt, "Data da sessão"),
      p_notes: optionalText(input.notes, 2000, "Observação") ?? undefined,
      p_pages_read: metric(input.pagesRead, "Páginas") ?? undefined,
      p_questions_total: total ?? undefined,
      p_questions_correct: correct ?? undefined,
      p_create_review: input.createReview,
    });
    check(error, "Não foi possível registrar o estudo");
    if (data === null) throw new Error("A sessão não retornou um identificador.");
    refreshWorkspace();
    return success("Estudo registrado no histórico.", { id: String(data) });
  } catch (error) {
    return { ...failure(error, "Não foi possível registrar o estudo."), data: undefined };
  }
}

export async function updateManualSessionAction(input: {
  sessionId: string;
  activity: string;
  durationMinutes: number;
  startedAt: string;
  notes?: string;
  pagesRead?: number | null;
  questionsTotal?: number | null;
  questionsCorrect?: number | null;
}): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    if (!activityTypes.includes(input.activity as (typeof activityTypes)[number])) throw new Error("Selecione uma atividade válida.");
    const duration = integer(input.durationMinutes, 1, 1440, "Duração");
    const startedAt = new Date(isoTimestamp(input.startedAt, "Data da sessão"));
    const endedAt = new Date(startedAt.getTime() + duration * 60_000).toISOString();
    const metric = (value: number | null | undefined, label: string) => value === null || value === undefined ? null : integer(value, 0, 1_000_000, label);
    const total = metric(input.questionsTotal, "Questões");
    const correct = metric(input.questionsCorrect, "Acertos");
    if (correct !== null && (total === null || correct > total)) throw new Error("Acertos não podem superar o total de questões.");
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("study_sessions")
      .update({
        activity_type: input.activity,
        duration_seconds: duration * 60,
        started_at: startedAt.toISOString(),
        ended_at: endedAt,
        notes: optionalText(input.notes, 2000, "Observação"),
        pages_read: metric(input.pagesRead, "Páginas"),
        questions_total: total,
        questions_correct: correct,
      })
      .eq("id", numericId(input.sessionId, "Sessão"))
      .eq("user_id", identity.userId)
      .eq("source", "manual")
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível editar a sessão");
    if (!data) throw new Error("Somente registros manuais podem ser editados.");
    refreshWorkspace();
    return success("Registro manual atualizado.");
  } catch (error) {
    return failure(error, "Não foi possível editar a sessão.");
  }
}

export async function deleteManualSessionAction(sessionId: string): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("study_sessions")
      .delete()
      .eq("id", numericId(sessionId, "Sessão"))
      .eq("user_id", identity.userId)
      .eq("source", "manual")
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível excluir a sessão");
    if (!data) throw new Error("Somente registros manuais podem ser excluídos.");
    refreshWorkspace();
    return success("Registro manual excluído.");
  } catch (error) {
    return failure(error, "Não foi possível excluir a sessão.");
  }
}

export async function completeReviewAction(reviewId: string, rating: string, durationMinutes: number): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    if (!["difficult", "normal", "easy"].includes(rating)) throw new Error("Selecione como foi sua lembrança.");
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("complete_review_occurrence_v2", {
      p_review_id: numericId(reviewId, "Revisão"),
      p_rating: rating,
      p_duration_seconds: integer(durationMinutes, 1, 1440, "Duração") * 60,
    });
    check(error, "Não foi possível concluir a revisão");
    refreshWorkspace();
    return success("Revisão concluída e próxima etapa calculada.");
  } catch (error) {
    return failure(error, "Não foi possível concluir a revisão.");
  }
}

export async function rescheduleReviewAction(reviewId: string, dueAt: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("reschedule_review_occurrence", {
      p_review_id: numericId(reviewId, "Revisão"),
      p_due_at: isoTimestamp(dueAt, "Nova data"),
    });
    check(error, "Não foi possível reagendar a revisão");
    refreshWorkspace();
    return success("Revisão reagendada.");
  } catch (error) {
    return failure(error, "Não foi possível reagendar a revisão.");
  }
}

export async function skipReviewAction(reviewId: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("skip_review_occurrence", { p_review_id: numericId(reviewId, "Revisão") });
    check(error, "Não foi possível ignorar a revisão");
    refreshWorkspace();
    return success("Revisão ignorada.");
  } catch (error) {
    return failure(error, "Não foi possível ignorar a revisão.");
  }
}

export async function updateSubjectMinutesAction(subjectId: string, targetMinutes: number): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("plan_subjects")
      .update({ target_minutes: integer(targetMinutes, 1, 10080, "Tempo da matéria") })
      .eq("id", numericId(subjectId, "Matéria"))
      .eq("user_id", identity.userId)
      .is("archived_at", null)
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível atualizar o tempo da matéria");
    if (!data) throw new Error("Matéria não encontrada.");
    refreshWorkspace();
    return success("Distribuição ajustada.");
  } catch (error) {
    return failure(error, "Não foi possível ajustar a distribuição.");
  }
}

export async function reorganizeWeekAction(): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("reorganize_study_week");
    check(error, "Não foi possível reorganizar a semana");
    refreshWorkspace();
    return success("Semana reorganizada, preservando blocos protegidos e concluídos.");
  } catch (error) {
    return failure(error, "Não foi possível reorganizar a semana.");
  }
}

export async function updateProfileAction(input: {
  displayName: string;
  timezone: string;
  weekStartsOn: number;
}): Promise<ActionResult> {
  const identity = await requireAuthIdentity();
  try {
    const timezone = requiredText(input.timezone, 80, "Fuso horário");
    try {
      new Intl.DateTimeFormat("pt-BR", { timeZone: timezone }).format(new Date());
    } catch {
      throw new Error("Informe um fuso horário IANA válido, como America/Sao_Paulo.");
    }
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({
        display_name: requiredText(input.displayName, 80, "Nome"),
        timezone,
        week_starts_on: integer(input.weekStartsOn, 0, 6, "Início da semana"),
      })
      .eq("id", identity.userId)
      .select("id")
      .maybeSingle();
    check(error, "Não foi possível atualizar o perfil");
    if (!data) throw new Error("Perfil não encontrado.");
    refreshWorkspace();
    return success("Preferências salvas.");
  } catch (error) {
    return failure(error, "Não foi possível atualizar o perfil.");
  }
}

export async function deleteAccountAction(confirmation: string): Promise<ActionResult> {
  await requireAuthIdentity();
  try {
    if (confirmation !== "EXCLUIR") throw new Error("Digite EXCLUIR para confirmar a remoção da conta.");
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.functions.invoke("delete-account", {
      body: { confirmation },
    });
    check(error, "Não foi possível excluir a conta");
    await supabase.auth.signOut({ scope: "local" });
    return success("Conta e dados excluídos.");
  } catch (error) {
    return failure(error, "Não foi possível excluir a conta.");
  }
}

import "server-only";

import type { Tables } from "@/lib/database.types";
import { requireAuthIdentity, type AuthIdentity } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  ActivityType,
  ReviewBucket,
  ReviewStatus,
  StudyState,
  TaskStatus,
} from "@/lib/types";

type ProfileRow = Tables<"profiles">;
type PlanRow = Tables<"study_plans">;
type SubjectRow = Tables<"plan_subjects">;
type TopicRow = Tables<"plan_topics">;
type TaskRow = Tables<"study_tasks">;
type SessionRow = Tables<"study_sessions">;
type ReviewRow = Tables<"review_occurrences">;

export interface AppUser {
  id: string;
  email: string;
  displayName: string;
}

export interface StudyWorkspace {
  state: StudyState;
  user: AppUser;
}

function fail(context: string, error: { message: string } | null) {
  if (error) throw new Error(`${context}: ${error.message}`);
}

function localDateIso(value: string | Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(typeof value === "string" ? new Date(value) : value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function moveIsoDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dateDistance(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T12:00:00.000Z`) - Date.parse(`${from}T12:00:00.000Z`)) /
      86_400_000,
  );
}

function startOfWeek(dateIso: string, weekStartsOn: number) {
  const date = new Date(`${dateIso}T12:00:00.000Z`);
  const offset = (date.getUTCDay() - weekStartsOn + 7) % 7;
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

function dueCopy(today: string, dueDate: string) {
  const distance = dateDistance(today, dueDate);
  if (distance === -1) return "Ontem";
  if (distance < -1) return `Há ${Math.abs(distance)} dias`;
  if (distance === 0) return "Hoje";
  if (distance === 1) return "Amanhã";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" })
    .format(new Date(`${dueDate}T12:00:00.000Z`))
    .replace(".", "");
}

function reviewBucket(today: string, dueDate: string): ReviewBucket {
  const distance = dateDistance(today, dueDate);
  if (distance < 0) return "overdue";
  if (distance === 0) return "today";
  return "upcoming";
}

function taskStatus(status: string): TaskStatus {
  return status === "completed" || status === "skipped" ? "completed" : "pending";
}

function reviewStatus(status: string): ReviewStatus {
  if (status === "completed") return "completed";
  if (status === "skipped" || status === "rescheduled") return "skipped";
  return "pending";
}

function activityType(value: string): ActivityType {
  if (value === "theory" || value === "questions" || value === "review") return value;
  return "other";
}

function calculateStreak(sessions: SessionRow[], today: string, timeZone: string) {
  const totals = new Map<string, number>();
  sessions.forEach((session) => {
    const date = localDateIso(session.started_at, timeZone);
    totals.set(date, (totals.get(date) ?? 0) + session.duration_seconds);
  });

  let cursor = (totals.get(today) ?? 0) >= 600 ? today : moveIsoDate(today, -1);
  let streak = 0;
  while ((totals.get(cursor) ?? 0) >= 600) {
    streak += 1;
    cursor = moveIsoDate(cursor, -1);
  }
  return streak;
}

function profileName(profile: ProfileRow | null, identity: AuthIdentity) {
  const configured = profile?.display_name.trim();
  if (configured && configured !== "Estudante") return configured;
  const emailName = identity.email.split("@")[0]?.replace(/[._-]+/g, " ").trim();
  return emailName || "Estudante";
}

async function getOrCreatePlan() {
  const supabase = await createServerSupabaseClient();
  let planResult = await supabase
    .from("study_plans")
    .select("*")
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  fail("Não foi possível carregar o plano ativo", planResult.error);

  if (!planResult.data) {
    const bootstrapResult = await supabase.rpc("bootstrap_atlas_starter");
    fail("Não foi possível preparar o espaço inicial", bootstrapResult.error);
    if (bootstrapResult.data === null) throw new Error("O espaço inicial não retornou um plano.");
    planResult = await supabase
      .from("study_plans")
      .select("*")
      .eq("id", bootstrapResult.data)
      .single();
    fail("Não foi possível carregar o plano criado", planResult.error);
  }

  return { supabase, plan: planResult.data as PlanRow };
}

export async function loadStudyWorkspace(): Promise<StudyWorkspace> {
  const identity = await requireAuthIdentity();
  const { supabase, plan } = await getOrCreatePlan();

  const profileResult = await supabase.from("profiles").select("*").maybeSingle();
  fail("Não foi possível carregar o perfil", profileResult.error);
  const profile = profileResult.data;
  const timeZone = profile?.timezone ?? "America/Sao_Paulo";
  const today = localDateIso(new Date(), timeZone);
  const weekStart = startOfWeek(today, profile?.week_starts_on ?? 1);

  const [
    subjectsResult,
    topicsResult,
    tasksResult,
    sessionsResult,
    reviewsResult,
    availabilityResult,
    reviewProfileResult,
    weeklyGoalResult,
    planningVersionResult,
  ] = await Promise.all([
    supabase
      .from("plan_subjects")
      .select("*")
      .eq("plan_id", plan.id)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("plan_topics")
      .select("*")
      .eq("plan_id", plan.id)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("study_tasks")
      .select("*")
      .eq("plan_id", plan.id)
      .order("scheduled_for")
      .limit(100),
    supabase
      .from("study_sessions")
      .select("*")
      .eq("plan_id", plan.id)
      .eq("status", "completed")
      .order("started_at", { ascending: false })
      .limit(180),
    supabase
      .from("review_occurrences")
      .select("*")
      .eq("plan_id", plan.id)
      .order("due_at")
      .limit(100),
    supabase
      .from("availability_slots")
      .select("day_of_week, available_minutes")
      .eq("plan_id", plan.id),
    supabase
      .from("review_profiles")
      .select("interval_days")
      .eq("plan_id", plan.id)
      .maybeSingle(),
    supabase
      .from("weekly_goals")
      .select("target_minutes")
      .eq("plan_id", plan.id)
      .eq("week_start", weekStart)
      .maybeSingle(),
    supabase
      .from("planning_versions")
      .select("generated_at")
      .eq("plan_id", plan.id)
      .order("generated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  fail("Não foi possível carregar as disciplinas", subjectsResult.error);
  fail("Não foi possível carregar os tópicos", topicsResult.error);
  fail("Não foi possível carregar as tarefas", tasksResult.error);
  fail("Não foi possível carregar o histórico", sessionsResult.error);
  fail("Não foi possível carregar as revisões", reviewsResult.error);
  fail("Não foi possível carregar a disponibilidade", availabilityResult.error);
  fail("Não foi possível carregar a regra de revisão", reviewProfileResult.error);
  fail("Não foi possível carregar a meta semanal", weeklyGoalResult.error);
  fail("Não foi possível carregar o planejamento", planningVersionResult.error);

  const subjects = subjectsResult.data as SubjectRow[];
  const topics = topicsResult.data as TopicRow[];
  const tasks = tasksResult.data as TaskRow[];
  const sessions = sessionsResult.data as SessionRow[];
  const reviews = reviewsResult.data as ReviewRow[];
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const topicById = new Map(topics.map((topic) => [topic.id, topic]));
  const intervals = reviewProfileResult.data?.interval_days ?? [1, 7, 30];

  let pendingTaskIndex = 0;
  const mappedTasks = tasks.map((task) => {
    const subject = subjectById.get(task.subject_id);
    const topic = task.topic_id ? topicById.get(task.topic_id) : undefined;
    const status = taskStatus(task.status);
    const taskDate = localDateIso(task.scheduled_for, timeZone);
    let scheduledLabel = "Concluído";
    if (status === "pending") {
      if (taskDate < today) scheduledLabel = "Pendente";
      else scheduledLabel = pendingTaskIndex === 0 ? "Agora" : "Depois";
      pendingTaskIndex += 1;
    }

    return {
      id: String(task.id),
      subject: subject?.name ?? "Disciplina",
      topic: topic?.name ?? "Sessão livre",
      activity: activityType(task.task_type),
      durationMinutes: Math.round(task.planned_seconds / 60),
      status,
      color: subject?.color ?? "#2f7d63",
      softColor: subject?.soft_color ?? "#e5f3ed",
      scheduledLabel,
      scheduledDate: taskDate,
    };
  });

  const mappedReviews = reviews.map((review) => {
    const subject = subjectById.get(review.subject_id);
    const topic = review.topic_id ? topicById.get(review.topic_id) : undefined;
    const dueDate = localDateIso(review.due_at, timeZone);
    const interval = intervals[Math.max(0, review.step - 1)] ?? intervals.at(-1) ?? 1;
    return {
      id: String(review.id),
      subject: subject?.name ?? "Disciplina",
      topic: topic?.name ?? "Revisão geral",
      bucket: reviewBucket(today, dueDate),
      dueLabel: dueCopy(today, dueDate),
      intervalLabel: `Revisão de ${interval} ${interval === 1 ? "dia" : "dias"}`,
      status: reviewStatus(review.status),
      color: subject?.color ?? "#2f7d63",
      softColor: subject?.soft_color ?? "#e5f3ed",
    };
  });

  const mappedSessions = sessions.map((session) => {
    const subject = subjectById.get(session.subject_id);
    const topic = session.topic_id ? topicById.get(session.topic_id) : undefined;
    return {
      id: String(session.id),
      date: localDateIso(session.started_at, timeZone),
      subject: subject?.name ?? "Disciplina",
      topic: topic?.name ?? "Sessão livre",
      activity: activityType(session.activity_type),
      durationSeconds: session.duration_seconds,
      source: session.source === "manual" ? ("manual" as const) : ("timer" as const),
      questionsTotal: session.questions_total ?? undefined,
      questionsCorrect: session.questions_correct ?? undefined,
      color: subject?.color ?? "#2f7d63",
      softColor: subject?.soft_color ?? "#e5f3ed",
    };
  });

  const weeklySessions = sessions.filter((session) => {
    const date = localDateIso(session.started_at, timeZone);
    return date >= weekStart && date <= moveIsoDate(weekStart, 6);
  });

  const mappedSubjects = subjects.map((subject) => {
    const subjectTopics = topics.filter((topic) => topic.subject_id === subject.id);
    const completedMinutes = Math.round(
      weeklySessions
        .filter((session) => session.subject_id === subject.id)
        .reduce((sum, session) => sum + session.duration_seconds, 0) / 60,
    );
    return {
      id: String(subject.id),
      name: subject.name,
      shortName: subject.short_name,
      color: subject.color,
      softColor: subject.soft_color,
      targetMinutes: subject.target_minutes,
      completedMinutes,
      importance: subject.importance,
      difficulty: subject.difficulty,
      topicsCompleted: subjectTopics.filter((topic) => topic.status === "completed").length,
      topicsTotal: subjectTopics.length,
    };
  });

  const availabilityByDay = new Map(
    (availabilityResult.data ?? []).map((slot) => [slot.day_of_week, slot.available_minutes]),
  );
  const weekDayLabels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = moveIsoDate(weekStart, index);
    const weekday = new Date(`${date}T12:00:00.000Z`).getUTCDay();
    const minutes = Math.round(
      sessions
        .filter((session) => localDateIso(session.started_at, timeZone) === date)
        .reduce((sum, session) => sum + session.duration_seconds, 0) / 60,
    );
    return {
      day: weekDayLabels[weekday],
      minutes,
      targetMinutes: availabilityByDay.get(weekday) ?? 0,
      isToday: date === today,
    };
  });

  const state: StudyState = {
    planName: plan.name,
    weeklyGoalMinutes: weeklyGoalResult.data?.target_minutes ?? plan.weekly_goal_minutes,
    currentStreak: calculateStreak(sessions, today, timeZone),
    tasks: mappedTasks,
    reviews: mappedReviews,
    sessions: mappedSessions,
    subjects: mappedSubjects,
    week,
    timer: {
      taskId: null,
      status: "idle",
      accumulatedSeconds: 0,
      startedAt: null,
    },
    lastPlannedAt: planningVersionResult.data?.generated_at ?? plan.updated_at,
  };

  return {
    state,
    user: {
      id: identity.userId,
      email: identity.email,
      displayName: profileName(profile, identity),
    },
  };
}

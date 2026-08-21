import "server-only";

import type { AuthIdentity } from "@/lib/auth/session";
import { requireAuthIdentity } from "@/lib/auth/session";
import type { Json, Tables } from "@/lib/database.types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  ActivityType,
  HistoryCatalog,
  HistoryFilters,
  HistoryPageData,
  ObjectiveType,
  PlanStatus,
  PlanningExplanation,
  PlanningMode,
  ReviewBucket,
  ReviewStatus,
  StudyPlanSummary,
  StudyState,
  TaskStatus,
  TopicStatus,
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

const availabilityLabels = [
  ["Domingo", "Dom"],
  ["Segunda", "Seg"],
  ["Terça", "Ter"],
  ["Quarta", "Qua"],
  ["Quinta", "Qui"],
  ["Sexta", "Sex"],
  ["Sábado", "Sáb"],
] as const;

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
  if (status === "completed") return "completed";
  if (status === "skipped") return "skipped";
  return "pending";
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

function objectiveType(value: string): ObjectiveType {
  if (value === "university" || value === "certification" || value === "residency" || value === "other") {
    return value;
  }
  return "competition";
}

function planningMode(value: string): PlanningMode {
  return value === "cycle" ? "cycle" : "weekly";
}

function planStatus(value: string): PlanStatus {
  if (value === "inactive" || value === "archived") return value;
  return "active";
}

function topicStatus(value: string): TopicStatus {
  if (value === "in_progress" || value === "completed") return value;
  return "not_started";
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

function mapPlan(plan: PlanRow): StudyPlanSummary {
  return {
    id: String(plan.id),
    name: plan.name,
    status: planStatus(plan.status),
    objectiveType: objectiveType(plan.objective_type),
    examDate: plan.exam_date,
  };
}

function recordValue(value: Json | undefined, key: string) {
  if (!value || Array.isArray(value) || typeof value !== "object") return undefined;
  return value[key];
}

function numberValue(value: Json | undefined, key: string, fallback = 0) {
  const candidate = recordValue(value, key);
  return typeof candidate === "number" && Number.isFinite(candidate) ? candidate : fallback;
}

function planningExplanation(
  version: {
    algorithm_version: string;
    generated_at: string;
    input_snapshot: Json;
    output_snapshot: Json;
  } | null,
): PlanningExplanation | null {
  if (!version) return null;
  const allocationsValue = recordValue(version.output_snapshot, "subject_allocations");
  const modeValue = recordValue(version.input_snapshot, "planning_mode");
  const allocations = Array.isArray(allocationsValue)
    ? allocationsValue.flatMap((allocation) => {
        if (!allocation || Array.isArray(allocation) || typeof allocation !== "object") return [];
        const subjectId = allocation.subject_id;
        const priorityScore = allocation.priority_score;
        const allocatedMinutes = allocation.allocated_minutes;
        if ((typeof subjectId !== "number" && typeof subjectId !== "string") || typeof priorityScore !== "number" || typeof allocatedMinutes !== "number") return [];
        return [{ subjectId: String(subjectId), priorityScore, allocatedMinutes }];
      })
    : [];

  return {
    algorithmVersion: version.algorithm_version,
    planningMode: typeof modeValue === "string" ? planningMode(modeValue) : "weekly",
    generatedAt: version.generated_at,
    availableMinutes: numberValue(version.input_snapshot, "available_minutes"),
    preservedMinutes: numberValue(version.input_snapshot, "preserved_minutes"),
    scheduledMinutes: numberValue(version.output_snapshot, "scheduled_minutes"),
    generatedTasks: numberValue(version.output_snapshot, "generated_tasks"),
    reviewTasks: numberValue(version.output_snapshot, "review_tasks"),
    allocations,
  };
}

function emptyState(
  plans: StudyPlanSummary[],
  timezone: string,
  weekStartsOn: number,
): StudyState {
  const today = localDateIso(new Date(), timezone);
  const weekStart = startOfWeek(today, weekStartsOn);
  return {
    planId: null,
    planName: "Nenhum plano ativo",
    plan: null,
    plans,
    weeklyGoalMinutes: 0,
    currentStreak: 0,
    tasks: [],
    reviews: [],
    sessions: [],
    subjects: [],
    topics: [],
    archivedSubjects: [],
    archivedTopics: [],
    availability: availabilityLabels.map(([label, shortLabel], dayOfWeek) => ({
      dayOfWeek,
      label,
      shortLabel,
      availableMinutes: 0,
    })),
    reviewIntervals: [1, 7, 30],
    week: Array.from({ length: 7 }, (_, index) => {
      const date = moveIsoDate(weekStart, index);
      const weekday = new Date(`${date}T12:00:00.000Z`).getUTCDay();
      return {
        date,
        day: availabilityLabels[weekday][1],
        minutes: 0,
        targetMinutes: 0,
        isToday: date === today,
      };
    }),
    timer: { sessionId: null, taskId: null, status: "idle", accumulatedSeconds: 0, startedAt: null },
    lastPlannedAt: null,
    planningExplanation: null,
    timezone,
    weekStartsOn,
  };
}

export async function loadStudyWorkspace(): Promise<StudyWorkspace> {
  const identity = await requireAuthIdentity();
  const supabase = await createServerSupabaseClient();

  let profileResult = await supabase.from("profiles").select("*").maybeSingle();
  fail("Não foi possível carregar o perfil", profileResult.error);

  if (!profileResult.data) {
    const suggestedName = profileName(null, identity);
    const inserted = await supabase
      .from("profiles")
      .upsert({ id: identity.userId, display_name: suggestedName }, { onConflict: "id" })
      .select("*")
      .single();
    fail("Não foi possível preparar o perfil", inserted.error);
    profileResult = inserted;
  }

  const profile = profileResult.data as ProfileRow;
  const timeZone = profile.timezone || "America/Sao_Paulo";
  const weekStartsOn = profile.week_starts_on ?? 1;

  const plansResult = await supabase
    .from("study_plans")
    .select("*")
    .order("updated_at", { ascending: false });
  fail("Não foi possível carregar os planos", plansResult.error);

  const planRows = (plansResult.data ?? []) as PlanRow[];
  const plans = planRows.map(mapPlan);
  const plan = planRows.find((item) => item.status === "active") ?? null;
  const user = {
    id: identity.userId,
    email: identity.email,
    displayName: profileName(profile, identity),
  };

  if (!plan) return { state: emptyState(plans, timeZone, weekStartsOn), user };

  const today = localDateIso(new Date(), timeZone);
  const weekStart = startOfWeek(today, weekStartsOn);
  const historyStart = new Date();
  historyStart.setDate(historyStart.getDate() - 180);

  const activeTimerResult = await supabase
    .from("study_sessions")
    .select("id, task_id, status, duration_seconds")
    .eq("plan_id", plan.id)
    .eq("source", "timer")
    .in("status", ["running", "paused"])
    .maybeSingle();
  fail("Não foi possível recuperar o cronômetro", activeTimerResult.error);

  const openSegmentResult = activeTimerResult.data?.status === "running"
    ? await supabase
        .from("study_session_segments")
        .select("started_at")
        .eq("session_id", activeTimerResult.data.id)
        .is("ended_at", null)
        .maybeSingle()
    : { data: null, error: null };
  fail("Não foi possível recuperar o segmento do cronômetro", openSegmentResult.error);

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
    supabase.from("plan_subjects").select("*").eq("plan_id", plan.id).order("sort_order"),
    supabase.from("plan_topics").select("*").eq("plan_id", plan.id).order("sort_order"),
    supabase.from("study_tasks").select("*").eq("plan_id", plan.id).order("scheduled_for").limit(300),
    supabase
      .from("study_sessions")
      .select("*")
      .eq("plan_id", plan.id)
      .eq("status", "completed")
      .gte("started_at", historyStart.toISOString())
      .order("started_at", { ascending: false })
      .limit(1000),
    supabase.from("review_occurrences").select("*").eq("plan_id", plan.id).order("due_at").limit(300),
    supabase.from("availability_slots").select("day_of_week, available_minutes").eq("plan_id", plan.id),
    supabase.from("review_profiles").select("interval_days").eq("plan_id", plan.id).maybeSingle(),
    supabase.from("weekly_goals").select("target_minutes").eq("plan_id", plan.id).eq("week_start", weekStart).maybeSingle(),
    supabase
      .from("planning_versions")
      .select("algorithm_version, generated_at, input_snapshot, output_snapshot")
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

  const allSubjects = subjectsResult.data as SubjectRow[];
  const allTopics = topicsResult.data as TopicRow[];
  const subjects = allSubjects.filter((subject) => subject.archived_at === null);
  const activeSubjectIds = new Set(subjects.map((subject) => subject.id));
  const topics = allTopics.filter((topic) => topic.archived_at === null && activeSubjectIds.has(topic.subject_id));
  const tasks = tasksResult.data as TaskRow[];
  const sessions = sessionsResult.data as SessionRow[];
  const reviews = reviewsResult.data as ReviewRow[];
  const subjectById = new Map(allSubjects.map((subject) => [subject.id, subject]));
  const topicById = new Map(allTopics.map((topic) => [topic.id, topic]));
  const intervals = reviewProfileResult.data?.interval_days ?? [1, 7, 30];

  let pendingTaskIndex = 0;
  const mappedTasks = tasks.map((task) => {
    const subject = subjectById.get(task.subject_id);
    const topic = task.topic_id ? topicById.get(task.topic_id) : undefined;
    const status = taskStatus(task.status);
    const taskDate = localDateIso(task.scheduled_for, timeZone);
    let scheduledLabel = status === "skipped" ? "Descartado" : "Concluído";
    if (status === "pending") {
      if (taskDate < today) scheduledLabel = "Pendente";
      else scheduledLabel = pendingTaskIndex === 0 ? "Agora" : "Depois";
      pendingTaskIndex += 1;
    }

    return {
      id: String(task.id),
      subjectId: String(task.subject_id),
      topicId: task.topic_id ? String(task.topic_id) : null,
      reviewOccurrenceId: task.review_occurrence_id ? String(task.review_occurrence_id) : null,
      subject: subject?.name ?? "Disciplina arquivada",
      topic: topic?.name ?? "Sessão livre",
      activity: activityType(task.task_type),
      durationMinutes: Math.round(task.planned_seconds / 60),
      completedMinutes: Math.round(task.completed_seconds / 60),
      status,
      locked: task.locked,
      color: subject?.color ?? "#2f7d63",
      softColor: subject?.soft_color ?? "#e5f3ed",
      scheduledLabel,
      scheduledDate: taskDate,
      scheduledAt: task.scheduled_for,
    };
  });

  const mappedReviews = reviews.map((review) => {
    const subject = subjectById.get(review.subject_id);
    const topic = review.topic_id ? topicById.get(review.topic_id) : undefined;
    const dueDate = localDateIso(review.due_at, timeZone);
    const interval = intervals[Math.max(0, review.step - 1)] ?? intervals.at(-1) ?? 1;
    return {
      id: String(review.id),
      subjectId: String(review.subject_id),
      topicId: review.topic_id ? String(review.topic_id) : null,
      subject: subject?.name ?? "Disciplina arquivada",
      topic: topic?.name ?? "Revisão geral",
      bucket: reviewBucket(today, dueDate),
      dueLabel: dueCopy(today, dueDate),
      dueAt: review.due_at,
      intervalLabel: `Etapa ${review.step} · ${interval} ${interval === 1 ? "dia" : "dias"}`,
      step: review.step,
      recallRating: review.recall_rating as "difficult" | "normal" | "easy" | null,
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
      planId: String(session.plan_id),
      subjectId: String(session.subject_id),
      topicId: session.topic_id ? String(session.topic_id) : null,
      date: localDateIso(session.started_at, timeZone),
      startedAt: session.started_at,
      subject: subject?.name ?? "Disciplina arquivada",
      topic: topic?.name ?? "Sessão livre",
      activity: activityType(session.activity_type),
      durationSeconds: session.duration_seconds,
      source: session.source === "manual" ? ("manual" as const) : ("timer" as const),
      notes: session.notes ?? undefined,
      pagesRead: session.pages_read ?? undefined,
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

  function mapSubject(subject: SubjectRow, subjectTopics: TopicRow[]) {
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
      sortOrder: subject.sort_order,
      topicsCompleted: subjectTopics.filter((topic) => topic.status === "completed").length,
      topicsTotal: subjectTopics.length,
    };
  }

  const mappedSubjects = subjects.map((subject) =>
    mapSubject(subject, topics.filter((topic) => topic.subject_id === subject.id)),
  );
  const mappedArchivedSubjects = allSubjects
    .filter((subject) => subject.archived_at !== null)
    .map((subject) => mapSubject(subject, allTopics.filter((topic) => topic.subject_id === subject.id)));
  const mappedArchivedTopics = allTopics
    .filter((topic) => topic.archived_at !== null && activeSubjectIds.has(topic.subject_id))
    .map((topic) => ({
      id: String(topic.id),
      subjectId: String(topic.subject_id),
      name: topic.name,
      status: topicStatus(topic.status),
      sortOrder: topic.sort_order,
    }));

  const availabilityByDay = new Map(
    (availabilityResult.data ?? []).map((slot) => [slot.day_of_week, slot.available_minutes]),
  );
  const availability = availabilityLabels.map(([label, shortLabel], dayOfWeek) => ({
    dayOfWeek,
    label,
    shortLabel,
    availableMinutes: availabilityByDay.get(dayOfWeek) ?? 0,
  }));
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = moveIsoDate(weekStart, index);
    const weekday = new Date(`${date}T12:00:00.000Z`).getUTCDay();
    const minutes = Math.round(
      sessions
        .filter((session) => localDateIso(session.started_at, timeZone) === date)
        .reduce((sum, session) => sum + session.duration_seconds, 0) / 60,
    );
    return {
      date,
      day: availabilityLabels[weekday][1],
      minutes,
      targetMinutes: availabilityByDay.get(weekday) ?? 0,
      isToday: date === today,
    };
  });

  const state: StudyState = {
    planId: String(plan.id),
    planName: plan.name,
    plan: {
      ...mapPlan(plan),
      weeklyGoalMinutes: plan.weekly_goal_minutes,
      planningMode: planningMode(plan.planning_mode),
      reviewCapacityPercent: plan.review_capacity_percent,
      minimumBlockMinutes: plan.minimum_block_minutes,
    },
    plans,
    weeklyGoalMinutes: weeklyGoalResult.data?.target_minutes ?? plan.weekly_goal_minutes,
    currentStreak: calculateStreak(sessions, today, timeZone),
    tasks: mappedTasks,
    reviews: mappedReviews,
    sessions: mappedSessions,
    subjects: mappedSubjects,
    topics: topics.map((topic) => ({
      id: String(topic.id),
      subjectId: String(topic.subject_id),
      name: topic.name,
      status: topicStatus(topic.status),
      sortOrder: topic.sort_order,
    })),
    archivedSubjects: mappedArchivedSubjects,
    archivedTopics: mappedArchivedTopics,
    availability,
    reviewIntervals: intervals,
    week,
    timer: activeTimerResult.data?.task_id
      ? {
          sessionId: String(activeTimerResult.data.id),
          taskId: String(activeTimerResult.data.task_id),
          status: activeTimerResult.data.status === "running" ? "running" : "paused",
          accumulatedSeconds: activeTimerResult.data.duration_seconds,
          startedAt: openSegmentResult.data?.started_at
            ? Date.parse(openSegmentResult.data.started_at)
            : null,
        }
      : { sessionId: null, taskId: null, status: "idle", accumulatedSeconds: 0, startedAt: null },
    lastPlannedAt: planningVersionResult.data?.generated_at ?? null,
    planningExplanation: planningExplanation(planningVersionResult.data),
    timezone: timeZone,
    weekStartsOn,
  };

  return { state, user };
}

function optionalHistoryId(value: string | null, label: string) {
  if (value === null) return undefined;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) throw new Error(`${label} inválido.`);
  return parsed;
}

export async function loadHistoryPage(
  filters: HistoryFilters,
  cursor: { startedAt: string; id: string } | null = null,
): Promise<HistoryPageData> {
  await requireAuthIdentity();
  if (![7, 30, 90].includes(filters.days)) throw new Error("Período do histórico inválido.");
  const search = filters.search.trim();
  if (search.length > 120) throw new Error("A busca deve ter até 120 caracteres.");
  const cursorId = cursor ? optionalHistoryId(cursor.id, "Cursor") : undefined;
  if (cursor && Number.isNaN(Date.parse(cursor.startedAt))) throw new Error("Cursor do histórico inválido.");

  const supabase = await createServerSupabaseClient();
  const [profileResult, historyResult] = await Promise.all([
    supabase.from("profiles").select("timezone").maybeSingle(),
    supabase.rpc("list_study_history", {
      p_days: filters.days,
      p_plan_id: optionalHistoryId(filters.planId, "Plano"),
      p_subject_id: optionalHistoryId(filters.subjectId, "Matéria"),
      p_activity_type: filters.activity ?? undefined,
      p_search: search || undefined,
      p_cursor_started_at: cursor?.startedAt,
      p_cursor_id: cursorId,
      p_limit: 26,
    }),
  ]);
  fail("Não foi possível carregar o fuso do histórico", profileResult.error);
  fail("Não foi possível carregar o histórico", historyResult.error);

  const timeZone = profileResult.data?.timezone || "America/Sao_Paulo";
  const rows = historyResult.data ?? [];
  const pageRows = rows.slice(0, 25);
  const sessions = pageRows.map((session) => ({
    id: String(session.session_id),
    planId: String(session.plan_id),
    planName: session.plan_name,
    subjectId: String(session.subject_id),
    topicId: session.topic_id ? String(session.topic_id) : null,
    date: localDateIso(session.started_at, timeZone),
    startedAt: session.started_at,
    subject: session.subject_name,
    topic: session.topic_name,
    activity: activityType(session.activity_type),
    durationSeconds: session.duration_seconds,
    source: session.session_source === "manual" ? ("manual" as const) : ("timer" as const),
    notes: session.notes ?? undefined,
    pagesRead: session.pages_read ?? undefined,
    questionsTotal: session.questions_total ?? undefined,
    questionsCorrect: session.questions_correct ?? undefined,
    color: session.subject_color,
    softColor: session.subject_soft_color,
  }));
  const last = pageRows.at(-1);
  return {
    sessions,
    nextCursor: rows.length > 25 && last
      ? { startedAt: last.started_at, id: String(last.session_id) }
      : null,
  };
}

export async function loadHistoryCatalog(): Promise<HistoryCatalog> {
  await requireAuthIdentity();
  const supabase = await createServerSupabaseClient();
  const [plansResult, subjectsResult] = await Promise.all([
    supabase.from("study_plans").select("*").order("updated_at", { ascending: false }),
    supabase.from("plan_subjects").select("id, plan_id, name").order("name"),
  ]);
  fail("Não foi possível carregar os planos do histórico", plansResult.error);
  fail("Não foi possível carregar as matérias do histórico", subjectsResult.error);
  return {
    plans: ((plansResult.data ?? []) as PlanRow[]).map(mapPlan),
    subjects: (subjectsResult.data ?? []).map((subject) => ({
      id: String(subject.id),
      planId: String(subject.plan_id),
      name: subject.name,
    })),
  };
}

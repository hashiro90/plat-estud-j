import { createServerSupabaseClient } from "@/lib/supabase/server";

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const supabase = await createServerSupabaseClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || !userId) return Response.json({ error: "Não autenticado" }, { status: 401 });

  const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "json";
  const [profile, plans, subjects, topics, tasks, sessions, reviews, availability, reviewProfiles] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("study_plans").select("*").eq("user_id", userId).limit(10000),
    supabase.from("plan_subjects").select("*").eq("user_id", userId).limit(10000),
    supabase.from("plan_topics").select("*").eq("user_id", userId).limit(10000),
    supabase.from("study_tasks").select("*").eq("user_id", userId).limit(10000),
    supabase.from("study_sessions").select("*").eq("user_id", userId).order("started_at", { ascending: false }).limit(10000),
    supabase.from("review_occurrences").select("*").eq("user_id", userId).limit(10000),
    supabase.from("availability_slots").select("*").eq("user_id", userId).limit(10000),
    supabase.from("review_profiles").select("*").eq("user_id", userId).limit(10000),
  ]);
  const results = [profile, plans, subjects, topics, tasks, sessions, reviews, availability, reviewProfiles];
  const failed = results.find((result) => result.error);
  if (failed?.error) return Response.json({ error: failed.error.message }, { status: 500 });

  const date = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    const subjectNames = new Map((subjects.data ?? []).map((subject) => [subject.id, subject.name]));
    const topicNames = new Map((topics.data ?? []).map((topic) => [topic.id, topic.name]));
    const headers = ["id", "inicio", "duracao_minutos", "plano_id", "materia", "topico", "atividade", "origem", "paginas", "questoes", "acertos", "observacoes"];
    const rows = (sessions.data ?? []).filter((session) => session.status === "completed").map((session) => [
      session.id,
      session.started_at,
      Math.round(session.duration_seconds / 60),
      session.plan_id,
      subjectNames.get(session.subject_id) ?? "Matéria arquivada",
      session.topic_id ? topicNames.get(session.topic_id) ?? "Tópico arquivado" : "Sessão livre",
      session.activity_type,
      session.source,
      session.pages_read,
      session.questions_total,
      session.questions_correct,
      session.notes,
    ]);
    const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="atlas-sessoes-${date}.csv"`, "Cache-Control": "private, no-store" } });
  }

  return new Response(JSON.stringify({ exported_at: new Date().toISOString(), profile: profile.data, plans: plans.data, subjects: subjects.data, topics: topics.data, availability: availability.data, review_profiles: reviewProfiles.data, tasks: tasks.data, sessions: sessions.data, reviews: reviews.data }, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="atlas-dados-${date}.json"`, "Cache-Control": "private, no-store" },
  });
}

create or replace function public.list_study_history(
  p_days integer default 30,
  p_plan_id bigint default null,
  p_subject_id bigint default null,
  p_activity_type text default null,
  p_search text default null,
  p_cursor_started_at timestamptz default null,
  p_cursor_id bigint default null,
  p_limit integer default 26
)
returns table (
  session_id bigint,
  plan_id bigint,
  plan_name text,
  subject_id bigint,
  subject_name text,
  subject_color text,
  subject_soft_color text,
  topic_id bigint,
  topic_name text,
  activity_type text,
  session_source text,
  notes text,
  pages_read integer,
  questions_total integer,
  questions_correct integer,
  duration_seconds integer,
  started_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_search text := nullif(trim(p_search), '');
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_days not in (7, 30, 90) then
    raise exception 'History period must be 7, 30 or 90 days' using errcode = '22023';
  end if;
  if p_limit not between 1 and 101 then
    raise exception 'History page limit must be between 1 and 101' using errcode = '22023';
  end if;
  if char_length(coalesce(v_search, '')) > 120 then
    raise exception 'History search must have at most 120 characters' using errcode = '22023';
  end if;
  if p_activity_type is not null and p_activity_type not in ('theory', 'questions', 'review', 'other') then
    raise exception 'Invalid activity type' using errcode = '22023';
  end if;
  if (p_cursor_started_at is null) <> (p_cursor_id is null) then
    raise exception 'History cursor is incomplete' using errcode = '22023';
  end if;

  return query
  select
    session.id,
    session.plan_id,
    plan.name,
    session.subject_id,
    subject.name,
    subject.color,
    subject.soft_color,
    session.topic_id,
    coalesce(topic.name, 'Sessão livre'),
    session.activity_type,
    session.source,
    session.notes,
    session.pages_read,
    session.questions_total,
    session.questions_correct,
    session.duration_seconds,
    session.started_at
  from public.study_sessions as session
  join public.study_plans as plan
    on plan.id = session.plan_id
   and plan.user_id = session.user_id
  join public.plan_subjects as subject
    on subject.id = session.subject_id
   and subject.plan_id = session.plan_id
   and subject.user_id = session.user_id
  left join public.plan_topics as topic
    on topic.id = session.topic_id
   and topic.subject_id = session.subject_id
   and topic.plan_id = session.plan_id
   and topic.user_id = session.user_id
  where session.user_id = v_user_id
    and session.status = 'completed'
    and session.started_at >= clock_timestamp() - make_interval(days => p_days)
    and (p_plan_id is null or session.plan_id = p_plan_id)
    and (p_subject_id is null or session.subject_id = p_subject_id)
    and (p_activity_type is null or session.activity_type = p_activity_type)
    and (
      v_search is null
      or subject.name ilike '%' || v_search || '%'
      or coalesce(topic.name, '') ilike '%' || v_search || '%'
      or coalesce(session.notes, '') ilike '%' || v_search || '%'
    )
    and (
      p_cursor_started_at is null
      or (session.started_at, session.id) < (p_cursor_started_at, p_cursor_id)
    )
  order by session.started_at desc, session.id desc
  limit p_limit;
end;
$$;

revoke all on function public.list_study_history(integer, bigint, bigint, text, text, timestamptz, bigint, integer)
  from public, anon;
grant execute on function public.list_study_history(integer, bigint, bigint, text, text, timestamptz, bigint, integer)
  to authenticated;

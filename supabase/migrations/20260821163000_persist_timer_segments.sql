-- The initial schema attached the shared updated_at trigger to this table,
-- even though session segments intentionally only have created_at.
drop trigger if exists set_study_session_segments_updated_at on public.study_session_segments;

create or replace function public.start_task_timer(p_task_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_task public.study_tasks%rowtype;
  v_session_id bigint;
  v_started_at timestamptz := clock_timestamp();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select *
    into v_task
    from public.study_tasks
   where id = p_task_id
     and user_id = v_user_id
     and status = 'pending'
   for update;

  if not found then
    raise exception 'Task is not pending' using errcode = 'P0002';
  end if;
  if v_task.review_occurrence_id is not null then
    raise exception 'Complete review from review queue' using errcode = '22023';
  end if;

  insert into public.study_sessions (
    plan_id, user_id, subject_id, topic_id, task_id,
    activity_type, source, status, duration_seconds, started_at
  ) values (
    v_task.plan_id, v_user_id, v_task.subject_id, v_task.topic_id, v_task.id,
    v_task.task_type, 'timer', 'running', 0, v_started_at
  )
  returning id into v_session_id;

  insert into public.study_session_segments (session_id, user_id, started_at)
  values (v_session_id, v_user_id, v_started_at);

  return v_session_id;
end;
$$;

create or replace function public.pause_task_timer(p_session_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_session public.study_sessions%rowtype;
  v_paused_at timestamptz := clock_timestamp();
  v_duration integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select *
    into v_session
    from public.study_sessions
   where id = p_session_id
     and user_id = v_user_id
     and status in ('running', 'paused')
   for update;

  if not found then
    raise exception 'Active timer not found' using errcode = 'P0002';
  end if;
  if v_session.status = 'paused' then
    return v_session.id;
  end if;

  update public.study_session_segments
     set ended_at = v_paused_at
   where session_id = v_session.id
     and user_id = v_user_id
     and ended_at is null;

  if not found then
    raise exception 'Open timer segment not found' using errcode = 'P0002';
  end if;

  select coalesce(sum(floor(extract(epoch from (ended_at - started_at)))::integer), 0)
    into v_duration
    from public.study_session_segments
   where session_id = v_session.id
     and user_id = v_user_id;

  if v_duration > 86400 then
    raise exception 'Timer exceeds the 24 hour limit' using errcode = '22023';
  end if;

  update public.study_sessions
     set status = 'paused',
         duration_seconds = v_duration
   where id = v_session.id
     and user_id = v_user_id;

  return v_session.id;
end;
$$;

create or replace function public.resume_task_timer(p_session_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_session public.study_sessions%rowtype;
  v_resumed_at timestamptz := clock_timestamp();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select *
    into v_session
    from public.study_sessions
   where id = p_session_id
     and user_id = v_user_id
     and status in ('running', 'paused')
   for update;

  if not found then
    raise exception 'Active timer not found' using errcode = 'P0002';
  end if;
  if v_session.status = 'running' then
    return v_session.id;
  end if;
  if v_session.duration_seconds >= 86400 then
    raise exception 'Timer exceeds the 24 hour limit' using errcode = '22023';
  end if;

  insert into public.study_session_segments (session_id, user_id, started_at)
  values (v_session.id, v_user_id, v_resumed_at);

  update public.study_sessions
     set status = 'running'
   where id = v_session.id
     and user_id = v_user_id;

  return v_session.id;
end;
$$;

create or replace function public.discard_task_timer(p_session_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_session public.study_sessions%rowtype;
  v_discarded_at timestamptz := clock_timestamp();
  v_duration integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select *
    into v_session
    from public.study_sessions
   where id = p_session_id
     and user_id = v_user_id
     and status in ('running', 'paused')
   for update;

  if not found then
    raise exception 'Active timer not found' using errcode = 'P0002';
  end if;

  if v_session.status = 'running' then
    update public.study_session_segments
       set ended_at = v_discarded_at
     where session_id = v_session.id
       and user_id = v_user_id
       and ended_at is null;
  end if;

  select coalesce(sum(floor(extract(epoch from (ended_at - started_at)))::integer), 0)
    into v_duration
    from public.study_session_segments
   where session_id = v_session.id
     and user_id = v_user_id;

  update public.study_sessions
     set status = 'discarded',
         duration_seconds = least(86400, v_duration),
         ended_at = greatest(v_discarded_at, v_session.started_at + interval '1 millisecond')
   where id = v_session.id
     and user_id = v_user_id;

  return v_session.id;
end;
$$;

create or replace function public.complete_active_timer_v2(
  p_session_id bigint,
  p_notes text default null,
  p_pages_read integer default null,
  p_questions_total integer default null,
  p_questions_correct integer default null,
  p_create_review boolean default true
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_session public.study_sessions%rowtype;
  v_task public.study_tasks%rowtype;
  v_completed_at timestamptz := clock_timestamp();
  v_duration integer;
  v_first_interval integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(coalesce(p_notes, '')) > 2000 then
    raise exception 'Notes must have at most 2000 characters' using errcode = '22023';
  end if;
  if p_pages_read is not null and p_pages_read not between 0 and 1000000
     or p_questions_total is not null and p_questions_total not between 0 and 1000000
     or p_questions_correct is not null and p_questions_correct not between 0 and 1000000
     or p_questions_correct is not null and (
       p_questions_total is null or p_questions_correct > p_questions_total
     ) then
    raise exception 'Invalid study metrics' using errcode = '22023';
  end if;

  select *
    into v_session
    from public.study_sessions
   where id = p_session_id
     and user_id = v_user_id
     and status in ('running', 'paused')
     and task_id is not null
   for update;

  if not found then
    raise exception 'Active timer not found' using errcode = 'P0002';
  end if;

  select *
    into v_task
    from public.study_tasks
   where id = v_session.task_id
     and user_id = v_user_id
     and status = 'pending'
   for update;

  if not found then
    raise exception 'Task is not pending' using errcode = 'P0002';
  end if;
  if v_task.review_occurrence_id is not null then
    raise exception 'Complete review from review queue' using errcode = '22023';
  end if;

  if v_session.status = 'running' then
    update public.study_session_segments
       set ended_at = v_completed_at
     where session_id = v_session.id
       and user_id = v_user_id
       and ended_at is null;

    if not found then
      raise exception 'Open timer segment not found' using errcode = 'P0002';
    end if;
  end if;

  select coalesce(sum(floor(extract(epoch from (ended_at - started_at)))::integer), 0)
    into v_duration
    from public.study_session_segments
   where session_id = v_session.id
     and user_id = v_user_id;

  if v_duration not between 60 and 86400 then
    raise exception 'Duration must be between 60 and 86400 seconds' using errcode = '22023';
  end if;

  update public.study_sessions
     set status = 'completed',
         notes = nullif(trim(p_notes), ''),
         pages_read = p_pages_read,
         questions_total = p_questions_total,
         questions_correct = p_questions_correct,
         duration_seconds = v_duration,
         ended_at = v_completed_at
   where id = v_session.id
     and user_id = v_user_id;

  update public.study_tasks
     set status = 'completed',
         completed_seconds = least(86400, completed_seconds + v_duration),
         completed_at = v_completed_at
   where id = v_task.id
     and user_id = v_user_id;

  if v_task.topic_id is not null
     and v_task.task_type <> 'review'
     and coalesce(p_create_review, false) then
    select interval_days[1]
      into v_first_interval
      from public.review_profiles
     where plan_id = v_task.plan_id
       and user_id = v_user_id;

    if v_first_interval is not null then
      insert into public.review_occurrences (
        plan_id, user_id, subject_id, topic_id, source_session_id,
        step, due_at, status
      ) values (
        v_task.plan_id, v_user_id, v_task.subject_id, v_task.topic_id, v_session.id,
        1, v_completed_at + make_interval(days => v_first_interval), 'pending'
      );
    end if;
  end if;

  if v_task.topic_id is not null then
    update public.plan_topics
       set status = case when status = 'not_started' then 'in_progress' else status end
     where id = v_task.topic_id
       and user_id = v_user_id;
  end if;

  return v_session.id;
end;
$$;

revoke all on function public.start_task_timer(bigint) from public, anon;
revoke all on function public.pause_task_timer(bigint) from public, anon;
revoke all on function public.resume_task_timer(bigint) from public, anon;
revoke all on function public.discard_task_timer(bigint) from public, anon;
revoke all on function public.complete_active_timer_v2(bigint, text, integer, integer, integer, boolean)
  from public, anon;

grant execute on function public.start_task_timer(bigint) to authenticated;
grant execute on function public.pause_task_timer(bigint) to authenticated;
grant execute on function public.resume_task_timer(bigint) to authenticated;
grant execute on function public.discard_task_timer(bigint) to authenticated;
grant execute on function public.complete_active_timer_v2(bigint, text, integer, integer, integer, boolean)
  to authenticated;

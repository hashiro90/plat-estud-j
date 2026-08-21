create or replace function public.record_task_session_v2(
  p_task_id bigint,
  p_duration_seconds integer,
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
  v_task public.study_tasks%rowtype;
  v_session_id bigint;
  v_ended_at timestamptz := clock_timestamp();
  v_first_interval integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_duration_seconds is null or p_duration_seconds not between 60 and 86400 then
    raise exception 'Duration must be between 60 and 86400 seconds' using errcode = '22023';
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
    plan_id,
    user_id,
    subject_id,
    topic_id,
    task_id,
    activity_type,
    source,
    status,
    notes,
    pages_read,
    questions_total,
    questions_correct,
    duration_seconds,
    started_at,
    ended_at
  ) values (
    v_task.plan_id,
    v_user_id,
    v_task.subject_id,
    v_task.topic_id,
    v_task.id,
    v_task.task_type,
    'timer',
    'completed',
    nullif(trim(p_notes), ''),
    p_pages_read,
    p_questions_total,
    p_questions_correct,
    p_duration_seconds,
    v_ended_at - make_interval(secs => p_duration_seconds),
    v_ended_at
  )
  returning id into v_session_id;

  update public.study_tasks
     set status = 'completed',
         completed_seconds = least(86400, completed_seconds + p_duration_seconds),
         completed_at = v_ended_at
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
        plan_id,
        user_id,
        subject_id,
        topic_id,
        source_session_id,
        step,
        due_at,
        status
      ) values (
        v_task.plan_id,
        v_user_id,
        v_task.subject_id,
        v_task.topic_id,
        v_session_id,
        1,
        v_ended_at + make_interval(days => v_first_interval),
        'pending'
      );
    end if;
  end if;

  if v_task.topic_id is not null then
    update public.plan_topics
       set status = case when status = 'not_started' then 'in_progress' else status end
     where id = v_task.topic_id
       and user_id = v_user_id;
  end if;

  return v_session_id;
end;
$$;

revoke all on function public.record_task_session_v2(bigint, integer, text, integer, integer, integer, boolean)
  from public, anon;
grant execute on function public.record_task_session_v2(bigint, integer, text, integer, integer, integer, boolean)
  to authenticated;

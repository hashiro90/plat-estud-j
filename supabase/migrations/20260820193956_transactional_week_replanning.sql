create or replace function public.reorganize_study_week()
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_plan_id bigint;
  v_version_id bigint;
  v_task_count integer;
  v_timezone text;
  v_local_date date;
  v_week_start date;
  v_now timestamptz := clock_timestamp();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select timezone
    into v_timezone
    from public.profiles
   where id = v_user_id;

  begin
    v_local_date := timezone(coalesce(v_timezone, 'America/Sao_Paulo'), v_now)::date;
  exception when invalid_parameter_value then
    v_local_date := timezone('America/Sao_Paulo', v_now)::date;
  end;

  v_week_start := v_local_date - (extract(isodow from v_local_date)::integer - 1);

  -- Locking one plan row serializes concurrent replans for the same workspace.
  select id
    into v_plan_id
    from public.study_plans
   where user_id = v_user_id
     and status = 'active'
   order by created_at
   limit 1
   for update;

  if v_plan_id is null then
    raise exception 'Active study plan not found' using errcode = 'P0002';
  end if;

  select count(*)::integer
    into v_task_count
    from public.study_tasks
   where plan_id = v_plan_id
     and user_id = v_user_id
     and status in ('pending', 'in_progress')
     and locked = false;

  insert into public.planning_versions (
    plan_id,
    user_id,
    week_start,
    algorithm_version,
    input_snapshot,
    output_snapshot
  ) values (
    v_plan_id,
    v_user_id,
    v_week_start,
    'atlas-v1-manual-replan',
    jsonb_build_object('requested_at', v_now),
    jsonb_build_object(
      'strategy', 'preserve_completed_and_locked',
      'task_count', v_task_count
    )
  )
  returning id into v_version_id;

  with ranked_tasks as materialized (
    select
      id,
      row_number() over (order by scheduled_for, id) - 1 as position
    from public.study_tasks
    where plan_id = v_plan_id
      and user_id = v_user_id
      and status in ('pending', 'in_progress')
      and locked = false
  )
  update public.study_tasks as task
     set scheduled_for = v_now + (ranked.position::double precision * interval '1 hour'),
         planning_version_id = v_version_id
    from ranked_tasks as ranked
   where task.id = ranked.id
     and task.user_id = v_user_id;

  return v_version_id;
end;
$$;

revoke all on function public.reorganize_study_week() from public, anon;
grant execute on function public.reorganize_study_week() to authenticated;

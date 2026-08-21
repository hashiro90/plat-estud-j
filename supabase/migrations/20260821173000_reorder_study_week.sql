-- Persist manual card ordering for the seven-day planning board.
create or replace function public.reorder_study_week(
  p_plan_id bigint,
  p_week_start date,
  p_placements jsonb
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_timezone text;
  v_week_end date;
  v_week_start_at timestamptz;
  v_week_end_at timestamptz;
  v_expected_count integer;
  v_received_count integer;
  v_updated_count integer := 0;
  v_changed_rows integer;
  v_day date;
  v_cursor timestamp without time zone;
  v_placement record;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_plan_id is null or p_plan_id <= 0 or p_week_start is null then
    raise exception 'Invalid week reorder request' using errcode = '22023';
  end if;

  if p_placements is null
     or jsonb_typeof(p_placements) <> 'array'
     or jsonb_array_length(p_placements) > 300 then
    raise exception 'Invalid week placements' using errcode = '22023';
  end if;

  v_week_end := p_week_start + 6;

  select profile.timezone
    into v_timezone
    from public.profiles as profile
   where profile.id = v_user_id;

  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  begin
    perform timezone(v_timezone, clock_timestamp());
  exception when invalid_parameter_value then
    v_timezone := 'America/Sao_Paulo';
  end;

  v_week_start_at := (p_week_start + time '00:00') at time zone v_timezone;
  v_week_end_at := ((v_week_end + 1) + time '00:00') at time zone v_timezone;

  perform 1
    from public.study_plans as plan
   where plan.id = p_plan_id
     and plan.user_id = v_user_id;

  if not found then
    raise exception 'Study plan not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1
      from public.study_sessions as session
     where session.user_id = v_user_id
       and session.status in ('running', 'paused')
  ) then
    raise exception 'Finish active timer before reordering week' using errcode = '55000';
  end if;

  -- Serialize edits to the same user's plan while preserving RLS.
  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || p_plan_id::text || ':' || p_week_start::text, 0)
  );

  -- Reject malformed JSON before any cast reaches the temporary table.
  if exists (
    select 1
      from jsonb_array_elements(p_placements) as item(value)
     where jsonb_typeof(item.value) <> 'object'
        or not (item.value ? 'task_id')
        or not (item.value ? 'scheduled_date')
        or not (item.value ? 'position')
        or coalesce(item.value ->> 'task_id', '') !~ '^[1-9][0-9]*$'
        or coalesce(item.value ->> 'scheduled_date', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        or coalesce(item.value ->> 'position', '') !~ '^(0|[1-9][0-9]*)$'
  ) then
    raise exception 'Invalid week placements' using errcode = '22023';
  end if;

  create temporary table if not exists atlas_week_placements (
    task_id bigint primary key,
    scheduled_date date not null,
    position integer not null check (position between 0 and 299),
    unique (scheduled_date, position)
  ) on commit drop;

  truncate table pg_temp.atlas_week_placements;

  begin
    insert into pg_temp.atlas_week_placements (task_id, scheduled_date, position)
    select
      (item.value ->> 'task_id')::bigint,
      (item.value ->> 'scheduled_date')::date,
      (item.value ->> 'position')::integer
    from jsonb_array_elements(p_placements) as item(value);
  exception
    when unique_violation
      or invalid_text_representation
      or datetime_field_overflow
      or numeric_value_out_of_range then
      raise exception 'Invalid week placements' using errcode = '22023';
  end;

  if exists (
    select 1
      from pg_temp.atlas_week_placements as placement
     where placement.scheduled_date not between p_week_start and v_week_end
  ) or exists (
    select 1
      from pg_temp.atlas_week_placements as placement
     group by placement.scheduled_date
    having min(placement.position) <> 0
        or max(placement.position) <> count(*) - 1
  ) then
    raise exception 'Invalid week placements' using errcode = '22023';
  end if;

  -- Lock every visible task before validating the submitted set. This makes the
  -- following updates one atomic reorder instead of a series of partial moves.
  perform task.id
    from public.study_tasks as task
   where task.plan_id = p_plan_id
     and task.user_id = v_user_id
     and task.status <> 'skipped'
     and task.scheduled_for >= v_week_start_at
     and task.scheduled_for < v_week_end_at
   order by task.id
   for update;

  -- Recheck after the row locks so a timer that started concurrently cannot
  -- be moved by the reorder that was already in flight.
  if exists (
    select 1
      from public.study_sessions as session
     where session.user_id = v_user_id
       and session.status in ('running', 'paused')
  ) then
    raise exception 'Finish active timer before reordering week' using errcode = '55000';
  end if;

  select count(*)::integer
    into v_expected_count
    from public.study_tasks as task
   where task.plan_id = p_plan_id
     and task.user_id = v_user_id
     and task.status = 'pending'
     and task.scheduled_for >= v_week_start_at
     and task.scheduled_for < v_week_end_at;

  select count(*)::integer
    into v_received_count
    from pg_temp.atlas_week_placements;

  if v_received_count <> v_expected_count or exists (
    select 1
      from pg_temp.atlas_week_placements as placement
     where not exists (
       select 1
         from public.study_tasks as task
        where task.id = placement.task_id
          and task.plan_id = p_plan_id
          and task.user_id = v_user_id
          and task.status = 'pending'
          and task.scheduled_for >= v_week_start_at
          and task.scheduled_for < v_week_end_at
     )
  ) then
    raise exception 'Week placements do not match pending tasks' using errcode = '40001';
  end if;

  for v_day in
    select distinct placement.scheduled_date
      from pg_temp.atlas_week_placements as placement
     order by placement.scheduled_date
  loop
    -- Completed/in-progress blocks are historical or active anchors. Pending
    -- cards are placed after the last anchor, beginning at 08:00 otherwise.
    select greatest(
      v_day + time '08:00',
      coalesce(
        max(
          timezone(v_timezone, task.scheduled_for)
          + make_interval(secs => task.planned_seconds)
        ),
        v_day + time '08:00'
      )
    )
      into v_cursor
      from public.study_tasks as task
     where task.plan_id = p_plan_id
       and task.user_id = v_user_id
       and task.status in ('in_progress', 'completed')
       and task.scheduled_for >= (v_day + time '00:00') at time zone v_timezone
       and task.scheduled_for < ((v_day + 1) + time '00:00') at time zone v_timezone;

    for v_placement in
      select placement.task_id, task.planned_seconds
        from pg_temp.atlas_week_placements as placement
        join public.study_tasks as task
          on task.id = placement.task_id
         and task.plan_id = p_plan_id
         and task.user_id = v_user_id
       where placement.scheduled_date = v_day
       order by placement.position
    loop
      update public.study_tasks
         set scheduled_for = v_cursor at time zone v_timezone
       where id = v_placement.task_id
         and plan_id = p_plan_id
         and user_id = v_user_id
         and status = 'pending';

      get diagnostics v_changed_rows = row_count;
      if v_changed_rows <> 1 then
        raise exception 'Week placements changed during reorder' using errcode = '40001';
      end if;

      v_cursor := v_cursor + make_interval(secs => v_placement.planned_seconds);
      v_updated_count := v_updated_count + 1;
    end loop;
  end loop;

  return v_updated_count;
end;
$$;

revoke all on function public.reorder_study_week(bigint, date, jsonb)
  from public, anon, authenticated;
grant execute on function public.reorder_study_week(bigint, date, jsonb)
  to authenticated;

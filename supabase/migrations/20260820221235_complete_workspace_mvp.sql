-- Complete the private Atlas workspace: real plan lifecycle, deterministic
-- planning, manual sessions and review controls. All functions run as the
-- authenticated caller so the existing RLS policies remain authoritative.

alter table public.study_plans
  drop constraint if exists study_plans_status_check;

alter table public.study_plans
  add constraint study_plans_status_check
  check (status in ('active', 'inactive', 'archived'));

alter table public.study_plans
  add column review_capacity_percent smallint not null default 35
    check (review_capacity_percent between 0 and 80),
  add column minimum_block_minutes smallint not null default 25
    check (minimum_block_minutes between 10 and 180);

alter table public.study_tasks
  add column review_occurrence_id bigint
    references public.review_occurrences (id)
    on delete set null,
  add constraint study_tasks_review_occurrence_key unique (review_occurrence_id);

-- The initial schema already installs the shared updated_at trigger on this
-- table; add the missing column before planning versions are finalized.
alter table public.planning_versions
  add column updated_at timestamptz not null default now();

create index study_tasks_review_occurrence_idx
  on public.study_tasks (review_occurrence_id)
  where review_occurrence_id is not null;

create index study_tasks_user_plan_status_scheduled_idx
  on public.study_tasks (user_id, plan_id, status, scheduled_for);

create index plan_topics_user_plan_status_idx
  on public.plan_topics (user_id, plan_id, status)
  where archived_at is null;

create or replace function private.atlas_local_date(
  p_value timestamptz,
  p_timezone text
)
returns date
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  return timezone(coalesce(nullif(trim(p_timezone), ''), 'America/Sao_Paulo'), p_value)::date;
exception when invalid_parameter_value then
  return timezone('America/Sao_Paulo', p_value)::date;
end;
$$;

revoke all on function private.atlas_local_date(timestamptz, text)
  from public, anon, authenticated;

create or replace function private.atlas_week_start(
  p_date date,
  p_week_starts_on smallint
)
returns date
language sql
immutable
security invoker
set search_path = ''
as $$
  select p_date - ((extract(dow from p_date)::integer - p_week_starts_on + 7) % 7);
$$;

revoke all on function private.atlas_week_start(date, smallint)
  from public, anon, authenticated;

-- The private schema is not exposed by the Data API. Authenticated callers
-- need only these two pure helpers because the public RPCs are security
-- invoker and deliberately keep RLS active.
grant usage on schema private to authenticated;
grant execute on function private.atlas_local_date(timestamptz, text) to authenticated;
grant execute on function private.atlas_week_start(date, smallint) to authenticated;

create or replace function public.create_study_plan(
  p_name text,
  p_objective_type text default 'competition',
  p_exam_date date default null,
  p_weekly_goal_minutes integer default 600,
  p_planning_mode text default 'weekly',
  p_availability_minutes integer[] default array[0, 60, 60, 60, 60, 60, 120],
  p_review_intervals integer[] default array[1, 7, 30]
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_plan_id bigint;
  v_timezone text;
  v_week_starts_on smallint;
  v_week_start date;
  v_index integer;
  v_minutes integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_name is null or char_length(trim(p_name)) not between 1 and 120 then
    raise exception 'Plan name must have between 1 and 120 characters' using errcode = '22023';
  end if;
  if p_objective_type not in ('competition', 'university', 'certification', 'residency', 'other') then
    raise exception 'Invalid objective type' using errcode = '22023';
  end if;
  if p_planning_mode not in ('weekly', 'cycle') then
    raise exception 'Invalid planning mode' using errcode = '22023';
  end if;
  if p_weekly_goal_minutes not between 25 and 10080 then
    raise exception 'Weekly goal must be between 25 and 10080 minutes' using errcode = '22023';
  end if;
  if cardinality(p_availability_minutes) <> 7
     or array_position(p_availability_minutes, null) is not null then
    raise exception 'Availability must contain exactly seven values' using errcode = '22023';
  end if;
  if exists (
    select 1
    from unnest(p_availability_minutes) as value
    where value < 0 or value > 1440
  ) then
    raise exception 'Daily availability must be between 0 and 1440 minutes' using errcode = '22023';
  end if;
  if cardinality(p_review_intervals) not between 1 and 20
     or array_position(p_review_intervals, null) is not null
     or exists (
       select 1
       from unnest(p_review_intervals) as value
       where value < 1 or value > 3650
     ) then
    raise exception 'Invalid review intervals' using errcode = '22023';
  end if;

  insert into public.profiles (id)
  values (v_user_id)
  on conflict (id) do nothing;

  select timezone, week_starts_on
    into v_timezone, v_week_starts_on
    from public.profiles
   where id = v_user_id
   for update;

  update public.study_plans
     set status = 'inactive'
   where user_id = v_user_id
     and status = 'active';

  insert into public.study_plans (
    user_id,
    name,
    objective_type,
    exam_date,
    weekly_goal_minutes,
    planning_mode,
    status
  ) values (
    v_user_id,
    trim(p_name),
    p_objective_type,
    p_exam_date,
    p_weekly_goal_minutes,
    p_planning_mode,
    'active'
  )
  returning id into v_plan_id;

  insert into public.review_profiles (plan_id, user_id, interval_days)
  values (v_plan_id, v_user_id, p_review_intervals);

  for v_index in 1..7 loop
    v_minutes := p_availability_minutes[v_index];
    if v_minutes > 0 then
      insert into public.availability_slots (
        plan_id,
        user_id,
        day_of_week,
        available_minutes
      ) values (
        v_plan_id,
        v_user_id,
        v_index - 1,
        v_minutes
      );
    end if;
  end loop;

  v_week_start := private.atlas_week_start(
    private.atlas_local_date(clock_timestamp(), v_timezone),
    v_week_starts_on
  );

  insert into public.weekly_goals (plan_id, user_id, week_start, target_minutes)
  values (v_plan_id, v_user_id, v_week_start, p_weekly_goal_minutes)
  on conflict (user_id, plan_id, week_start)
  do update set target_minutes = excluded.target_minutes;

  return v_plan_id;
end;
$$;

revoke all on function public.create_study_plan(text, text, date, integer, text, integer[], integer[])
  from public, anon;
grant execute on function public.create_study_plan(text, text, date, integer, text, integer[], integer[])
  to authenticated;

create or replace function public.set_active_study_plan(p_plan_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform 1
    from public.profiles
   where id = v_user_id
   for update;

  perform 1
    from public.study_plans
   where id = p_plan_id
     and user_id = v_user_id
     and status <> 'archived'
   for update;

  if not found then
    raise exception 'Study plan not found' using errcode = 'P0002';
  end if;

  update public.study_plans
     set status = 'inactive'
   where user_id = v_user_id
     and status = 'active'
     and id <> p_plan_id;

  update public.study_plans
     set status = 'active'
   where id = p_plan_id
     and user_id = v_user_id;

  return p_plan_id;
end;
$$;

revoke all on function public.set_active_study_plan(bigint) from public, anon;
grant execute on function public.set_active_study_plan(bigint) to authenticated;

create or replace function public.archive_study_plan(p_plan_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_was_active boolean;
  v_next_plan_id bigint;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform 1
    from public.profiles
   where id = v_user_id
   for update;

  select status = 'active'
    into v_was_active
    from public.study_plans
   where id = p_plan_id
     and user_id = v_user_id
     and status <> 'archived'
   for update;

  if not found then
    raise exception 'Study plan not found' using errcode = 'P0002';
  end if;

  update public.study_plans
     set status = 'archived'
   where id = p_plan_id
     and user_id = v_user_id;

  if v_was_active then
    select id
      into v_next_plan_id
      from public.study_plans
     where user_id = v_user_id
       and status = 'inactive'
     order by updated_at desc, id desc
     limit 1
     for update;

    if v_next_plan_id is not null then
      update public.study_plans
         set status = 'active'
       where id = v_next_plan_id
         and user_id = v_user_id;
    end if;
  end if;

  return v_next_plan_id;
end;
$$;

revoke all on function public.archive_study_plan(bigint) from public, anon;
grant execute on function public.archive_study_plan(bigint) to authenticated;

create or replace function public.restore_study_plan(p_plan_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform 1 from public.profiles where id = v_user_id for update;
  perform 1
    from public.study_plans
   where id = p_plan_id
     and user_id = v_user_id
     and status = 'archived'
   for update;

  if not found then
    raise exception 'Archived study plan not found' using errcode = 'P0002';
  end if;

  update public.study_plans
     set status = 'inactive'
   where user_id = v_user_id
     and status = 'active';

  update public.study_plans
     set status = 'active'
   where id = p_plan_id
     and user_id = v_user_id;

  return p_plan_id;
end;
$$;

revoke all on function public.restore_study_plan(bigint) from public, anon;
grant execute on function public.restore_study_plan(bigint) to authenticated;

create or replace function public.set_plan_availability(
  p_plan_id bigint,
  p_availability_minutes integer[]
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_index integer;
  v_minutes integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if cardinality(p_availability_minutes) <> 7
     or array_position(p_availability_minutes, null) is not null
     or exists (
       select 1
       from unnest(p_availability_minutes) as value
       where value < 0 or value > 1440
     ) then
    raise exception 'Availability must contain seven values between 0 and 1440' using errcode = '22023';
  end if;

  perform 1
    from public.study_plans
   where id = p_plan_id
     and user_id = v_user_id
     and status <> 'archived'
   for update;

  if not found then
    raise exception 'Study plan not found' using errcode = 'P0002';
  end if;

  delete from public.availability_slots
   where plan_id = p_plan_id
     and user_id = v_user_id;

  for v_index in 1..7 loop
    v_minutes := p_availability_minutes[v_index];
    if v_minutes > 0 then
      insert into public.availability_slots (
        plan_id,
        user_id,
        day_of_week,
        available_minutes
      ) values (
        p_plan_id,
        v_user_id,
        v_index - 1,
        v_minutes
      );
    end if;
  end loop;

  return p_plan_id;
end;
$$;

revoke all on function public.set_plan_availability(bigint, integer[]) from public, anon;
grant execute on function public.set_plan_availability(bigint, integer[]) to authenticated;

create or replace function public.generate_study_week(
  p_plan_id bigint default null,
  p_week_start date default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_plan public.study_plans%rowtype;
  v_timezone text;
  v_week_starts_on smallint;
  v_local_today date;
  v_week_start date;
  v_week_end date;
  v_version_id bigint;
  v_total_available integer;
  v_goal_minutes integer;
  v_existing_minutes integer;
  v_block_minutes integer;
  v_budget_blocks integer;
  v_review_limit integer;
  v_review_count integer := 0;
  v_subject_count integer;
  v_last_subject_id bigint := null;
  v_schedule_day date;
  v_day_used integer;
  v_scheduled_for timestamptz;
  v_review record;
  v_subject record;
  v_generated_count integer := 0;
  v_review_generated integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select timezone, week_starts_on
    into v_timezone, v_week_starts_on
    from public.profiles
   where id = v_user_id;

  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  v_local_today := private.atlas_local_date(clock_timestamp(), v_timezone);
  v_week_start := coalesce(
    p_week_start,
    private.atlas_week_start(v_local_today, v_week_starts_on)
  );
  v_week_end := v_week_start + 6;

  select *
    into v_plan
    from public.study_plans
   where user_id = v_user_id
     and id = coalesce(
       p_plan_id,
       (select id from public.study_plans where user_id = v_user_id and status = 'active' limit 1)
     )
     and status <> 'archived'
   for update;

  if not found then
    raise exception 'Study plan not found' using errcode = 'P0002';
  end if;

  if not exists (
    select 1
      from public.plan_subjects
     where plan_id = v_plan.id
       and user_id = v_user_id
       and archived_at is null
  ) then
    raise exception 'Add at least one subject before generating the week' using errcode = '22023';
  end if;

  create temporary table if not exists atlas_capacity (
    study_date date primary key,
    available_minutes integer not null,
    used_minutes integer not null default 0
  ) on commit drop;
  truncate table pg_temp.atlas_capacity;

  insert into pg_temp.atlas_capacity (study_date, available_minutes)
  select
    v_week_start + ((slot.day_of_week - extract(dow from v_week_start)::integer + 7) % 7),
    slot.available_minutes
  from public.availability_slots as slot
  where slot.plan_id = v_plan.id
    and slot.user_id = v_user_id;

  select coalesce(sum(available_minutes), 0)::integer
    into v_total_available
    from pg_temp.atlas_capacity;

  if v_total_available < 10 then
    raise exception 'Configure at least one day of availability before generating the week' using errcode = '22023';
  end if;

  delete from public.study_tasks
   where plan_id = v_plan.id
     and user_id = v_user_id
     and status = 'pending'
     and locked = false
     and private.atlas_local_date(scheduled_for, v_timezone) between v_week_start and v_week_end;

  update pg_temp.atlas_capacity as capacity
     set used_minutes = least(
       capacity.available_minutes,
       coalesce(existing.minutes, 0)
     )
    from (
      select
        private.atlas_local_date(task.scheduled_for, v_timezone) as study_date,
        ceil(sum(task.planned_seconds) / 60.0)::integer as minutes
      from public.study_tasks as task
      where task.plan_id = v_plan.id
        and task.user_id = v_user_id
        and task.status <> 'skipped'
        and private.atlas_local_date(task.scheduled_for, v_timezone) between v_week_start and v_week_end
      group by private.atlas_local_date(task.scheduled_for, v_timezone)
    ) as existing
   where capacity.study_date = existing.study_date;

  select coalesce(sum(used_minutes), 0)::integer
    into v_existing_minutes
    from pg_temp.atlas_capacity;

  v_goal_minutes := least(v_plan.weekly_goal_minutes, v_total_available);
  v_block_minutes := v_plan.minimum_block_minutes;
  v_budget_blocks := greatest(0, floor((v_goal_minutes - v_existing_minutes)::numeric / v_block_minutes)::integer);
  v_budget_blocks := least(
    v_budget_blocks,
    coalesce((
      select sum(floor(greatest(0, available_minutes - used_minutes)::numeric / v_block_minutes))::integer
      from pg_temp.atlas_capacity
    ), 0)
  );
  v_review_limit := floor(v_goal_minutes * v_plan.review_capacity_percent / 100.0 / v_block_minutes)::integer;

  insert into public.planning_versions (
    plan_id,
    user_id,
    week_start,
    algorithm_version,
    input_snapshot,
    output_snapshot
  ) values (
    v_plan.id,
    v_user_id,
    v_week_start,
    'atlas-v1',
    jsonb_build_object(
      'weekly_goal_minutes', v_plan.weekly_goal_minutes,
      'available_minutes', v_total_available,
      'minimum_block_minutes', v_block_minutes,
      'review_capacity_percent', v_plan.review_capacity_percent,
      'preserved_minutes', v_existing_minutes
    ),
    '{}'::jsonb
  )
  returning id into v_version_id;

  for v_review in
    select occurrence.*
      from public.review_occurrences as occurrence
      join public.plan_subjects as subject
        on subject.id = occurrence.subject_id
       and subject.user_id = occurrence.user_id
       and subject.archived_at is null
     where occurrence.plan_id = v_plan.id
       and occurrence.user_id = v_user_id
       and occurrence.status = 'pending'
       and private.atlas_local_date(occurrence.due_at, v_timezone) <= v_week_end
     order by occurrence.due_at, occurrence.id
  loop
    exit when v_budget_blocks <= 0 or v_review_count >= v_review_limit;

    select study_date, used_minutes
      into v_schedule_day, v_day_used
      from pg_temp.atlas_capacity
     where available_minutes - used_minutes >= v_block_minutes
     order by study_date
     limit 1
     for update;

    exit when not found;

    v_scheduled_for := (
      v_schedule_day + time '08:00' + make_interval(mins => v_day_used)
    ) at time zone v_timezone;

    insert into public.study_tasks (
      plan_id,
      user_id,
      subject_id,
      topic_id,
      review_occurrence_id,
      task_type,
      scheduled_for,
      planned_seconds,
      status,
      planning_version_id
    ) values (
      v_plan.id,
      v_user_id,
      v_review.subject_id,
      v_review.topic_id,
      v_review.id,
      'review',
      v_scheduled_for,
      v_block_minutes * 60,
      'pending',
      v_version_id
    )
    on conflict (review_occurrence_id)
    do update set
      scheduled_for = excluded.scheduled_for,
      planned_seconds = excluded.planned_seconds,
      planning_version_id = excluded.planning_version_id,
      status = 'pending';

    update pg_temp.atlas_capacity
       set used_minutes = used_minutes + v_block_minutes
     where study_date = v_schedule_day;

    v_review_count := v_review_count + 1;
    v_review_generated := v_review_generated + 1;
    v_generated_count := v_generated_count + 1;
    v_budget_blocks := v_budget_blocks - 1;
  end loop;

  create temporary table if not exists atlas_subject_pool (
    subject_id bigint primary key,
    topic_id bigint,
    priority_score numeric not null,
    allocated_minutes integer not null default 0,
    sort_order integer not null
  ) on commit drop;
  truncate table pg_temp.atlas_subject_pool;

  insert into pg_temp.atlas_subject_pool (
    subject_id,
    topic_id,
    priority_score,
    sort_order
  )
  select
    subject.id,
    next_topic.id,
    greatest(
      0.01,
      (subject.importance::numeric / 5) * 0.40
      + (subject.difficulty::numeric / 5) * 0.30
      + coalesce(topic_stats.incomplete_ratio, 1) * 0.20
      + coalesce(recency.score, 1) * 0.10
    ),
    subject.sort_order
  from public.plan_subjects as subject
  left join lateral (
    select
      case
        when count(*) = 0 then 1::numeric
        else 1 - (count(*) filter (where topic.status = 'completed')::numeric / count(*))
      end as incomplete_ratio
    from public.plan_topics as topic
    where topic.subject_id = subject.id
      and topic.user_id = v_user_id
      and topic.archived_at is null
  ) as topic_stats on true
  left join lateral (
    select least(
      1::numeric,
      greatest(
        0::numeric,
        extract(epoch from (clock_timestamp() - max(session.started_at))) / 86400 / 30
      )
    ) as score
    from public.study_sessions as session
    where session.subject_id = subject.id
      and session.user_id = v_user_id
      and session.status = 'completed'
  ) as recency on true
  left join lateral (
    select topic.id
      from public.plan_topics as topic
     where topic.subject_id = subject.id
       and topic.user_id = v_user_id
       and topic.archived_at is null
     order by
       case topic.status when 'in_progress' then 0 when 'not_started' then 1 else 2 end,
       topic.sort_order,
       topic.id
     limit 1
  ) as next_topic on true
  where subject.plan_id = v_plan.id
    and subject.user_id = v_user_id
    and subject.archived_at is null;

  select count(*)::integer
    into v_subject_count
    from pg_temp.atlas_subject_pool;

  while v_budget_blocks > 0 loop
    select study_date, used_minutes
      into v_schedule_day, v_day_used
      from pg_temp.atlas_capacity
     where available_minutes - used_minutes >= v_block_minutes
     order by study_date
     limit 1
     for update;

    exit when not found;

    select *
      into v_subject
      from pg_temp.atlas_subject_pool
     where v_subject_count < 3
        or allocated_minutes < ceil(v_goal_minutes * 0.40)
     order by
       case when subject_id = v_last_subject_id and v_subject_count > 1 then 1 else 0 end,
       allocated_minutes / priority_score,
       sort_order,
       subject_id
     limit 1
     for update;

    if not found then
      select *
        into v_subject
        from pg_temp.atlas_subject_pool
       order by allocated_minutes / priority_score, sort_order, subject_id
       limit 1
       for update;
    end if;

    exit when not found;

    v_scheduled_for := (
      v_schedule_day + time '08:00' + make_interval(mins => v_day_used)
    ) at time zone v_timezone;

    insert into public.study_tasks (
      plan_id,
      user_id,
      subject_id,
      topic_id,
      task_type,
      scheduled_for,
      planned_seconds,
      status,
      planning_version_id
    ) values (
      v_plan.id,
      v_user_id,
      v_subject.subject_id,
      v_subject.topic_id,
      case when v_generated_count % 4 = 3 then 'questions' else 'theory' end,
      v_scheduled_for,
      v_block_minutes * 60,
      'pending',
      v_version_id
    );

    update pg_temp.atlas_capacity
       set used_minutes = used_minutes + v_block_minutes
     where study_date = v_schedule_day;

    update pg_temp.atlas_subject_pool
       set allocated_minutes = allocated_minutes + v_block_minutes
     where subject_id = v_subject.subject_id;

    v_last_subject_id := v_subject.subject_id;
    v_generated_count := v_generated_count + 1;
    v_budget_blocks := v_budget_blocks - 1;
  end loop;

  update public.plan_subjects as subject
     set target_minutes = greatest(1, pool.allocated_minutes)
    from pg_temp.atlas_subject_pool as pool
   where subject.id = pool.subject_id
     and subject.user_id = v_user_id;

  update public.planning_versions
     set output_snapshot = jsonb_build_object(
       'generated_tasks', v_generated_count,
       'review_tasks', v_review_generated,
       'scheduled_minutes', v_generated_count * v_block_minutes + v_existing_minutes,
       'subject_allocations', coalesce((
         select jsonb_agg(
           jsonb_build_object(
             'subject_id', subject_id,
             'priority_score', round(priority_score, 4),
             'allocated_minutes', allocated_minutes
           )
           order by sort_order
         )
         from pg_temp.atlas_subject_pool
       ), '[]'::jsonb)
     )
   where id = v_version_id
     and user_id = v_user_id;

  insert into public.weekly_goals (plan_id, user_id, week_start, target_minutes)
  values (v_plan.id, v_user_id, v_week_start, v_plan.weekly_goal_minutes)
  on conflict (user_id, plan_id, week_start)
  do update set target_minutes = excluded.target_minutes;

  update public.profiles
     set onboarding_completed_at = coalesce(onboarding_completed_at, clock_timestamp())
   where id = v_user_id;

  return v_version_id;
end;
$$;

revoke all on function public.generate_study_week(bigint, date) from public, anon;
grant execute on function public.generate_study_week(bigint, date) to authenticated;

create or replace function public.reorganize_study_week()
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return public.generate_study_week(null, null);
end;
$$;

revoke all on function public.reorganize_study_week() from public, anon;
grant execute on function public.reorganize_study_week() to authenticated;

create or replace function public.record_manual_session(
  p_plan_id bigint,
  p_subject_id bigint,
  p_topic_id bigint default null,
  p_activity_type text default 'theory',
  p_duration_minutes integer default 25,
  p_started_at timestamptz default clock_timestamp(),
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
  v_session_id bigint;
  v_ended_at timestamptz;
  v_first_interval integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_activity_type not in ('theory', 'questions', 'review', 'other') then
    raise exception 'Invalid activity type' using errcode = '22023';
  end if;
  if p_duration_minutes not between 1 and 1440 then
    raise exception 'Duration must be between 1 and 1440 minutes' using errcode = '22023';
  end if;
  if p_started_at > clock_timestamp() + interval '5 minutes' then
    raise exception 'Session cannot start in the future' using errcode = '22023';
  end if;
  if p_pages_read is not null and p_pages_read < 0
     or p_questions_total is not null and p_questions_total < 0
     or p_questions_correct is not null and p_questions_correct < 0
     or p_questions_correct is not null and (
       p_questions_total is null or p_questions_correct > p_questions_total
     ) then
    raise exception 'Invalid study metrics' using errcode = '22023';
  end if;

  perform 1
    from public.plan_subjects as subject
    join public.study_plans as plan
      on plan.id = subject.plan_id
     and plan.user_id = subject.user_id
   where subject.id = p_subject_id
     and subject.plan_id = p_plan_id
     and subject.user_id = v_user_id
     and subject.archived_at is null
     and plan.status <> 'archived';

  if not found then
    raise exception 'Subject not found' using errcode = 'P0002';
  end if;

  if p_topic_id is not null and not exists (
    select 1
      from public.plan_topics
     where id = p_topic_id
       and subject_id = p_subject_id
       and plan_id = p_plan_id
       and user_id = v_user_id
       and archived_at is null
  ) then
    raise exception 'Topic not found' using errcode = 'P0002';
  end if;

  v_ended_at := p_started_at + make_interval(mins => p_duration_minutes);

  insert into public.study_sessions (
    plan_id,
    user_id,
    subject_id,
    topic_id,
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
    p_plan_id,
    v_user_id,
    p_subject_id,
    p_topic_id,
    p_activity_type,
    'manual',
    'completed',
    nullif(trim(p_notes), ''),
    p_pages_read,
    p_questions_total,
    p_questions_correct,
    p_duration_minutes * 60,
    p_started_at,
    v_ended_at
  )
  returning id into v_session_id;

  if p_topic_id is not null and p_create_review and p_activity_type <> 'review' then
    select interval_days[1]
      into v_first_interval
      from public.review_profiles
     where plan_id = p_plan_id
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
        p_plan_id,
        v_user_id,
        p_subject_id,
        p_topic_id,
        v_session_id,
        1,
        v_ended_at + make_interval(days => v_first_interval),
        'pending'
      );
    end if;
  end if;

  if p_topic_id is not null then
    update public.plan_topics
       set status = case when status = 'not_started' then 'in_progress' else status end
     where id = p_topic_id
       and user_id = v_user_id;
  end if;

  return v_session_id;
end;
$$;

revoke all on function public.record_manual_session(bigint, bigint, bigint, text, integer, timestamptz, text, integer, integer, integer, boolean)
  from public, anon;
grant execute on function public.record_manual_session(bigint, bigint, bigint, text, integer, timestamptz, text, integer, integer, integer, boolean)
  to authenticated;

create or replace function public.complete_review_occurrence_v2(
  p_review_id bigint,
  p_rating text default 'normal',
  p_duration_seconds integer default 600
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_review public.review_occurrences%rowtype;
  v_intervals integer[];
  v_difficult_factor numeric;
  v_easy_factor numeric;
  v_factor numeric := 1;
  v_next_days integer;
  v_next_id bigint;
  v_session_id bigint;
  v_completed_at timestamptz := clock_timestamp();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_rating not in ('difficult', 'normal', 'easy') then
    raise exception 'Invalid recall rating' using errcode = '22023';
  end if;
  if p_duration_seconds not between 60 and 86400 then
    raise exception 'Duration must be between 60 and 86400 seconds' using errcode = '22023';
  end if;

  select *
    into v_review
    from public.review_occurrences
   where id = p_review_id
     and user_id = v_user_id
     and status = 'pending'
   for update;

  if not found then
    raise exception 'Pending review not found' using errcode = 'P0002';
  end if;

  select interval_days, difficult_factor, easy_factor
    into v_intervals, v_difficult_factor, v_easy_factor
    from public.review_profiles
   where plan_id = v_review.plan_id
     and user_id = v_user_id;

  insert into public.study_sessions (
    plan_id,
    user_id,
    subject_id,
    topic_id,
    activity_type,
    source,
    status,
    duration_seconds,
    started_at,
    ended_at
  ) values (
    v_review.plan_id,
    v_user_id,
    v_review.subject_id,
    v_review.topic_id,
    'review',
    'manual',
    'completed',
    p_duration_seconds,
    v_completed_at - make_interval(secs => p_duration_seconds),
    v_completed_at
  )
  returning id into v_session_id;

  update public.review_occurrences
     set status = 'completed',
         recall_rating = p_rating,
         completed_session_id = v_session_id,
         completed_at = v_completed_at
   where id = v_review.id
     and user_id = v_user_id;

  if v_intervals is null or v_review.step >= cardinality(v_intervals) then
    return null;
  end if;

  if p_rating = 'difficult' then
    v_factor := v_difficult_factor;
  elsif p_rating = 'easy' then
    v_factor := v_easy_factor;
  end if;

  v_next_days := greatest(1, round(v_intervals[v_review.step + 1] * v_factor)::integer);

  insert into public.review_occurrences (
    plan_id,
    user_id,
    subject_id,
    topic_id,
    source_session_id,
    chain_id,
    step,
    due_at,
    status
  ) values (
    v_review.plan_id,
    v_user_id,
    v_review.subject_id,
    v_review.topic_id,
    v_review.source_session_id,
    v_review.chain_id,
    v_review.step + 1,
    v_completed_at + make_interval(days => v_next_days),
    'pending'
  )
  returning id into v_next_id;

  return v_next_id;
end;
$$;

revoke all on function public.complete_review_occurrence_v2(bigint, text, integer)
  from public, anon;
grant execute on function public.complete_review_occurrence_v2(bigint, text, integer)
  to authenticated;

create or replace function public.reschedule_review_occurrence(
  p_review_id bigint,
  p_due_at timestamptz
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_review public.review_occurrences%rowtype;
  v_next_id bigint;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_due_at < clock_timestamp() - interval '5 minutes'
     or p_due_at > clock_timestamp() + interval '2 years' then
    raise exception 'Invalid review date' using errcode = '22023';
  end if;

  select *
    into v_review
    from public.review_occurrences
   where id = p_review_id
     and user_id = v_user_id
     and status = 'pending'
   for update;

  if not found then
    raise exception 'Pending review not found' using errcode = 'P0002';
  end if;

  update public.review_occurrences
     set status = 'rescheduled'
   where id = v_review.id
     and user_id = v_user_id;

  insert into public.review_occurrences (
    plan_id,
    user_id,
    subject_id,
    topic_id,
    source_session_id,
    chain_id,
    step,
    due_at,
    status
  ) values (
    v_review.plan_id,
    v_user_id,
    v_review.subject_id,
    v_review.topic_id,
    v_review.source_session_id,
    v_review.chain_id,
    v_review.step,
    p_due_at,
    'pending'
  )
  returning id into v_next_id;

  return v_next_id;
end;
$$;

revoke all on function public.reschedule_review_occurrence(bigint, timestamptz)
  from public, anon;
grant execute on function public.reschedule_review_occurrence(bigint, timestamptz)
  to authenticated;

create or replace function public.skip_review_occurrence(p_review_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.review_occurrences
     set status = 'skipped'
   where id = p_review_id
     and user_id = v_user_id
     and status = 'pending';

  if not found then
    raise exception 'Pending review not found' using errcode = 'P0002';
  end if;

  return p_review_id;
end;
$$;

revoke all on function public.skip_review_occurrence(bigint) from public, anon;
grant execute on function public.skip_review_occurrence(bigint) to authenticated;

create or replace function public.record_task_session(
  p_task_id bigint,
  p_duration_seconds integer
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
  if p_duration_seconds is null or p_duration_seconds < 60 or p_duration_seconds > 86400 then
    raise exception 'Duration must be between 60 and 86400 seconds' using errcode = '22023';
  end if;

  select *
    into v_task
    from public.study_tasks
   where id = p_task_id
     and user_id = v_user_id
   for update;

  if not found then
    raise exception 'Task not found' using errcode = 'P0002';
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

  if v_task.topic_id is not null and v_task.task_type <> 'review' then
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

revoke all on function public.record_task_session(bigint, integer) from public, anon;
grant execute on function public.record_task_session(bigint, integer) to authenticated;

drop function if exists public.bootstrap_atlas_starter();

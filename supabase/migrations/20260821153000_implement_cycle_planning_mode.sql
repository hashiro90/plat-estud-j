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
  v_last_sort_order integer := -2147483648;
  v_topic_id bigint;
  v_topic_count integer;
  v_topic_offset integer;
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
    and slot.user_id = v_user_id
    and (
      p_week_start is not null
      or v_week_start + ((slot.day_of_week - extract(dow from v_week_start)::integer + 7) % 7) >= v_local_today
    );

  select coalesce(sum(available_minutes), 0)::integer
    into v_total_available
    from pg_temp.atlas_capacity;

  if v_total_available < 10 then
    if p_week_start is null and v_local_today between v_week_start and v_week_end then
      raise exception 'This week has no remaining availability' using errcode = '22023';
    end if;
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

  select coalesce(ceil(sum(task.planned_seconds) / 60.0), 0)::integer
    into v_existing_minutes
    from public.study_tasks as task
   where task.plan_id = v_plan.id
     and task.user_id = v_user_id
     and task.status <> 'skipped'
     and private.atlas_local_date(task.scheduled_for, v_timezone) between v_week_start and v_week_end;

  v_goal_minutes := least(v_plan.weekly_goal_minutes, v_total_available + v_existing_minutes);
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
    'atlas-v2',
    jsonb_build_object(
      'planning_mode', v_plan.planning_mode,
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
       and not exists (
         select 1
           from public.study_tasks as existing_task
          where existing_task.review_occurrence_id = occurrence.id
            and existing_task.user_id = v_user_id
            and existing_task.status <> 'skipped'
       )
     order by occurrence.due_at, occurrence.id
  loop
    exit when v_budget_blocks <= 0 or v_review_count >= v_review_limit;

    select study_date, used_minutes
      into v_schedule_day, v_day_used
      from pg_temp.atlas_capacity
     where available_minutes - used_minutes >= v_block_minutes
       and study_date >= greatest(
         v_week_start,
         case when p_week_start is null then v_local_today else v_week_start end,
         private.atlas_local_date(v_review.due_at, v_timezone)
       )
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

    if v_plan.planning_mode = 'cycle' then
      select *
        into v_subject
        from pg_temp.atlas_subject_pool
       where v_subject_count = 1
          or subject_id is distinct from v_last_subject_id
       order by
         case when sort_order > v_last_sort_order then 0 else 1 end,
         sort_order,
         subject_id
       limit 1
       for update;
    else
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
    end if;

    exit when not found;

    select count(*)::integer
      into v_topic_count
      from public.plan_topics as topic
     where topic.subject_id = v_subject.subject_id
       and topic.user_id = v_user_id
       and topic.archived_at is null;

    v_topic_id := null;
    if v_topic_count > 0 then
      v_topic_offset := (v_subject.allocated_minutes / v_block_minutes) % v_topic_count;

      select topic.id
        into v_topic_id
        from public.plan_topics as topic
       where topic.subject_id = v_subject.subject_id
         and topic.user_id = v_user_id
         and topic.archived_at is null
       order by
         case topic.status when 'in_progress' then 0 when 'not_started' then 1 else 2 end,
         topic.sort_order,
         topic.id
       offset v_topic_offset
       limit 1;
    end if;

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
      v_topic_id,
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
    v_last_sort_order := v_subject.sort_order;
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

-- Atlas Estudos — initial private workspace schema.
-- Every table exposed through the Data API is opt-in via explicit grants and RLS.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Estudante' check (char_length(trim(display_name)) between 1 and 80),
  timezone text not null default 'America/Sao_Paulo' check (char_length(trim(timezone)) between 1 and 80),
  week_starts_on smallint not null default 1 check (week_starts_on between 0 and 6),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.study_plans (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  objective_type text not null default 'competition'
    check (objective_type in ('competition', 'university', 'certification', 'residency', 'other')),
  exam_date date,
  weekly_goal_minutes integer not null default 600 check (weekly_goal_minutes between 25 and 10080),
  planning_mode text not null default 'weekly' check (planning_mode in ('weekly', 'cycle')),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_plans_id_user_key unique (id, user_id)
);

create unique index study_plans_one_active_per_user_idx
  on public.study_plans (user_id)
  where status = 'active';

create index study_plans_user_status_idx
  on public.study_plans (user_id, status);

create table public.plan_subjects (
  id bigint generated always as identity primary key,
  plan_id bigint not null,
  user_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  short_name text not null check (char_length(trim(short_name)) between 1 and 40),
  color text not null default '#2f7d63' check (color ~ '^#[0-9a-fA-F]{6}$'),
  soft_color text not null default '#e5f3ed' check (soft_color ~ '^#[0-9a-fA-F]{6}$'),
  importance smallint not null default 3 check (importance between 1 and 5),
  difficulty smallint not null default 3 check (difficulty between 1 and 5),
  target_minutes integer not null default 60 check (target_minutes between 1 and 10080),
  sort_order integer not null default 0 check (sort_order >= 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_subjects_plan_user_fk
    foreign key (plan_id, user_id)
    references public.study_plans (id, user_id)
    on delete cascade,
  constraint plan_subjects_id_plan_user_key unique (id, plan_id, user_id)
);

create index plan_subjects_user_plan_sort_idx
  on public.plan_subjects (user_id, plan_id, sort_order);

create table public.plan_topics (
  id bigint generated always as identity primary key,
  subject_id bigint not null,
  plan_id bigint not null,
  user_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 180),
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed')),
  sort_order integer not null default 0 check (sort_order >= 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_topics_subject_plan_user_fk
    foreign key (subject_id, plan_id, user_id)
    references public.plan_subjects (id, plan_id, user_id)
    on delete cascade,
  constraint plan_topics_id_subject_plan_user_key unique (id, subject_id, plan_id, user_id)
);

create index plan_topics_user_subject_sort_idx
  on public.plan_topics (user_id, subject_id, sort_order);

create table public.availability_slots (
  id bigint generated always as identity primary key,
  plan_id bigint not null,
  user_id uuid not null,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  available_minutes integer not null check (available_minutes between 1 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint availability_slots_plan_user_fk
    foreign key (plan_id, user_id)
    references public.study_plans (id, user_id)
    on delete cascade,
  constraint availability_slots_plan_day_key unique (plan_id, user_id, day_of_week)
);

create index availability_slots_user_idx on public.availability_slots (user_id);

create table public.review_profiles (
  id bigint generated always as identity primary key,
  plan_id bigint not null,
  user_id uuid not null,
  interval_days integer[] not null default array[1, 7, 30],
  difficult_factor numeric(4, 2) not null default 0.70 check (difficult_factor > 0 and difficult_factor <= 10),
  easy_factor numeric(4, 2) not null default 1.50 check (easy_factor > 0 and easy_factor <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint review_profiles_intervals_check
    check (cardinality(interval_days) between 1 and 20 and array_position(interval_days, null) is null),
  constraint review_profiles_plan_user_fk
    foreign key (plan_id, user_id)
    references public.study_plans (id, user_id)
    on delete cascade,
  constraint review_profiles_plan_user_key unique (plan_id, user_id),
  constraint review_profiles_id_plan_user_key unique (id, plan_id, user_id)
);

create index review_profiles_user_idx on public.review_profiles (user_id);

create table public.planning_versions (
  id bigint generated always as identity primary key,
  plan_id bigint not null,
  user_id uuid not null,
  week_start date not null,
  algorithm_version text not null default 'atlas-v1',
  input_snapshot jsonb not null default '{}'::jsonb,
  output_snapshot jsonb not null default '{}'::jsonb,
  generated_at timestamptz not null default now(),
  constraint planning_versions_plan_user_fk
    foreign key (plan_id, user_id)
    references public.study_plans (id, user_id)
    on delete cascade,
  constraint planning_versions_id_plan_user_key unique (id, plan_id, user_id)
);

create index planning_versions_user_plan_generated_idx
  on public.planning_versions (user_id, plan_id, generated_at desc);

create table public.study_tasks (
  id bigint generated always as identity primary key,
  plan_id bigint not null,
  user_id uuid not null,
  subject_id bigint not null,
  topic_id bigint,
  task_type text not null check (task_type in ('theory', 'questions', 'review', 'other')),
  scheduled_for timestamptz not null,
  planned_seconds integer not null check (planned_seconds between 60 and 86400),
  completed_seconds integer not null default 0 check (completed_seconds between 0 and 86400),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'skipped')),
  locked boolean not null default false,
  planning_version_id bigint,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_tasks_plan_user_fk
    foreign key (plan_id, user_id)
    references public.study_plans (id, user_id)
    on delete cascade,
  constraint study_tasks_subject_plan_user_fk
    foreign key (subject_id, plan_id, user_id)
    references public.plan_subjects (id, plan_id, user_id)
    on delete cascade,
  constraint study_tasks_topic_subject_plan_user_fk
    foreign key (topic_id, subject_id, plan_id, user_id)
    references public.plan_topics (id, subject_id, plan_id, user_id)
    on delete cascade,
  constraint study_tasks_version_plan_user_fk
    foreign key (planning_version_id, plan_id, user_id)
    references public.planning_versions (id, plan_id, user_id)
    on delete set null,
  constraint study_tasks_id_plan_user_key unique (id, plan_id, user_id)
);

create index study_tasks_user_due_open_idx
  on public.study_tasks (user_id, scheduled_for)
  where status in ('pending', 'in_progress');

create index study_tasks_user_plan_scheduled_idx
  on public.study_tasks (user_id, plan_id, scheduled_for);

create table public.study_sessions (
  id bigint generated always as identity primary key,
  plan_id bigint not null,
  user_id uuid not null,
  subject_id bigint not null,
  topic_id bigint,
  task_id bigint,
  activity_type text not null check (activity_type in ('theory', 'questions', 'review', 'other')),
  source text not null check (source in ('timer', 'manual')),
  status text not null default 'completed'
    check (status in ('running', 'paused', 'completed', 'discarded')),
  notes text,
  pages_read integer check (pages_read >= 0),
  questions_total integer check (questions_total >= 0),
  questions_correct integer check (questions_correct >= 0),
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 86400),
  started_at timestamptz not null,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_sessions_questions_check
    check (questions_correct is null or (questions_total is not null and questions_correct <= questions_total)),
  constraint study_sessions_time_check
    check (
      (status in ('running', 'paused') and ended_at is null)
      or (status in ('completed', 'discarded') and ended_at is not null and ended_at > started_at)
    ),
  constraint study_sessions_plan_user_fk
    foreign key (plan_id, user_id)
    references public.study_plans (id, user_id)
    on delete cascade,
  constraint study_sessions_subject_plan_user_fk
    foreign key (subject_id, plan_id, user_id)
    references public.plan_subjects (id, plan_id, user_id)
    on delete cascade,
  constraint study_sessions_topic_subject_plan_user_fk
    foreign key (topic_id, subject_id, plan_id, user_id)
    references public.plan_topics (id, subject_id, plan_id, user_id)
    on delete set null,
  constraint study_sessions_task_plan_user_fk
    foreign key (task_id, plan_id, user_id)
    references public.study_tasks (id, plan_id, user_id)
    on delete set null,
  constraint study_sessions_id_plan_user_key unique (id, plan_id, user_id),
  constraint study_sessions_id_user_key unique (id, user_id)
);

create unique index study_sessions_one_open_per_user_idx
  on public.study_sessions (user_id)
  where status in ('running', 'paused');

create index study_sessions_user_started_idx
  on public.study_sessions (user_id, started_at desc);

create index study_sessions_user_subject_started_idx
  on public.study_sessions (user_id, subject_id, started_at desc);

create table public.study_session_segments (
  id bigint generated always as identity primary key,
  session_id bigint not null,
  user_id uuid not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  constraint study_session_segments_time_check
    check (ended_at is null or ended_at > started_at),
  constraint study_session_segments_session_user_fk
    foreign key (session_id, user_id)
    references public.study_sessions (id, user_id)
    on delete cascade
);

create unique index study_session_segments_one_open_per_user_idx
  on public.study_session_segments (user_id)
  where ended_at is null;

create index study_session_segments_session_started_idx
  on public.study_session_segments (session_id, started_at);

create index study_session_segments_user_idx
  on public.study_session_segments (user_id);

create table public.review_occurrences (
  id bigint generated always as identity primary key,
  plan_id bigint not null,
  user_id uuid not null,
  subject_id bigint not null,
  topic_id bigint,
  source_session_id bigint,
  completed_session_id bigint,
  chain_id uuid not null default gen_random_uuid(),
  step smallint not null default 1 check (step between 1 and 100),
  due_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'completed', 'skipped', 'rescheduled')),
  recall_rating text check (recall_rating is null or recall_rating in ('difficult', 'normal', 'easy')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint review_occurrences_plan_user_fk
    foreign key (plan_id, user_id)
    references public.study_plans (id, user_id)
    on delete cascade,
  constraint review_occurrences_subject_plan_user_fk
    foreign key (subject_id, plan_id, user_id)
    references public.plan_subjects (id, plan_id, user_id)
    on delete cascade,
  constraint review_occurrences_topic_subject_plan_user_fk
    foreign key (topic_id, subject_id, plan_id, user_id)
    references public.plan_topics (id, subject_id, plan_id, user_id)
    on delete set null,
  constraint review_occurrences_source_session_fk
    foreign key (source_session_id, plan_id, user_id)
    references public.study_sessions (id, plan_id, user_id)
    on delete set null,
  constraint review_occurrences_completed_session_fk
    foreign key (completed_session_id, plan_id, user_id)
    references public.study_sessions (id, plan_id, user_id)
    on delete set null
);

create unique index review_occurrences_one_pending_per_chain_idx
  on public.review_occurrences (user_id, chain_id)
  where status = 'pending';

create index review_occurrences_user_due_pending_idx
  on public.review_occurrences (user_id, due_at)
  where status = 'pending';

create index review_occurrences_source_session_idx
  on public.review_occurrences (source_session_id)
  where source_session_id is not null;

create index review_occurrences_completed_session_idx
  on public.review_occurrences (completed_session_id)
  where completed_session_id is not null;

create table public.weekly_goals (
  id bigint generated always as identity primary key,
  plan_id bigint not null,
  user_id uuid not null,
  week_start date not null,
  target_minutes integer not null check (target_minutes between 1 and 10080),
  target_questions integer check (target_questions >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint weekly_goals_plan_user_fk
    foreign key (plan_id, user_id)
    references public.study_plans (id, user_id)
    on delete cascade,
  constraint weekly_goals_user_plan_week_key unique (user_id, plan_id, week_start)
);

create index weekly_goals_user_week_idx
  on public.weekly_goals (user_id, week_start desc);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles',
    'study_plans',
    'plan_subjects',
    'plan_topics',
    'availability_slots',
    'review_profiles',
    'planning_versions',
    'study_tasks',
    'study_sessions',
    'study_session_segments',
    'review_occurrences',
    'weekly_goals'
  ]
  loop
    execute format('create trigger set_%I_updated_at before update on public.%I for each row execute function private.set_updated_at()', table_name, table_name);
  end loop;
end;
$$;

-- Data API access is deliberately opt-in.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select, insert, update, delete on table
  public.profiles,
  public.study_plans,
  public.plan_subjects,
  public.plan_topics,
  public.availability_slots,
  public.review_profiles,
  public.planning_versions,
  public.study_tasks,
  public.study_sessions,
  public.study_session_segments,
  public.review_occurrences,
  public.weekly_goals
to authenticated;

grant usage, select on all sequences in schema public to authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Profiles use their UUID primary key as the ownership key.
alter table public.profiles enable row level security;

create policy "owners_select_profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "owners_insert_profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "owners_update_profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "owners_delete_profile"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

-- All domain tables carry user_id, keeping RLS predicates simple and indexable.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'study_plans',
    'plan_subjects',
    'plan_topics',
    'availability_slots',
    'review_profiles',
    'planning_versions',
    'study_tasks',
    'study_sessions',
    'study_session_segments',
    'review_occurrences',
    'weekly_goals'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('create policy "owners_select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', table_name);
    execute format('create policy "owners_insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', table_name);
    execute format('create policy "owners_update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', table_name);
    execute format('create policy "owners_delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', table_name);
  end loop;
end;
$$;

create or replace function public.bootstrap_atlas_starter()
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_plan_id bigint;
  v_version_id bigint;
  v_constitutional_id bigint;
  v_administrative_id bigint;
  v_portuguese_id bigint;
  v_budget_id bigint;
  v_technology_id bigint;
  v_constitutional_topic_id bigint;
  v_administrative_topic_id bigint;
  v_portuguese_topic_id bigint;
  v_budget_topic_id bigint;
  v_technology_topic_id bigint;
  v_now timestamptz := clock_timestamp();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.profiles (id, display_name)
  values (v_user_id, 'Estudante')
  on conflict (id) do nothing;

  select id
    into v_plan_id
    from public.study_plans
   where user_id = v_user_id
     and status = 'active'
   limit 1;

  if v_plan_id is not null then
    return v_plan_id;
  end if;

  insert into public.study_plans (
    user_id,
    name,
    objective_type,
    weekly_goal_minutes,
    planning_mode
  ) values (
    v_user_id,
    'Analista Legislativo · 2026',
    'competition',
    600,
    'weekly'
  )
  returning id into v_plan_id;

  insert into public.review_profiles (plan_id, user_id)
  values (v_plan_id, v_user_id);

  insert into public.availability_slots (plan_id, user_id, day_of_week, available_minutes)
  values
    (v_plan_id, v_user_id, 0, 40),
    (v_plan_id, v_user_id, 1, 100),
    (v_plan_id, v_user_id, 2, 100),
    (v_plan_id, v_user_id, 3, 100),
    (v_plan_id, v_user_id, 4, 100),
    (v_plan_id, v_user_id, 5, 100),
    (v_plan_id, v_user_id, 6, 60);

  insert into public.weekly_goals (plan_id, user_id, week_start, target_minutes)
  values (v_plan_id, v_user_id, date_trunc('week', v_now)::date, 600);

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
    date_trunc('week', v_now)::date,
    'atlas-v1-starter',
    jsonb_build_object('weekly_goal_minutes', 600, 'review_capacity_percent', 35),
    jsonb_build_object('source', 'starter_workspace')
  )
  returning id into v_version_id;

  insert into public.plan_subjects (
    plan_id, user_id, name, short_name, color, soft_color,
    importance, difficulty, target_minutes, sort_order
  ) values (
    v_plan_id, v_user_id, 'Direito Constitucional', 'Constitucional', '#2f7d63', '#e5f3ed',
    5, 3, 180, 0
  ) returning id into v_constitutional_id;

  insert into public.plan_subjects (
    plan_id, user_id, name, short_name, color, soft_color,
    importance, difficulty, target_minutes, sort_order
  ) values (
    v_plan_id, v_user_id, 'Direito Administrativo', 'Administrativo', '#6c5aa7', '#eeeafb',
    4, 4, 140, 1
  ) returning id into v_administrative_id;

  insert into public.plan_subjects (
    plan_id, user_id, name, short_name, color, soft_color,
    importance, difficulty, target_minutes, sort_order
  ) values (
    v_plan_id, v_user_id, 'Língua Portuguesa', 'Português', '#c66b3d', '#faece3',
    4, 2, 110, 2
  ) returning id into v_portuguese_id;

  insert into public.plan_subjects (
    plan_id, user_id, name, short_name, color, soft_color,
    importance, difficulty, target_minutes, sort_order
  ) values (
    v_plan_id, v_user_id, 'Administração Financeira e Orçamentária', 'AFO', '#b6574f', '#fae8e6',
    3, 5, 90, 3
  ) returning id into v_budget_id;

  insert into public.plan_subjects (
    plan_id, user_id, name, short_name, color, soft_color,
    importance, difficulty, target_minutes, sort_order
  ) values (
    v_plan_id, v_user_id, 'Tecnologia da Informação', 'Tecnologia', '#35729a', '#e7f1f7',
    3, 3, 80, 4
  ) returning id into v_technology_id;

  insert into public.plan_topics (subject_id, plan_id, user_id, name, status, sort_order)
  values (v_constitutional_id, v_plan_id, v_user_id, 'Controle de constitucionalidade', 'in_progress', 0)
  returning id into v_constitutional_topic_id;

  insert into public.plan_topics (subject_id, plan_id, user_id, name, status, sort_order)
  values (v_administrative_id, v_plan_id, v_user_id, 'Atos administrativos', 'in_progress', 0)
  returning id into v_administrative_topic_id;

  insert into public.plan_topics (subject_id, plan_id, user_id, name, status, sort_order)
  values (v_portuguese_id, v_plan_id, v_user_id, 'Sintaxe da oração', 'completed', 0)
  returning id into v_portuguese_topic_id;

  insert into public.plan_topics (subject_id, plan_id, user_id, name, status, sort_order)
  values (v_budget_id, v_plan_id, v_user_id, 'Créditos adicionais', 'in_progress', 0)
  returning id into v_budget_topic_id;

  insert into public.plan_topics (subject_id, plan_id, user_id, name, status, sort_order)
  values (v_technology_id, v_plan_id, v_user_id, 'Segurança da informação', 'not_started', 0)
  returning id into v_technology_topic_id;

  insert into public.plan_topics (subject_id, plan_id, user_id, name, status, sort_order)
  values
    (v_constitutional_id, v_plan_id, v_user_id, 'Direitos fundamentais', 'completed', 1),
    (v_constitutional_id, v_plan_id, v_user_id, 'Organização do Estado', 'completed', 2),
    (v_administrative_id, v_plan_id, v_user_id, 'Poderes administrativos', 'completed', 1),
    (v_portuguese_id, v_plan_id, v_user_id, 'Concordância nominal', 'completed', 1),
    (v_budget_id, v_plan_id, v_user_id, 'Princípios orçamentários', 'completed', 1),
    (v_technology_id, v_plan_id, v_user_id, 'Redes de computadores', 'completed', 1);

  insert into public.study_tasks (
    plan_id, user_id, subject_id, topic_id, task_type,
    scheduled_for, planned_seconds, status, planning_version_id
  ) values
    (v_plan_id, v_user_id, v_constitutional_id, v_constitutional_topic_id, 'theory',
      v_now, 3000, 'pending', v_version_id),
    (v_plan_id, v_user_id, v_administrative_id, v_administrative_topic_id, 'questions',
      v_now + interval '1 hour', 2100, 'pending', v_version_id),
    (v_plan_id, v_user_id, v_portuguese_id, v_portuguese_topic_id, 'review',
      v_now - interval '1 hour', 1500, 'completed', v_version_id);

  insert into public.review_occurrences (
    plan_id, user_id, subject_id, topic_id, step, due_at, status
  ) values
    (v_plan_id, v_user_id, v_budget_id, v_budget_topic_id, 2, v_now - interval '1 day', 'pending'),
    (v_plan_id, v_user_id, v_portuguese_id, v_portuguese_topic_id, 3, v_now, 'pending'),
    (v_plan_id, v_user_id, v_technology_id, v_technology_topic_id, 2, v_now + interval '1 day', 'pending');

  insert into public.study_sessions (
    plan_id, user_id, subject_id, topic_id, activity_type, source, status,
    questions_total, questions_correct, duration_seconds, started_at, ended_at
  ) values
    (v_plan_id, v_user_id, v_constitutional_id, null, 'theory', 'timer', 'completed',
      null, null, 3120, v_now - interval '3 hours', v_now - interval '128 minutes'),
    (v_plan_id, v_user_id, v_portuguese_id, v_portuguese_topic_id, 'review', 'timer', 'completed',
      null, null, 1680, v_now - interval '2 hours', v_now - interval '92 minutes'),
    (v_plan_id, v_user_id, v_administrative_id, null, 'questions', 'timer', 'completed',
      32, 25, 3840, date_trunc('day', v_now - interval '1 day') + interval '10 hours',
      date_trunc('day', v_now - interval '1 day') + interval '11 hours 4 minutes'),
    (v_plan_id, v_user_id, v_technology_id, null, 'theory', 'manual', 'completed',
      null, null, 2460, date_trunc('day', v_now - interval '1 day') + interval '15 hours',
      date_trunc('day', v_now - interval '1 day') + interval '15 hours 41 minutes'),
    (v_plan_id, v_user_id, v_budget_id, null, 'questions', 'timer', 'completed',
      40, 31, 4200, date_trunc('day', v_now - interval '2 days') + interval '9 hours',
      date_trunc('day', v_now - interval '2 days') + interval '10 hours 10 minutes'),
    (v_plan_id, v_user_id, v_constitutional_id, null, 'theory', 'timer', 'completed',
      null, null, 3300, date_trunc('day', v_now - interval '3 days') + interval '14 hours',
      date_trunc('day', v_now - interval '3 days') + interval '14 hours 55 minutes');

  return v_plan_id;
end;
$$;

revoke all on function public.bootstrap_atlas_starter() from public, anon;
grant execute on function public.bootstrap_atlas_starter() to authenticated;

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

  return v_session_id;
end;
$$;

revoke all on function public.record_task_session(bigint, integer) from public, anon;
grant execute on function public.record_task_session(bigint, integer) to authenticated;

create or replace function public.complete_review_occurrence(
  p_review_id bigint,
  p_rating text default 'normal'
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
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_rating not in ('difficult', 'normal', 'easy') then
    raise exception 'Invalid recall rating' using errcode = '22023';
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

  update public.review_occurrences
     set status = 'completed',
         recall_rating = p_rating,
         completed_at = clock_timestamp()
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
    clock_timestamp() + make_interval(days => v_next_days),
    'pending'
  )
  returning id into v_next_id;

  return v_next_id;
end;
$$;

revoke all on function public.complete_review_occurrence(bigint, text) from public, anon;
grant execute on function public.complete_review_occurrence(bigint, text) to authenticated;

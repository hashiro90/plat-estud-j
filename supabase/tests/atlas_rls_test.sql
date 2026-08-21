begin;

select plan(97);

select is(
  (
    select count(*)::integer
    from pg_class
    where relnamespace = 'public'::regnamespace
      and relname = any (array[
        'profiles', 'study_plans', 'plan_subjects', 'plan_topics',
        'availability_slots', 'review_profiles', 'planning_versions',
        'study_tasks', 'study_sessions', 'study_session_segments',
        'review_occurrences', 'weekly_goals'
      ])
      and relrowsecurity
  ),
  12,
  'RLS is enabled on every public application table'
);

select is(
  (
    select count(*)::integer
    from pg_policies
    where schemaname = 'public'
      and tablename = any (array[
        'profiles', 'study_plans', 'plan_subjects', 'plan_topics',
        'availability_slots', 'review_profiles', 'planning_versions',
        'study_tasks', 'study_sessions', 'study_session_segments',
        'review_occurrences', 'weekly_goals'
      ])
  ),
  48,
  'Each application table has explicit CRUD policies'
);

select is(
  (
    select count(*)::integer
    from information_schema.role_table_grants
    where grantee = 'anon'
      and table_schema = 'public'
      and table_name = any (array[
        'profiles', 'study_plans', 'plan_subjects', 'plan_topics',
        'availability_slots', 'review_profiles', 'planning_versions',
        'study_tasks', 'study_sessions', 'study_session_segments',
        'review_occurrences', 'weekly_goals'
      ])
  ),
  0,
  'Anonymous users have no application table grants'
);

select ok(
  to_regprocedure('public.bootstrap_atlas_starter()') is null,
  'The automatic demo bootstrap no longer exists'
);

select ok(
  to_regclass('public.study_tasks_review_occurrence_plan_user_fk_idx') is not null,
  'The composite review-task integrity foreign key has a covering index'
);

select ok(
  has_function_privilege('authenticated', 'public.reorder_study_week(bigint,date,jsonb)', 'EXECUTE'),
  'Authenticated users can call the atomic week reorder RPC'
);

select ok(
  not has_function_privilege('anon', 'public.reorder_study_week(bigint,date,jsonb)', 'EXECUTE'),
  'Anonymous users cannot call the week reorder RPC'
);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated', 'authenticated', 'atlas-owner-a@example.test', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222222',
    'authenticated', 'authenticated', 'atlas-owner-b@example.test', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  );

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

select lives_ok(
  $$
    select public.create_study_plan(
      'Plano A', 'competition', null::date, 300, 'weekly',
      array[0,60,60,60,60,60,120], array[1,7,30]
    )
  $$,
  'Owner A can create a real study plan'
);

select is((select count(*)::integer from public.study_plans), 1, 'The first plan is visible to its owner');
select is((select count(*)::integer from public.profiles), 1, 'Plan creation prepares the owner profile');
select is((select count(*)::integer from public.review_profiles), 1, 'Plan creation prepares one review profile');
select is((select sum(available_minutes)::integer from public.availability_slots), 420, 'Plan creation persists the supplied availability');

select lives_ok(
  $$
    select public.create_study_plan(
      'Plano B', 'certification', null::date, 240, 'cycle',
      array[0,30,30,30,30,30,0], array[1,5,20]
    )
  $$,
  'The owner can create a second plan'
);

select is((select count(*)::integer from public.study_plans), 2, 'Both plans are preserved');
select is((select count(*)::integer from public.study_plans where status = 'active'), 1, 'Exactly one plan is active');
select is((select count(*)::integer from public.study_plans where status = 'inactive'), 1, 'The previous plan becomes inactive');

select lives_ok(
  $$ select public.set_active_study_plan((select id from public.study_plans where name = 'Plano A')) $$,
  'The owner can switch plans atomically'
);

select is((select name from public.study_plans where status = 'active'), 'Plano A', 'The requested plan becomes active');

insert into public.plan_subjects (
  plan_id, user_id, name, short_name, color, soft_color,
  importance, difficulty, target_minutes, sort_order
)
select id, user_id, 'Matemática', 'Matemática', '#2f7d63', '#e5f3ed', 5, 4, 1, 0
from public.study_plans
where status = 'active';

insert into public.plan_topics (subject_id, plan_id, user_id, name, status, sort_order)
select id, plan_id, user_id, 'Álgebra', 'in_progress', 0 from public.plan_subjects;

insert into public.plan_topics (subject_id, plan_id, user_id, name, status, sort_order)
select id, plan_id, user_id, 'Geometria', 'not_started', 1 from public.plan_subjects;

select is((select count(*)::integer from public.plan_subjects), 1, 'The owner can add a subject');
select is((select count(*)::integer from public.plan_topics), 2, 'The owner can add topics');

select lives_ok(
  $$
    select public.set_plan_availability(
      (select id from public.study_plans where status = 'active'),
      array[60,60,60,60,60,60,60]
    )
  $$,
  'Availability is replaced atomically'
);

select is(
  (
    select sum(slot.available_minutes)::integer
    from public.availability_slots as slot
    join public.study_plans as plan on plan.id = slot.plan_id and plan.status = 'active'
  ),
  420,
  'The new availability is authoritative for the active plan'
);

select lives_ok(
  $$ select public.generate_study_week((select id from public.study_plans where status = 'active'), null) $$,
  'The deterministic planner generates a week'
);

select ok((select count(*) from public.study_tasks where status = 'pending') > 0, 'Generation creates pending study blocks');
select ok((select ceil(sum(planned_seconds) / 60.0) from public.study_tasks) <= 300, 'Generated blocks do not exceed the weekly goal');
select is(
  (
    select count(*)::integer
      from public.study_tasks
     where private.atlas_local_date(scheduled_for, 'America/Sao_Paulo')
       < private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo')
  ),
  0,
  'Current-week generation never creates a task in the past'
);
select ok(
  (select count(distinct topic_id) from public.study_tasks where topic_id is not null) > 1,
  'Generation rotates through active topics instead of repeating only the first one'
);
select is((select count(*)::integer from public.planning_versions), 1, 'Generation creates an auditable version');

create temporary table locked_task_snapshot as
select id, scheduled_for
from public.study_tasks
where status = 'pending'
order by id
limit 1;

update public.study_tasks
set locked = true
where id = (select id from locked_task_snapshot);

select lives_ok(
  $$ select public.generate_study_week((select id from public.study_plans where status = 'active'), null) $$,
  'Regeneration succeeds with a protected task'
);

select is(
  (
    select count(*)::integer
    from public.study_tasks as task
    join locked_task_snapshot as snapshot
      on snapshot.id = task.id
     and snapshot.scheduled_for = task.scheduled_for
    where task.locked
  ),
  1,
  'Regeneration preserves the protected task and its schedule'
);

select is((select count(*)::integer from public.planning_versions), 2, 'Regeneration creates a second planning version');

create temporary table week_reorder_expected as
select
  task.id,
  (row_number() over (order by task.scheduled_for desc, task.id desc) - 1)::integer as position
from public.study_tasks as task
where task.plan_id = (select id from public.study_plans where status = 'active')
  and task.status = 'pending'
  and private.atlas_local_date(task.scheduled_for, 'America/Sao_Paulo') between
    private.atlas_week_start(
      private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
      1::smallint
    )
    and private.atlas_week_start(
      private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
      1::smallint
    ) + 6;

select is(
  public.reorder_study_week(
    (select id from public.study_plans where status = 'active'),
    private.atlas_week_start(
      private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
      1::smallint
    ),
    (
      select jsonb_agg(
        jsonb_build_object(
          'task_id', expected.id,
          'scheduled_date', (
            private.atlas_week_start(
              private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
              1::smallint
            ) + 6
          )::text,
          'position', expected.position
        )
        order by expected.position
      )
      from week_reorder_expected as expected
    )
  ),
  (select count(*)::integer from week_reorder_expected),
  'Week reorder updates every pending card in one transaction'
);

select is(
  (
    select count(*)::integer
      from public.study_tasks as task
     where task.id in (select id from week_reorder_expected)
       and private.atlas_local_date(task.scheduled_for, 'America/Sao_Paulo') =
         private.atlas_week_start(
           private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
           1::smallint
         ) + 6
  ),
  (select count(*)::integer from week_reorder_expected),
  'Cards can move together to another day in the open week'
);

select is(
  (
    select array_agg(task.id order by task.scheduled_for, task.id)
      from public.study_tasks as task
     where task.id in (select id from week_reorder_expected)
  ),
  (select array_agg(expected.id order by expected.position) from week_reorder_expected as expected),
  'Persisted timestamps retain the submitted card order'
);

select throws_ok(
  $$
    select public.reorder_study_week(
      (select id from public.study_plans where status = 'active'),
      private.atlas_week_start(
        private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
        1::smallint
      ),
      '[]'::jsonb
    )
  $$,
  '40001', null,
  'Week reorder rejects a stale or incomplete card set'
);

select lives_ok(
  $$
    select public.record_manual_session(
      (select id from public.study_plans where status = 'active'),
      (select id from public.plan_subjects limit 1),
      (select id from public.plan_topics where name = 'Álgebra'),
      'theory', 30, clock_timestamp() - interval '1 hour',
      'Sessão de teste', 10, null, null, true
    )
  $$,
  'A manual study session is recorded atomically'
);

select is((select count(*)::integer from public.study_sessions where source = 'manual'), 1, 'The manual session is persisted');
select is((select count(*)::integer from public.review_occurrences where status = 'pending' and step = 1), 1, 'A manual topic session creates the first review');

insert into public.study_tasks (
  plan_id, user_id, subject_id, topic_id, review_occurrence_id,
  task_type, scheduled_for, planned_seconds, status
)
select plan_id, user_id, subject_id, topic_id, id,
       'review', due_at, 1500, 'pending'
from public.review_occurrences
where status = 'pending' and step = 1;

select lives_ok(
  $$
    select public.complete_review_occurrence_v2(
      (select id from public.review_occurrences where status = 'pending' limit 1),
      'normal', 600
    )
  $$,
  'A review can be completed with recall rating and duration'
);

select is((select count(*)::integer from public.review_occurrences where status = 'completed'), 1, 'The completed review is retained');
select is((select count(*)::integer from public.study_sessions where activity_type = 'review'), 1, 'Completing a review records a review session');
select is((select count(*)::integer from public.review_occurrences where status = 'pending' and step = 2), 1, 'Completing a review creates exactly one next step');
select is((select count(*)::integer from public.study_tasks where task_type = 'review' and status = 'completed'), 1, 'Completing a review also completes its planned task');

insert into public.study_tasks (
  plan_id, user_id, subject_id, topic_id, review_occurrence_id,
  task_type, scheduled_for, planned_seconds, status
)
select plan_id, user_id, subject_id, topic_id, id,
       'review', due_at, 1500, 'pending'
from public.review_occurrences
where status = 'pending' and step = 2;

select lives_ok(
  $$
    select public.reschedule_review_occurrence(
      (select id from public.review_occurrences where status = 'pending' limit 1),
      clock_timestamp() + interval '2 days'
    )
  $$,
  'A pending review can be explicitly rescheduled'
);

select is((select count(*)::integer from public.review_occurrences where status = 'rescheduled'), 1, 'The previous occurrence records the reschedule decision');
select is((select count(*)::integer from public.review_occurrences where status = 'pending'), 1, 'Rescheduling leaves one pending occurrence in the chain');
select is((select count(*)::integer from public.study_tasks where task_type = 'review' and status = 'skipped'), 1, 'Rescheduling also retires the previous planned review task');

insert into public.study_tasks (
  plan_id, user_id, subject_id, topic_id, review_occurrence_id,
  task_type, scheduled_for, planned_seconds, status
)
select plan_id, user_id, subject_id, topic_id, id,
       'review', due_at, 1500, 'pending'
from public.review_occurrences
where status = 'pending';

select lives_ok(
  $$ select public.skip_review_occurrence((select id from public.review_occurrences where status = 'pending' limit 1)) $$,
  'A pending review can be explicitly skipped'
);

select is((select count(*)::integer from public.review_occurrences where status = 'pending'), 0, 'Skipping does not generate another review');
select is((select count(*)::integer from public.study_tasks where task_type = 'review' and status = 'skipped'), 2, 'Skipping also retires its planned review task');

select lives_ok(
  $$
    select public.record_task_session_v2(
      (select id from public.study_tasks where status = 'pending' order by scheduled_for limit 1),
      1500,
      'Leitura concluída com exercícios',
      12,
      10,
      8,
      false
    )
  $$,
  'A detailed timed task completion is atomic'
);

select is((select count(*)::integer from public.study_sessions where task_id is not null), 1, 'Timed completion creates one linked session');
select is((select notes from public.study_sessions where task_id is not null), 'Leitura concluída com exercícios', 'Timed completion persists notes');
select is((select pages_read from public.study_sessions where task_id is not null), 12, 'Timed completion persists pages');
select is((select questions_total from public.study_sessions where task_id is not null), 10, 'Timed completion persists question totals');
select is((select questions_correct from public.study_sessions where task_id is not null), 8, 'Timed completion persists correct answers');
select is((select count(*)::integer from public.review_occurrences where source_session_id = (select id from public.study_sessions where task_id is not null)), 0, 'Timed completion respects review opt-out');

select throws_ok(
  $$
    select public.record_task_session_v2(
      (select task_id from public.study_sessions where task_id is not null limit 1),
      1500
    )
  $$,
  'P0002', null,
  'A completed task cannot create a duplicate timed session'
);

select lives_ok(
  $$
    select public.start_task_timer(
      (select id from public.study_tasks where status = 'pending' and review_occurrence_id is null order by scheduled_for limit 1)
    )
  $$,
  'A task timer starts with a server-side session'
);

select is((select count(*)::integer from public.study_sessions where status = 'running'), 1, 'Only one running session exists');
select is((select count(*)::integer from public.study_session_segments where ended_at is null), 1, 'Starting creates one open active segment');

select throws_ok(
  $$
    select public.reorder_study_week(
      (select id from public.study_plans where status = 'active'),
      private.atlas_week_start(
        private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
        1::smallint
      ),
      '[]'::jsonb
    )
  $$,
  '55000', null,
  'Week reorder is paused while a focus timer is open'
);

select throws_ok(
  $$
    select public.start_task_timer(
      (select task_id from public.study_sessions where status = 'running' limit 1)
    )
  $$,
  '23505', null,
  'A second timer is rejected for the same user'
);

select lives_ok(
  $$ select public.pause_task_timer((select id from public.study_sessions where status = 'running' limit 1)) $$,
  'The active timer can be paused'
);

select is((select count(*)::integer from public.study_sessions where status = 'paused'), 1, 'Pausing persists session state');
select is((select count(*)::integer from public.study_session_segments where ended_at is null), 0, 'Pausing closes the active segment');

select lives_ok(
  $$ select public.resume_task_timer((select id from public.study_sessions where status = 'paused' limit 1)) $$,
  'The paused timer can be resumed'
);

select is((select count(*)::integer from public.study_sessions where status = 'running'), 1, 'Resuming persists running state');

update public.study_sessions
   set started_at = clock_timestamp() - interval '5 minutes'
 where status = 'running';
update public.study_session_segments
   set started_at = clock_timestamp() - interval '5 minutes'
 where ended_at is null;

select lives_ok(
  $$
    select public.complete_active_timer_v2(
      (select id from public.study_sessions where status = 'running' limit 1),
      'Sessão segmentada', null, null, null, false
    )
  $$,
  'Completing a server timer is atomic'
);

select ok((select duration_seconds >= 300 from public.study_sessions where notes = 'Sessão segmentada'), 'Completed duration is calculated from active segments');
select is((select count(*)::integer from public.study_sessions where status in ('running', 'paused')), 0, 'Completing leaves no active timer');

select lives_ok(
  $$ select * from public.list_study_history(p_days => 30, p_limit => 26) $$,
  'History can be listed through the stable server query'
);

select is((select count(*)::integer from public.list_study_history(p_days => 30, p_limit => 1)), 1, 'History respects its requested page size');
select is((select count(*)::integer from public.list_study_history(p_days => 30, p_plan_id => (select id from public.study_plans where name = 'Plano B'))), 0, 'History can filter by plan');

select is(
  (
    with first_row as (
      select session_id, started_at
        from public.list_study_history(p_days => 30, p_limit => 1)
    )
    select count(*)::integer
      from public.list_study_history(
        p_days => 30,
        p_cursor_started_at => (select started_at from first_row),
        p_cursor_id => (select session_id from first_row),
        p_limit => 26
      )
     where session_id = (select session_id from first_row)
  ),
  0,
  'History cursor never repeats the boundary row'
);

select throws_ok(
  $$ select * from public.list_study_history(p_days => 365) $$,
  '22023', null,
  'History rejects unsupported periods'
);

select lives_ok(
  $$ select public.archive_study_plan((select id from public.study_plans where name = 'Plano A')) $$,
  'The active plan can be archived without deleting history'
);

select is((select name from public.study_plans where status = 'active'), 'Plano B', 'Archiving activates the latest available plan');

select lives_ok(
  $$ select public.restore_study_plan((select id from public.study_plans where name = 'Plano A')) $$,
  'An archived plan can be restored'
);

select is((select name from public.study_plans where status = 'active'), 'Plano A', 'Restoring also activates the plan');

select throws_ok(
  $$ update public.review_profiles set interval_days = array[7,1] $$,
  '23514', null,
  'Review intervals must be positive and strictly increasing'
);

select lives_ok(
  $$ select public.archive_plan_subject((select id from public.plan_subjects limit 1)) $$,
  'A subject and its topics can be archived atomically'
);

select is(
  (
    (select count(*) from public.plan_subjects where archived_at is not null)
    + (select count(*) from public.plan_topics where archived_at is not null)
  )::integer,
  3,
  'Atomic subject archival includes every active topic'
);

select lives_ok(
  $$ select public.restore_plan_subject((select id from public.plan_subjects limit 1)) $$,
  'An archived subject can be restored atomically'
);

select is(
  (
    (select count(*) from public.plan_subjects where archived_at is not null)
    + (select count(*) from public.plan_topics where archived_at is not null)
  )::integer,
  0,
  'Restoring a subject also restores topics archived in the same operation'
);

update public.plan_topics
set archived_at = clock_timestamp()
where name = 'Geometria';

select lives_ok(
  $$ select public.restore_plan_topic((select id from public.plan_topics where name = 'Geometria')) $$,
  'An individually archived topic can be restored'
);

select is(
  (select count(*)::integer from public.plan_topics where name = 'Geometria' and archived_at is null),
  1,
  'The restored topic becomes active again'
);

insert into public.plan_subjects (
  plan_id, user_id, name, short_name, color, soft_color,
  importance, difficulty, target_minutes, sort_order
)
select id, user_id, cycle_subject.name, cycle_subject.name, cycle_subject.color, '#eef2f6',
       3, 3, 1, cycle_subject.sort_order
from public.study_plans
cross join (values ('Ciclo A', '#35729a', 0), ('Ciclo B', '#6c5aa7', 1))
  as cycle_subject(name, color, sort_order)
where study_plans.name = 'Plano B';

select lives_ok(
  $$
    select public.generate_study_week(
      (select id from public.study_plans where name = 'Plano B'),
      private.atlas_week_start(
        private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
        1::smallint
      ) + 7
    )
  $$,
  'Cycle mode generates a future week'
);

select is(
  (
    select (array_agg(subject.name order by task.scheduled_for, task.id))[1:4]
      from public.study_tasks as task
      join public.plan_subjects as subject on subject.id = task.subject_id
     where task.plan_id = (select id from public.study_plans where name = 'Plano B')
  ),
  array['Ciclo A', 'Ciclo B', 'Ciclo A', 'Ciclo B'],
  'Cycle mode follows the configured subject order repeatedly'
);

create temporary table owner_a_plan_snapshot as
select id from public.study_plans where name = 'Plano A';

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

select lives_ok(
  $$
    select public.create_study_plan(
      'Plano do B', 'other', null::date, 120, 'weekly',
      array[0,30,30,30,30,0,0], array[1,7,30]
    )
  $$,
  'Owner B can create an isolated workspace'
);

select is((select count(*)::integer from public.study_plans), 1, 'Owner B sees only its own plan');
select is((select count(*)::integer from public.list_study_history()), 0, 'Owner B cannot list owner A history');

select throws_ok(
  $$
    select public.reorder_study_week(
      (select id from owner_a_plan_snapshot),
      private.atlas_week_start(
        private.atlas_local_date(clock_timestamp(), 'America/Sao_Paulo'),
        1::smallint
      ),
      '[]'::jsonb
    )
  $$,
  'P0002', null,
  'Owner B cannot reorder cards from owner A plan'
);

select throws_ok(
  $$
    insert into public.study_plans (user_id, name)
    values ('11111111-1111-4111-8111-111111111111', 'Foreign plan')
  $$,
  '42501', null,
  'Owner B cannot insert a plan for owner A'
);

select throws_ok(
  $$
    update public.study_plans
       set user_id = '11111111-1111-4111-8111-111111111111'
     where user_id = '22222222-2222-4222-8222-222222222222'
  $$,
  '42501', null,
  'An owner cannot transfer ownership'
);

select is((select count(*)::integer from public.study_plans), 1, 'Cross-user rows remain invisible after mutation attempts');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok(
  $$ select count(*) from public.study_plans $$,
  '42501', null,
  'Anonymous users cannot read private study plans'
);

select * from finish();
rollback;

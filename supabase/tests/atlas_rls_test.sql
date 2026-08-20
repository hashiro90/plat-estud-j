begin;

select plan(18);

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
  'Each application table has explicit select, insert, update, and delete policies'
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

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
) values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'atlas-owner-a@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'atlas-owner-b@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  );

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

select lives_ok(
  $$ select public.bootstrap_atlas_starter() $$,
  'Owner A can bootstrap an isolated starter workspace'
);

select is(
  (select count(*)::integer from public.study_plans),
  1,
  'Owner A sees one own plan'
);

select lives_ok(
  $$ select public.bootstrap_atlas_starter() $$,
  'Bootstrapping is idempotent'
);

select is(
  (select count(*)::integer from public.study_plans),
  1,
  'Idempotent bootstrap does not duplicate the active plan'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

select lives_ok(
  $$ select public.bootstrap_atlas_starter() $$,
  'Owner B can bootstrap a separate workspace'
);

select is(
  (select count(*)::integer from public.study_plans),
  1,
  'Owner B cannot read owner A data'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

select throws_ok(
  $$
    insert into public.study_plans (user_id, name)
    values ('22222222-2222-4222-8222-222222222222', 'Foreign plan')
  $$,
  '42501',
  null,
  'Owner A cannot insert a plan for owner B'
);

select throws_ok(
  $$
    update public.study_plans
       set user_id = '22222222-2222-4222-8222-222222222222'
     where user_id = '11111111-1111-4111-8111-111111111111'
  $$,
  '42501',
  null,
  'An owner cannot transfer a row to another user'
);

select lives_ok(
  $$
    select public.record_task_session(
      (select id from public.study_tasks where status = 'pending' order by scheduled_for limit 1),
      1500
    )
  $$,
  'Completing a timed task is atomic and allowed for its owner'
);

select is(
  (select count(*)::integer from public.study_sessions where task_id is not null),
  1,
  'Completing a task creates exactly one linked session'
);

select lives_ok(
  $$
    select public.complete_review_occurrence(
      (select id from public.review_occurrences where status = 'pending' and step = 2 order by due_at limit 1),
      'normal'
    )
  $$,
  'Completing a review atomically schedules its next occurrence'
);

select is(
  (
    select count(*)::integer
    from public.review_occurrences
    where status = 'pending'
  ),
  3,
  'A completed review is replaced by one next pending occurrence'
);

select lives_ok(
  $$ select public.reorganize_study_week() $$,
  'Replanning runs as one authorized database transaction'
);

select is(
  (select count(*)::integer from public.planning_versions),
  2,
  'Replanning creates one auditable planning version'
);

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok(
  $$ select count(*) from public.study_plans $$,
  '42501',
  null,
  'Anonymous users cannot read private study plans'
);

select * from finish();
rollback;

-- Cover every foreign key in its declared column order. These indexes keep
-- cascades and parent-row updates predictable as a user's study history grows.

create index plan_subjects_plan_user_fk_idx
  on public.plan_subjects (plan_id, user_id);

create index plan_topics_subject_plan_user_fk_idx
  on public.plan_topics (subject_id, plan_id, user_id);

create index planning_versions_plan_user_fk_idx
  on public.planning_versions (plan_id, user_id);

create index study_tasks_plan_user_fk_idx
  on public.study_tasks (plan_id, user_id);

create index study_tasks_subject_plan_user_fk_idx
  on public.study_tasks (subject_id, plan_id, user_id);

create index study_tasks_topic_subject_plan_user_fk_idx
  on public.study_tasks (topic_id, subject_id, plan_id, user_id)
  where topic_id is not null;

create index study_tasks_version_plan_user_fk_idx
  on public.study_tasks (planning_version_id, plan_id, user_id)
  where planning_version_id is not null;

create index study_sessions_plan_user_fk_idx
  on public.study_sessions (plan_id, user_id);

create index study_sessions_subject_plan_user_fk_idx
  on public.study_sessions (subject_id, plan_id, user_id);

create index study_sessions_topic_subject_plan_user_fk_idx
  on public.study_sessions (topic_id, subject_id, plan_id, user_id)
  where topic_id is not null;

create index study_sessions_task_plan_user_fk_idx
  on public.study_sessions (task_id, plan_id, user_id)
  where task_id is not null;

create index study_session_segments_session_user_fk_idx
  on public.study_session_segments (session_id, user_id);

create index review_occurrences_plan_user_fk_idx
  on public.review_occurrences (plan_id, user_id);

create index review_occurrences_subject_plan_user_fk_idx
  on public.review_occurrences (subject_id, plan_id, user_id);

create index review_occurrences_topic_subject_plan_user_fk_idx
  on public.review_occurrences (topic_id, subject_id, plan_id, user_id)
  where topic_id is not null;

create index review_occurrences_source_session_fk_idx
  on public.review_occurrences (source_session_id, plan_id, user_id)
  where source_session_id is not null;

create index review_occurrences_completed_session_fk_idx
  on public.review_occurrences (completed_session_id, plan_id, user_id)
  where completed_session_id is not null;

create index weekly_goals_plan_user_fk_idx
  on public.weekly_goals (plan_id, user_id);

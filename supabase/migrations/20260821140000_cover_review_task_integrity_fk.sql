create index if not exists study_tasks_review_occurrence_plan_user_fk_idx
  on public.study_tasks (review_occurrence_id, plan_id, user_id);

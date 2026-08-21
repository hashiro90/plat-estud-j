-- Tighten cross-tenant references and make logical subject archival atomic.

create or replace function private.atlas_valid_review_intervals(p_intervals integer[])
returns boolean
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  v_index integer;
begin
  if p_intervals is null
     or cardinality(p_intervals) not between 1 and 20
     or array_position(p_intervals, null) is not null then
    return false;
  end if;

  for v_index in 1..cardinality(p_intervals) loop
    if p_intervals[v_index] < 1
       or p_intervals[v_index] > 3650
       or (v_index > 1 and p_intervals[v_index] <= p_intervals[v_index - 1]) then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

revoke all on function private.atlas_valid_review_intervals(integer[])
  from public, anon, authenticated;
grant execute on function private.atlas_valid_review_intervals(integer[])
  to authenticated;

alter table public.review_profiles
  add constraint review_profiles_intervals_values_check
  check (private.atlas_valid_review_intervals(interval_days));

alter table public.review_occurrences
  add constraint review_occurrences_id_plan_user_key
  unique (id, plan_id, user_id);

alter table public.study_tasks
  drop constraint study_tasks_review_occurrence_id_fkey;

alter table public.study_tasks
  add constraint study_tasks_review_occurrence_plan_user_fk
  foreign key (review_occurrence_id, plan_id, user_id)
  references public.review_occurrences (id, plan_id, user_id)
  on delete set null (review_occurrence_id);

create or replace function public.archive_plan_subject(p_subject_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_archived_at timestamptz := clock_timestamp();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform 1
    from public.plan_subjects
   where id = p_subject_id
     and user_id = v_user_id
     and archived_at is null
   for update;

  if not found then
    raise exception 'Subject not found' using errcode = 'P0002';
  end if;

  update public.plan_subjects
     set archived_at = v_archived_at
   where id = p_subject_id
     and user_id = v_user_id;

  update public.plan_topics
     set archived_at = v_archived_at
   where subject_id = p_subject_id
     and user_id = v_user_id
     and archived_at is null;

  return p_subject_id;
end;
$$;

revoke all on function public.archive_plan_subject(bigint) from public, anon;
grant execute on function public.archive_plan_subject(bigint) to authenticated;

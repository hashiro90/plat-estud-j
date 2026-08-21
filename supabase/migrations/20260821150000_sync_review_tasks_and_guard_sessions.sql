create or replace function private.atlas_guard_task_session_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
  v_review_occurrence_id bigint;
begin
  if new.task_id is null then
    return new;
  end if;

  select status, review_occurrence_id
    into v_status, v_review_occurrence_id
    from public.study_tasks
   where id = new.task_id
     and user_id = new.user_id
   for update;

  if not found or v_status <> 'pending' then
    raise exception 'Task is not pending' using errcode = 'P0002';
  end if;

  if v_review_occurrence_id is not null then
    raise exception 'Complete review from review queue' using errcode = '22023';
  end if;

  return new;
end;
$$;

revoke all on function private.atlas_guard_task_session_insert()
  from public, anon, authenticated;

drop trigger if exists study_sessions_guard_task_insert on public.study_sessions;
create trigger study_sessions_guard_task_insert
before insert on public.study_sessions
for each row execute function private.atlas_guard_task_session_insert();

create or replace function private.atlas_sync_review_task()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_duration_seconds integer;
begin
  if old.status = new.status or old.status <> 'pending' then
    return new;
  end if;

  if new.status = 'completed' then
    select duration_seconds
      into v_duration_seconds
      from public.study_sessions
     where id = new.completed_session_id
       and user_id = new.user_id;

    update public.study_tasks
       set status = 'completed',
           completed_seconds = least(86400, greatest(completed_seconds, coalesce(v_duration_seconds, planned_seconds))),
           completed_at = coalesce(new.completed_at, clock_timestamp())
     where review_occurrence_id = new.id
       and user_id = new.user_id
       and status = 'pending';
  elsif new.status in ('skipped', 'rescheduled') then
    update public.study_tasks
       set status = 'skipped',
           completed_at = null
     where review_occurrence_id = new.id
       and user_id = new.user_id
       and status = 'pending';
  end if;

  return new;
end;
$$;

revoke all on function private.atlas_sync_review_task()
  from public, anon, authenticated;

drop trigger if exists review_occurrences_sync_task on public.review_occurrences;
create trigger review_occurrences_sync_task
after update of status on public.review_occurrences
for each row execute function private.atlas_sync_review_task();

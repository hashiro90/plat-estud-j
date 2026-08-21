create or replace function public.restore_plan_subject(p_subject_id bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_archived_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select archived_at
    into v_archived_at
    from public.plan_subjects
   where id = p_subject_id
     and user_id = v_user_id
     and archived_at is not null
   for update;

  if not found then
    raise exception 'Archived subject not found' using errcode = 'P0002';
  end if;

  update public.plan_subjects
     set archived_at = null
   where id = p_subject_id
     and user_id = v_user_id;

  update public.plan_topics
     set archived_at = null
   where subject_id = p_subject_id
     and user_id = v_user_id
     and archived_at = v_archived_at;

  return p_subject_id;
end;
$$;

revoke all on function public.restore_plan_subject(bigint) from public, anon;
grant execute on function public.restore_plan_subject(bigint) to authenticated;

create or replace function public.restore_plan_topic(p_topic_id bigint)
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
    from public.plan_topics as topic
    join public.plan_subjects as subject
      on subject.id = topic.subject_id
     and subject.user_id = topic.user_id
   where topic.id = p_topic_id
     and topic.user_id = v_user_id
     and topic.archived_at is not null
     and subject.archived_at is null
   for update of topic;

  if not found then
    raise exception 'Archived topic not found' using errcode = 'P0002';
  end if;

  update public.plan_topics
     set archived_at = null
   where id = p_topic_id
     and user_id = v_user_id;

  return p_topic_id;
end;
$$;

revoke all on function public.restore_plan_topic(bigint) from public, anon;
grant execute on function public.restore_plan_topic(bigint) to authenticated;

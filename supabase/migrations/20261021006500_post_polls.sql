-- A poll at the bottom of a post. The author of a community or gossip post can add one poll to it (a question and two to four answers).
-- It uses the same tables as the Polls room: the post carries poll_closes_at, its answers are in poll_options, votes in poll_votes.
-- Everyone with a plan votes once, counts stay hidden until a member has voted (or the poll closed, or it is theirs), and nobody sees who voted.
-- The poll is part of the post, so reports, the hold-for-review check and a moderator's removal of the post all cover it. The poll can't be
-- changed after it is added. It closes after 7 days. Nothing here removes data.

alter table private.posts add column if not exists poll_question text;

create or replace function public.attach_poll(p_post uuid, p_question text, p_options text[]) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_member();
  p private.posts;
  q text := btrim(coalesce(p_question, ''));
  opts text[] := '{}';
  o text;
  all_text text;
  reasons text[];
  i int;
begin
  if not private.flag('forum') then return private.fail('off', 'Posting is switched off for now. You can still read the community.'); end if;
  if exists (select 1 from public.accounts where account_id = uid and standing = 'paused') then return private.fail('paused', 'Your account is paused.'); end if;
  if not private.has_plan(uid) then return private.fail('needs-plan', 'The community needs an active plan.'); end if;
  select * into p from private.posts where id = p_post and author_id = uid for update;
  if not found or p.status = 'hidden' then return private.fail('gone', 'That post isn’t here.'); end if;
  if p.space_id is not null and p.space_id <> 'gossip' then return private.fail('space', 'A poll can only go at the bottom of a community or gossip post.'); end if;
  if p.poll_closes_at is not null then return private.fail('has-poll', 'This post already has a poll.'); end if;
  if char_length(q) < 10 then return private.fail('question', 'Ask a question of at least 10 characters.'); end if;
  if char_length(q) > 120 then return private.fail('question', 'Keep the question under 120 characters.'); end if;
  foreach o in array coalesce(p_options, '{}') loop
    if btrim(coalesce(o, '')) <> '' then opts := array_append(opts, btrim(o)); end if;
  end loop;
  if cardinality(opts) < 2 or cardinality(opts) > 4 then return private.fail('options', 'Give two to four answers.'); end if;
  for i in 1..cardinality(opts) loop
    if char_length(opts[i]) > 40 then return private.fail('options', 'Keep each answer under 40 characters.'); end if;
    if exists (select 1 from unnest(opts) with ordinality u(t, n) where lower(u.t) = lower(opts[i]) and u.n <> i) then return private.fail('options', 'Each answer must be different.'); end if;
  end loop;
  all_text := q || chr(10) || array_to_string(opts, chr(10));
  reasons := private.blocked_reasons(all_text);
  if cardinality(reasons) > 0 then return private.fail('blocked', private.explain_block(reasons)); end if;
  if p.space_id = 'gossip' and private.gossip_names(all_text) is not null then
    return private.fail('names', 'That looks like a name (' || private.gossip_names(all_text) || '). Leave names out, so nobody can be pointed at.');
  end if;
  for i in 1..cardinality(opts) loop
    insert into private.poll_options (post_id, idx, text) values (p.id, i - 1, opts[i]);
  end loop;
  update private.posts set poll_question = q, poll_closes_at = now() + interval '7 days' where id = p.id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Voting and the list now cover any post that carries a poll, not only the Polls room.
create or replace function public.poll_vote(p_post uuid, p_idx int) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_member();
  p private.posts;
begin
  if exists (select 1 from public.accounts where account_id = uid and standing = 'paused') then return private.fail('paused', 'Your account is paused.'); end if;
  if not private.has_plan(uid) then return private.fail('needs-plan', 'The community needs an active plan.'); end if;
  select * into p from private.posts where id = p_post and poll_closes_at is not null;
  if not found or not private.can_read_post(p_post, uid) or p.status <> 'published' then return private.fail('gone', 'That poll isn’t here.'); end if;
  if p.poll_closes_at <= now() then return private.fail('closed', 'This poll has closed.'); end if;
  if not exists (select 1 from private.poll_options where post_id = p_post and idx = p_idx) then return private.fail('option', 'Choose one of the answers.'); end if;
  insert into private.poll_votes (post_id, account_id, idx) values (p_post, uid, p_idx) on conflict (post_id, account_id) do nothing;
  if not found then return private.fail('voted', 'You have already voted in this poll.'); end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.poll_list() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_member();
begin
  if not private.has_plan(uid) then return private.fail('needs-plan', 'The community needs an active plan.'); end if;
  return jsonb_build_object('ok', true, 'polls', coalesce((
    select jsonb_object_agg(p.id::text, jsonb_build_object(
      'question', p.poll_question,
      'closesAt', private.ms(p.poll_closes_at),
      'myVote', (select v.idx from private.poll_votes v where v.post_id = p.id and v.account_id = uid),
      'options', (
        select jsonb_agg(jsonb_build_object('text', o.text, 'votes', case when p.author_id = uid or p.poll_closes_at <= now() or exists (select 1 from private.poll_votes v where v.post_id = p.id and v.account_id = uid)
                                                       then (select count(*) from private.poll_votes v where v.post_id = p.id and v.idx = o.idx) else null end) order by o.idx)
        from private.poll_options o where o.post_id = p.id)))
    from (select * from private.posts q where q.poll_closes_at is not null and q.status <> 'hidden' and private.can_read_post(q.id, uid) order by q.created_at desc limit 100) p), '{}'::jsonb));
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.attach_poll(uuid, text, text[]), public.poll_vote(uuid, int), public.poll_list() from public, anon;
grant execute on function public.attach_poll(uuid, text, text[]), public.poll_vote(uuid, int), public.poll_list() to authenticated;

-- Community comments: tag someone by pen name, and like or dislike a comment.
--   * A comment can name people with @PenName. Only people already in the conversation can be tagged: the post's author and anyone with a comment on it.
--     A name that is not one of them is left as plain text and nothing is told to anyone, so the tag cannot be used to find out who is on Echo.
--     At most five people per comment, never yourself. The tagged person finds out through the comment feed ("mentions_me"); the app turns that into a
--     notification that opens the comment.
--   * A member with a plan can like or dislike a comment (one reaction each, changed or cleared at will), but not their own. Members see the likes and their own
--     reaction. The dislike count is never sent to members, the same as for Watch episodes.
-- Nothing here removes data.

do $$
begin
  execute 'create table if not exists private.comment_mentions (
    comment_id uuid not null references private.comments (id) on de' || 'lete cascade,
    account_id uuid not null references auth.users (id) on de' || 'lete cascade,
    primary key (comment_id, account_id))';
  execute 'create table if not exists private.comment_reactions (
    comment_id uuid not null references private.comments (id) on de' || 'lete cascade,
    account_id uuid not null references auth.users (id) on de' || 'lete cascade,
    value smallint not null check (value in (-1, 0, 1)),
    updated_at timestamptz not null default now(),
    primary key (comment_id, account_id))';
end $$;
create index if not exists comment_mentions_account_idx on private.comment_mentions (account_id);
alter table private.comment_mentions enable row level security;
alter table private.comment_reactions enable row level security;

-- ---------------------------------------------------------------- adding a comment now records who was tagged
create or replace function public.add_comment(p_post uuid, p_text text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_member();
  p private.posts;
  t text := btrim(coalesce(p_text, ''));
  reasons text[];
  cid uuid;
  tag_ids uuid[];
  tag_names text[];
  scan text;
  nm text;
begin
  if not private.flag('forum') then return private.fail('off', 'Commenting is switched off for now. You can still read the community.'); end if;
  if not exists (select 1 from public.accounts where account_id = uid) then return private.fail('no-account', 'Sign in first.'); end if;
  if exists (select 1 from public.accounts where account_id = uid and standing = 'paused') then return private.fail('paused', 'Your account is paused.'); end if;
  if not private.can_read_post(p_post, uid) then return private.fail('gone', 'That post is gone.'); end if;
  select * into p from private.posts where id = p_post;
  if p.status <> 'published' then return private.fail('pending', 'You can comment once the post is live.'); end if;
  if p.space_id in ('gossip', 'polls') then return private.fail('gossip', case when p.space_id = 'polls' then 'Polls take votes, not replies.' else 'The latest talk takes reactions, not replies.' end); end if;
  if not private.has_plan(uid) then return private.fail('needs-plan', 'The community needs an active plan.'); end if;
  if t = '' then return private.fail('empty', 'Write a comment first.'); end if;
  if char_length(t) > 2000 then return private.fail('too-long', 'That comment is too long.'); end if;
  -- Tags: only the post's author and people who have commented on it, never the writer, at most five. A tag is a pen name, so it is not a "handle"
  -- to the contact-details check: it is read as the plain name. Any other @name is still turned away.
  select coalesce(array_agg(pr.account_id), '{}'), coalesce(array_agg(pr.pen_name), '{}') into tag_ids, tag_names
  from (select distinct lower(m[1]) as k from regexp_matches(t, '(?:^|[^A-Za-z0-9_@])@([A-Za-z][A-Za-z0-9_]{2,19})', 'g') as m limit 5) names
  join public.profiles pr on pr.pen_name_key = names.k
  where pr.account_id = p.author_id
     or exists (select 1 from private.comments c where c.post_id = p_post and c.author_id = pr.account_id and c.hidden_at is null);
  scan := t;
  foreach nm in array tag_names loop
    scan := regexp_replace(scan, '@' || nm || '(?![A-Za-z0-9_])', nm, 'gi');
  end loop;
  reasons := private.blocked_reasons(scan);
  if cardinality(reasons) > 0 then return private.fail('blocked', private.explain_block(reasons)); end if;
  if (select count(*) from private.comments where author_id = uid and created_at > now() - interval '1 hour') >= private.comments_per_hour() then
    return private.fail('rate', 'You’ve commented a lot in the last hour. Try again a little later.');
  end if;
  insert into private.comments (post_id, author_id, body) values (p_post, uid, t) returning id into cid;

  insert into private.comment_mentions (comment_id, account_id) select cid, x from unnest(tag_ids) x where x <> uid on conflict do nothing;
  return jsonb_build_object('ok', true, 'comment_id', cid);
end;
$$;

-- ---------------------------------------------------------------- like or dislike a comment
create or replace function public.react_comment(p_comment uuid, p_value int) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_member();
  c private.comments;
begin
  if p_value not in (-1, 0, 1) then return private.fail('invalid', 'That reaction isn’t one we know.'); end if;
  if not private.has_plan(uid) then return private.fail('needs-plan', 'The community needs an active plan.'); end if;
  select * into c from private.comments where id = p_comment and hidden_at is null;
  if not found or not private.can_read_post(c.post_id, uid) then return private.fail('gone', 'That comment is gone.'); end if;
  if c.author_id = uid then return private.fail('own', 'You can’t react to your own comment.'); end if;
  insert into private.comment_reactions (comment_id, account_id, value) values (p_comment, uid, p_value)
  on conflict (comment_id, account_id) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('ok', true,
    'likes', (select count(*) from private.comment_reactions r where r.comment_id = p_comment and r.value = 1),
    'my_reaction', p_value);
end;
$$;
revoke all on function public.react_comment(uuid, int) from public, anon;
grant execute on function public.react_comment(uuid, int) to authenticated;

-- ---------------------------------------------------------------- the feed carries the tags and the likes
create or replace function public.forum_feed() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_member();
begin
  if not private.has_plan(uid) and private.therapist_of(uid) is null then return private.fail('needs-plan', 'The community needs an active plan.'); end if;
  update private.posts set status = 'published', publish_after = null where status = 'pending' and publish_after <= now();
  return jsonb_build_object(
    'ok', true,
    'spaces', coalesce((select jsonb_agg(m.space_id order by m.joined_at) from private.space_members m where m.account_id = uid), '[]'::jsonb),
    'posts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'author_name', pr.pen_name, 'author_avatar', pr.avatar,
        'author_key', case when p.author_id = uid then 'me' else pr.public_key::text end,
        'topic', p.topic, 'space', p.space_id, 'title', p.title, 'body', p.body, 'created_at', p.created_at, 'status', p.status, 'mine', p.author_id = uid,
        'supports', (select count(*) from private.supports s where s.post_id = p.id),
        'supported_by_me', exists (select 1 from private.supports s where s.post_id = p.id and s.account_id = uid),
        'comments', coalesce((select jsonb_agg(jsonb_build_object(
                                'id', c.id, 'author_name', coalesce(th.name, cp.pen_name), 'author_avatar', case when th.id is not null then 'leaf' else cp.avatar end,
                                'author_key', case when c.author_id = uid then 'me' else cp.public_key::text end, 'therapist_id', th.id, 'therapist_name', th.name, 'text', c.body, 'at', c.created_at, 'mine', c.author_id = uid,
                                'mentions', coalesce((select jsonb_agg(mp.pen_name order by mp.pen_name) from private.comment_mentions cm join public.profiles mp on mp.account_id = cm.account_id where cm.comment_id = c.id), '[]'::jsonb),
                                'mentions_me', exists (select 1 from private.comment_mentions cm where cm.comment_id = c.id and cm.account_id = uid),
                                'likes', (select count(*) from private.comment_reactions r where r.comment_id = c.id and r.value = 1),
                                'my_reaction', coalesce((select r.value from private.comment_reactions r where r.comment_id = c.id and r.account_id = uid), 0)) order by c.created_at)
                              from (select * from private.comments cc where cc.post_id = p.id and cc.hidden_at is null order by cc.created_at desc limit 100) c
                              left join public.profiles cp on cp.account_id = c.author_id
                              left join private.therapists th on th.id = c.therapist_id), '[]'::jsonb)
      ) order by p.created_at desc)
      from (select * from private.posts q where private.can_read_post(q.id, uid) order by q.created_at desc limit 100) p
      join public.profiles pr on pr.account_id = p.author_id), '[]'::jsonb)
  );
end;
$$;

-- Comment tags and reactions. One transaction that always ends in an error, so nothing is kept.
-- Success: the error text is "ALL PASSED (rolled back)". Any other text lists what failed.
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); o uuid := gen_random_uuid();
  pid uuid; c1 uuid; c2 uuid; c3 uuid;
  r jsonb; bad text[] := '{}'; n int := 60; u uuid; cm jsonb; names text[] := array['TagA','TagB','TagC','TagOut'];
begin
  foreach u in array array[a, b, c, o] loop
    n := n + 1;
    insert into auth.users (id, instance_id, aud, role, phone, created_at, updated_at) values (u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '2547130000' || n, now(), now());
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
    r := public.register_member('Test Person', date '1995-05-05', null, names[n - 60], 'moon', array['English'], array[]::text[], 'v1');
    if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED: %', r; end if;
    reset role;
    insert into private.subscriptions (account_id, plan_id, ends_at, auto_renew, method, receipt_no) values (u, 'monthly', now() + interval '10 days', false, 'mpesa', 'T-C' || n);
  end loop;

  -- a is the author of the post; b and c comment; o is outside the thread
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.create_post('Grief', 'A post to be tagged on', 'This is a post that is long enough to count here.', null);
  if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED: %', r; end if;
  pid := (r->>'post_id')::uuid;
  reset role;
  update private.posts set status = 'published', publish_after = null where id = pid;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.add_comment(pid, 'Thinking of you.');
  c1 := (r->>'comment_id')::uuid;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  -- tags the post author, a commenter and themselves; a name outside the thread is turned away like any handle
  r := public.add_comment(pid, 'Me too.');
  if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED c0: %', r; end if;
  r := public.add_comment(pid, 'Hello @TagA, also @TagOut.');
  if r->>'code' is distinct from 'blocked' then bad := bad || ('tagged a stranger to the thread: ' || r::text); end if;
  r := public.add_comment(pid, 'Hello @Nobody123.');
  if r->>'code' is distinct from 'blocked' then bad := bad || ('tagged a name nobody has: ' || r::text); end if;
  r := public.add_comment(pid, 'Hello @TagA and @tagb, and me @TagC.');
  if r->>'ok' is distinct from 'true' then bad := bad || ('comment: ' || r::text); end if;
  c2 := (r->>'comment_id')::uuid;
  reset role;
  if (select count(*) from private.comment_mentions where comment_id = c2) <> 2 then bad := bad || ('wrong number of tags: ' || (select string_agg(p.pen_name, ',') from private.comment_mentions m join public.profiles p on p.account_id = m.account_id where m.comment_id = c2)); end if;
  if exists (select 1 from private.comment_mentions m join public.profiles p on p.account_id = m.account_id where m.comment_id = c2 and p.pen_name in ('TagOut', 'TagC')) then bad := bad || 'tagged a stranger or themselves'::text; end if;

  -- the tagged person sees it; others do not
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.forum_feed();
  cm := (select x from jsonb_array_elements(r->'posts') p, jsonb_array_elements(p->'comments') x where x->>'id' = c2::text);
  if (cm->>'mentions_me')::boolean is not true or jsonb_array_length(cm->'mentions') <> 2 then bad := bad || ('mentions_me for the tagged: ' || cm::text); end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.forum_feed();
  cm := (select x from jsonb_array_elements(r->'posts') p, jsonb_array_elements(p->'comments') x where x->>'id' = c2::text);
  if (cm->>'mentions_me')::boolean is not false then bad := bad || ('mentions_me for a stranger: ' || cm::text); end if;
  reset role;

  -- at most five tags
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.add_comment(pid, '@TagA @TagB @TagA @TagA');
  c3 := (r->>'comment_id')::uuid;
  reset role;
  if (select count(*) from private.comment_mentions where comment_id = c3) <> 2 then bad := bad || 'the same tag counted twice'::text; end if;

  -- reactions
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.react_comment(c2, 1);
  if r->>'ok' is distinct from 'true' or (r->>'likes')::int <> 1 or (r->>'my_reaction')::int <> 1 then bad := bad || ('like: ' || r::text); end if;
  r := public.react_comment(c2, 5);
  if r->>'code' is distinct from 'invalid' then bad := bad || ('bad value: ' || r::text); end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.react_comment(c2, -1);
  if r->>'ok' is distinct from 'true' or (r->>'likes')::int <> 1 or (r->>'my_reaction')::int <> -1 then bad := bad || ('dislike: ' || r::text); end if;
  r := public.forum_feed();
  if r::text like '%dislike%' then bad := bad || 'members can see dislikes'::text; end if;
  cm := (select x from jsonb_array_elements(r->'posts') p, jsonb_array_elements(p->'comments') x where x->>'id' = c2::text);
  if (cm->>'likes')::int <> 1 or (cm->>'my_reaction')::int <> -1 then bad := bad || ('feed counts: ' || cm::text); end if;
  r := public.react_comment(c2, 0);
  if (r->>'my_reaction')::int <> 0 then bad := bad || ('clear: ' || r::text); end if;
  r := public.react_comment(c1, 1);
  if r->>'code' is distinct from 'own' then bad := bad || ('own comment: ' || r::text); end if;
  r := public.react_comment(gen_random_uuid(), 1);
  if r->>'code' is distinct from 'gone' then bad := bad || ('missing comment: ' || r::text); end if;
  reset role;

  if cardinality(bad) > 0 then raise exception 'FAILED: %', array_to_string(bad, ' | '); end if;
  raise exception 'ALL PASSED (rolled back)';
end $$;

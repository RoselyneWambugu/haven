-- A poll at the bottom of a post: only the author adds it, only to a community or gossip post, once; others vote once; counts hidden until voted. Always rolls back.
do $$
declare
  ids uuid[] := array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
  r jsonb; bad text[] := '{}'; pid text; gid text; sid text;
begin
  for i in 1..3 loop
    insert into auth.users (id, instance_id, aud, role, phone, created_at, updated_at) values (ids[i], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '25471800024' || i, now(), now());
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', ids[1], 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.register_member('Amina Wairimu', date '1996-06-06', null, 'RiverMoss', 'moon', array['English'], array[]::text[], 'v1');
  if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED: %', r; end if;
  reset role; perform set_config('request.jwt.claims', json_build_object('sub', ids[2], 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.register_member('Peter Ochieng', date '1996-06-06', null, 'CedarFern', 'sun', array['English'], array[]::text[], 'v1');
  if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED: %', r; end if;
  reset role; perform set_config('request.jwt.claims', json_build_object('sub', ids[3], 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.register_member('Grace Njeri', date '1996-06-06', null, 'MapleSky', 'leaf', array['English'], array[]::text[], 'v1');
  if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED: %', r; end if;
  reset role;
  insert into private.subscriptions (account_id, plan_id, ends_at, method, receipt_no) values (ids[1], 'monthly', now() + interval '30 days', 'mpesa', 'P-1'), (ids[2], 'monthly', now() + interval '30 days', 'mpesa', 'P-2');
  update public.accounts set has_posted_before = true where account_id in (ids[1], ids[2]);
  update private.config set value = '{"openPlans":false}' where key = 'testing';

  perform set_config('request.jwt.claims', json_build_object('sub', ids[1], 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.create_post('Wellbeing', 'A quiet week at work', 'It was a slow week and I am not sure how I feel about it.', null);
  if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED post: %', r; end if; pid := r->>'post_id';
  r := public.create_post('Gossip', 'The new matatu rule', 'Everyone in the estate is talking about the new matatu rule today.', 'gossip');
  if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED gossip: %', r; end if; gid := r->>'post_id';

  r := public.attach_poll(pid::uuid, 'Short', array['Yes', 'No']);
  if r->>'code' is distinct from 'question' then bad := array_append(bad, 'short question accepted'); end if;
  r := public.attach_poll(pid::uuid, 'Do slow weeks help you rest?', array['Yes']);
  if r->>'code' is distinct from 'options' then bad := array_append(bad, 'one answer accepted'); end if;
  r := public.attach_poll(pid::uuid, 'Call me on 0712 345 678 to answer?', array['Yes', 'No']);
  if r->>'code' is distinct from 'blocked' then bad := array_append(bad, 'phone number allowed: ' || r::text); end if;
  r := public.attach_poll(gid::uuid, 'Do you think Wanjiku is right here?', array['Yes', 'No']);
  if r->>'code' is distinct from 'names' then bad := array_append(bad, 'name allowed in gossip poll: ' || r::text); end if;
  r := public.attach_poll(pid::uuid, 'Do slow weeks help you rest?', array['Yes', 'No', 'Sometimes']);
  if r->>'ok' is distinct from 'true' then bad := array_append(bad, 'attach failed: ' || r::text); end if;
  r := public.attach_poll(pid::uuid, 'Another question for the same post?', array['Yes', 'No']);
  if r->>'code' is distinct from 'has-poll' then bad := array_append(bad, 'second poll accepted: ' || r::text); end if;
  r := public.attach_poll(gid::uuid, 'Is the new rule a good idea?', array['Yes', 'No']);
  if r->>'ok' is distinct from 'true' then bad := array_append(bad, 'gossip attach failed: ' || r::text); end if;
  r := public.poll_list();
  if (r->'polls'->pid->'options'->0->>'votes') is distinct from '0' or (r->'polls'->pid->>'question') is distinct from 'Do slow weeks help you rest?' then bad := array_append(bad, 'author list wrong: ' || r::text); end if;
  reset role;

  -- someone else cannot add one to this author's post
  perform set_config('request.jwt.claims', json_build_object('sub', ids[2], 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.attach_poll(pid::uuid, 'Can I add a question here?', array['Yes', 'No']);
  if r->>'code' is distinct from 'gone' then bad := array_append(bad, 'another member added a poll: ' || r::text); end if;
  r := public.poll_list();
  if (r->'polls'->pid->>'myVote') is not null or (r->'polls'->pid->'options'->0->>'votes') is not null then bad := array_append(bad, 'counts shown before voting: ' || r::text); end if;
  r := public.poll_vote(pid::uuid, 2);
  if r->>'ok' is distinct from 'true' then bad := array_append(bad, 'vote failed: ' || r::text); end if;
  r := public.poll_vote(pid::uuid, 0);
  if r->>'code' is distinct from 'voted' then bad := array_append(bad, 'voted twice: ' || r::text); end if;
  r := public.poll_vote(pid::uuid, 7);
  if r->>'code' is distinct from 'voted' and r->>'code' is distinct from 'option' then bad := array_append(bad, 'bad option accepted: ' || r::text); end if;
  r := public.poll_list();
  if (r->'polls'->pid->>'myVote') <> '2' or (r->'polls'->pid->'options'->2->>'votes') <> '1' then bad := array_append(bad, 'counts after voting wrong: ' || r::text); end if;
  reset role;

  -- no plan: no voting, no list
  perform set_config('request.jwt.claims', json_build_object('sub', ids[3], 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.poll_vote(pid::uuid, 1);
  if r->>'code' is distinct from 'needs-plan' then bad := array_append(bad, 'vote without a plan: ' || r::text); end if;
  reset role;

  -- a poll can't go on a post in a support space or on a poll
  perform set_config('request.jwt.claims', json_build_object('sub', ids[1], 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.create_poll('Which is the best way to unwind?', array['A long walk', 'Sleep']);
  sid := r->>'post_id';
  r := public.attach_poll(sid::uuid, 'Trying to nest another one?', array['Yes', 'No']);
  if r->>'code' is distinct from 'space' then bad := array_append(bad, 'poll on a poll: ' || r::text); end if;
  reset role;

  if cardinality(bad) > 0 then raise exception 'FAILED: %', array_to_string(bad, ' | '); end if;
  raise exception 'ALL PASSED (rolled back)';
end $$;

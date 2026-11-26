-- Sample data for testing the live app, so the community, polls, gossip and events are not empty.
-- Run this ONCE in the Supabase SQL editor (project haven). It is safe to run again: it does nothing if the sample members already exist.
-- It adds: 8 sample members (pen names only, phone numbers starting 254799), 10 community posts with comments and supports, 3 gossip posts,
-- 2 polls with votes, and 3 community events. The therapists, help articles and group chats are already in the service, and Watch needs a real
-- video, which you add yourself in the staff dashboard (Episodes).
-- To take it all out before launch, run supabase/demo_data_remove.sql.

do $$
declare
  ids uuid[] := '{}';
  names text[] := array['BlueHeron', 'GentleFern', 'QuietPine', 'WanderingStar', 'MorningDove', 'WarmBaobab', 'SoftRiver', 'CalmAcacia'];
  avatars text[] := array['drop', 'fern', 'pine', 'star', 'wave', 'sun', 'wave', 'leaf'];
  topics text[];
  u uuid;
  r jsonb;
  i int;
  j int;
  pid uuid;
  p_titles text[];
  p_topics text[];
  p_bodies text[];
  c_texts text[];
  g_bodies text[];
  q_titles text[] := array['What helps you wind down after a long day?', 'How do you usually start a hard conversation?'];
  q1 text[] := array['A walk', 'Music', 'Talking to someone', 'Sleep'];
  q2 text[] := array['Write it down first', 'Ask to talk later', 'Just say it', 'Avoid it'];
  opts text[];
begin
  if exists (select 1 from auth.users where phone = '254799000001') then
    raise notice 'The sample data is already there. Nothing was added.';
    return;
  end if;

  select coalesce(array_agg(name order by sort), array['General']) into topics from private.topics where not retired;

  -- ---------------------------------------------------------------- 8 sample members
  for i in 1..8 loop
    u := ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid;
    ids := ids || u;
    insert into auth.users (id, instance_id, aud, role, phone, created_at, updated_at)
      values (u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '254799' || lpad(i::text, 6, '0'), now() - make_interval(days => 20 + i), now());
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    set local role authenticated;
    r := public.register_member('Sample Member', date '1996-04-04', null::text, names[i], avatars[i]::public.avatar_kind, array['English'], array[]::text[], 'v1'::text);
    reset role;
    if r ->> 'ok' is distinct from 'true' then raise exception 'Could not add sample member %: %', i, r::text; end if;
    update public.accounts set has_posted_before = true where account_id = u;
  end loop;

  -- ---------------------------------------------------------------- 10 community posts
  p_titles := array[
    'Lost my dad last month', 'Moved to a new city and know no one', 'Sunday nights are the hardest', 'My boss messages me at midnight',
    'How do you tell a friend you need space?', 'Pressure to provide for everyone', 'A small win today', 'Does anyone else eat dinner alone every night?',
    'Three months since the funeral', 'I cried in the office bathroom today'];
  p_topics := array['Grief', 'Loneliness', 'Anxiety', 'Work stress', 'Relationships', 'Family', 'Anxiety', 'Loneliness', 'Grief', 'Work stress'];
  p_bodies := array[
    'I don’t know how to explain it to people at work. Everyone says be strong and it makes me feel worse. I just want one person to say it is okay to be sad.',
    'Everything is new and the evenings are the hardest. I work from home so some days I do not speak to anyone. How did you make it through the first months?',
    'By Sunday afternoon my chest gets tight thinking about Monday. I tried a walk and some music and it helped a little. What works for you?',
    'It is the third week in a row. I answer because I am scared to lose the job, but I am exhausted and I do not know how to set a limit without a fight.',
    'A close friend keeps calling me every evening and I love her, but I need quiet after work. I do not want to hurt her. How would you say it kindly?',
    'Since I got a job everyone sends me requests for money. I want to help my family but I have nothing left at the end of the month and I feel guilty saying no.',
    'I went to the market alone for the first time in months and nothing bad happened. It is small but I am proud of it. Sharing in case it helps someone else today.',
    'Not sad exactly, just quiet. I cook for one and eat in front of the phone. Does anyone have small habits that make evenings feel less empty?',
    'People stopped asking how I am. The cards stopped arriving and the house is still full of his things. I am not ready to move anything. Is that okay?',
    'It was a long day and a small comment from a client was the last straw. I washed my face and went back to my desk. I wish I could say I am tired out loud at work.'];
  c_texts := array[
    'I am so sorry. There is no right way to feel, and being sad is not weakness.',
    'Sending you strength. You do not have to explain it to anyone to make it valid.',
    'This sounds really heavy. Thank you for saying it out loud here.',
    'A weekly call with a friend or a walking group helped me a lot in the first months.',
    'Setting a small limit, like a time you stop answering, helped me more than I expected.',
    'You are not alone in this. Be gentle with yourself today.',
    'That is a real win. Well done for going out, even a short trip counts.',
    'Thank you for sharing this, it made me feel less alone tonight.',
    'Take it slowly. There is no deadline for packing things away.',
    'I felt this. A few quiet minutes outside, even five, can reset the afternoon.'];
  for i in 1..10 loop
    insert into private.posts (author_id, topic, title, body, status, created_at)
      values (ids[1 + (i % 8)], case when p_topics[i] = any (topics) then p_topics[i] else topics[1] end, p_titles[i], p_bodies[i], 'published', now() - make_interval(hours => 5 + i * 9))
      returning id into pid;
    for j in 1..(1 + (i % 3)) loop
      insert into private.comments (post_id, author_id, body, created_at)
        values (pid, ids[1 + ((i + j) % 8)], c_texts[1 + ((i + j * 3) % 10)], now() - make_interval(hours => 2 + i * 8 - j));
    end loop;
    for j in 1..(2 + (i * 3) % 6) loop
      insert into private.supports (post_id, account_id) values (pid, ids[j]) on conflict do nothing;
    end loop;
  end loop;

  -- ---------------------------------------------------------------- 3 gossip posts (no names, reactions only)
  g_bodies := array[
    'Everyone at my office is talking about the new rules on working from home. Some people love it and some are worried.',
    'People in my estate keep saying matatu fares are going up again. Has anyone else heard?',
    'The whole neighbourhood is talking about the new coffee place near the stage. Is it as good as they say?'];
  for i in 1..3 loop
    insert into private.posts (author_id, space_id, topic, title, body, status, created_at)
      values (ids[1 + ((i + 2) % 8)], 'gossip', 'Gossip', case i when 1 then 'The latest at work' when 2 then 'Fares and the matatu rumour' else 'The new coffee place' end, g_bodies[i], 'published', now() - make_interval(hours => 6 + i * 11))
      returning id into pid;
    for j in 1..(3 + i) loop
      insert into private.supports (post_id, account_id) values (pid, ids[j]) on conflict do nothing;
    end loop;
  end loop;

  -- ---------------------------------------------------------------- 2 polls
  for i in 1..2 loop
    opts := case when i = 1 then q1 else q2 end;
    insert into private.posts (author_id, space_id, topic, title, body, status, created_at, poll_closes_at)
      values (ids[i], 'polls', 'Polls', q_titles[i], 'Poll: ' || array_to_string(opts, ' / '), 'published', now() - make_interval(hours => 14 * i), now() + interval '6 days')
      returning id into pid;
    for j in 1..4 loop
      insert into private.poll_options (post_id, idx, text) values (pid, j - 1, opts[j]);
    end loop;
    for j in 1..8 loop
      insert into private.poll_votes (post_id, account_id, idx) values (pid, ids[j], (j + i) % 4) on conflict do nothing;
    end loop;
  end loop;

  -- ---------------------------------------------------------------- 3 events
  insert into private.events (title, blurb, kind, mode, place, starts_at, duration_min, host, created_by) values
    ('Calm evenings: a breathing workshop', 'A gentle hour of simple breathing and grounding you can use on a bad evening. No experience needed.', 'workshop', 'online', 'On video, the link is sent to people who are interested', date_trunc('hour', now()) + interval '3 days 18 hours', 60, 'Echo wellbeing team', 'Demo data'),
    ('Talking to your parents about mood', 'A relaxed webinar on starting hard conversations at home, with time for your questions at the end.', 'webinar', 'online', 'On video, the link is sent to people who are interested', date_trunc('hour', now()) + interval '6 days 17 hours', 75, 'Echo community team', 'Demo data'),
    ('A slow Saturday walk in the forest', 'An easy group walk with a therapist alongside. Bring water and comfortable shoes. All paces welcome.', 'walk', 'in-person', 'Karura Forest, Gate B, Nairobi', date_trunc('hour', now()) + interval '9 days 8 hours', 90, 'Echo community team', 'Demo data');

  raise notice 'Added 8 sample members, 10 posts with comments, 3 gossip posts, 2 polls and 3 events.';
end $$;

-- Gossip is called "The latest talk" in the app and is shown in the main feed. Only wording changes here (the room's id stays 'gossip').
select private.replace_in_function('public.add_comment(uuid, text)'::regprocedure,
  'Gossip takes reactions, not replies.', 'The latest talk takes reactions, not replies.', 'The latest talk takes reactions');
select private.replace_in_function('public.attach_poll(uuid, text, text[])'::regprocedure,
  'community or gossip post', 'community or latest-talk post', 'latest-talk post');

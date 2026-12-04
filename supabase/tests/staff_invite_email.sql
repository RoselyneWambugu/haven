-- Staff invitation emails: who may ask, and that each invitation is handed out once. Always ends in an error so nothing is kept.
-- Success: the error text is "ALL PASSED (rolled back)".
do $$
declare
  a uuid := gen_random_uuid(); m uuid := gen_random_uuid();
  r jsonb; bad text[] := '{}';
begin
  insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'inv-admin@example.com', now(), now());
  insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values (m, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'inv-mod@example.com', now(), now());
  insert into private.staff (account_id, name, role) values (a, 'Inv Admin', 'admin'), (m, 'Inv Mod', 'moderator');
  insert into private.staff_email_invites (email, name, role, created_by) values ('new-one@example.com', 'New One', 'moderator', 'Inv Admin'), ('new-two@example.com', 'New Two', 'billing', 'Inv Admin');

  r := public.staff_invite_claim(m, null);
  if r->>'code' is distinct from 'role' then bad := bad || ('a moderator can send invites: ' || r::text); end if;
  r := public.staff_invite_claim(gen_random_uuid(), null);
  if r->>'code' is distinct from 'role' then bad := bad || ('a stranger can send invites: ' || r::text); end if;

  r := public.staff_invite_claim(a, null);
  if jsonb_array_length(r->'invites') <> 2 then bad := bad || ('first claim: ' || r::text); end if;
  r := public.staff_invite_claim(a, null);
  if jsonb_array_length(r->'invites') <> 0 then bad := bad || ('sent twice: ' || r::text); end if;
  r := public.staff_invite_claim(a, 'new one');
  if jsonb_array_length(r->'invites') <> 0 then bad := bad || ('resent within a minute: ' || r::text); end if;

  update private.staff_email_invites set emailed_at = now() - interval '2 minutes' where email = 'new-one@example.com';
  r := public.staff_invite_claim(a, 'New One');
  if jsonb_array_length(r->'invites') <> 1 or r->'invites'->0->>'email' <> 'new-one@example.com' then bad := bad || ('resend after a minute: ' || r::text); end if;

  perform public.staff_invite_failed('NEW-TWO@example.com');
  r := public.staff_invite_claim(a, null);
  if jsonb_array_length(r->'invites') <> 1 or r->'invites'->0->>'email' <> 'new-two@example.com' then bad := bad || ('failed one not offered again: ' || r::text); end if;

  -- the Admin's list says which have gone out
  update private.staff_email_invites set emailed_at = null where email = 'new-one@example.com';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.admin_staff_email_invites();
  reset role;
  if (select count(*) from jsonb_array_elements(r->'invites') x where (x->>'emailed')::boolean) <> 1 then bad := bad || ('list flags: ' || r::text); end if;

  if cardinality(bad) > 0 then raise exception 'FAILED: %', array_to_string(bad, ' | '); end if;
  raise exception 'ALL PASSED (rolled back)';
end $$;

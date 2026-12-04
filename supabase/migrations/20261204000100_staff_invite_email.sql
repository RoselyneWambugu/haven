-- Staff invitations by email: the Admin adds a name, a role and an email; Echo emails the person a link. Opening it confirms the
-- email, which makes them staff with that role (the existing link_on_email trigger), and they choose a password.
-- The email itself is sent by the staff-invite edge function (service role), which asks these two functions what to send.

alter table private.staff_email_invites add column if not exists emailed_at timestamptz;

-- The Admin's list shows whether the email has gone out.
create or replace function public.admin_staff_email_invites() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare s private.staff := private.staff_of(private.require_member());
begin
  if s.account_id is null or s.role <> 'admin' then return private.fail('role', 'Not allowed.'); end if;
  return jsonb_build_object('ok', true, 'invites', coalesce((
    select jsonb_agg(jsonb_build_object('hint', left(split_part(i.email, '@', 1), 2) || '…@' || split_part(i.email, '@', 2), 'name', i.name, 'role', i.role, 'by', i.created_by, 'at', private.ms(i.created_at), 'emailed', i.emailed_at is not null) order by i.created_at)
    from private.staff_email_invites i where not i.used), '[]'::jsonb));
end;
$$;

-- Called only by the edge function, for the account that asked. Hands back the invitations that have not been emailed (or the one
-- named, if it was last emailed more than a minute ago) and marks them as emailed so two clicks do not send twice.
create or replace function public.staff_invite_claim(p_account uuid, p_name text default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare out jsonb;
begin
  if not exists (select 1 from private.staff where account_id = p_account and role = 'admin' and active) then
    return private.fail('role', 'Only an Admin sends invitations.');
  end if;
  with picked as (
    update private.staff_email_invites i set emailed_at = now()
    where not i.used
      and ((p_name is null and i.emailed_at is null)
        or (p_name is not null and lower(i.name) = lower(btrim(p_name)) and (i.emailed_at is null or i.emailed_at < now() - interval '1 minute')))
    returning i.email, i.name, i.role
  )
  select coalesce(jsonb_agg(jsonb_build_object('email', email, 'name', name, 'role', role)), '[]'::jsonb) into out from picked;
  return jsonb_build_object('ok', true, 'invites', out);
end;
$$;

-- The email could not be sent: put it back so the Admin can try again.
create or replace function public.staff_invite_failed(p_email text) returns void
language sql security definer set search_path = ''
as $$
  update private.staff_email_invites set emailed_at = null where email = lower(btrim(p_email)) and not used;
$$;

revoke execute on function public.staff_invite_claim(uuid, text), public.staff_invite_failed(text) from public, anon, authenticated;
grant execute on function public.staff_invite_claim(uuid, text), public.staff_invite_failed(text) to service_role;

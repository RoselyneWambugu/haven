-- Helpers for the card (Stripe) and PayPal functions. Service role only.

-- A member turned renewal back on and the provider has resumed it.
create or replace function public.provider_resumed(p_account uuid, p_sub text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  update private.subscriptions set auto_renew = true, cancelled_at = null where account_id = p_account and (provider_sub_id = p_sub or p_sub is null);
  return jsonb_build_object('ok', true);
end;
$$;

-- PayPal needs a product and two plans (with and without the free month). They are created once and their ids kept here.
create or replace function public.paypal_plans_get() returns jsonb
language sql stable security definer set search_path = ''
as $$ select coalesce((select value from private.config where key = 'paypal'), '{}'::jsonb) $$;

create or replace function public.paypal_plans_set(p_value jsonb) returns void
language sql security definer set search_path = ''
as $$ insert into private.config (key, value) values ('paypal', coalesce(p_value, '{}'::jsonb)) on conflict (key) do update set value = excluded.value $$;

-- Who is this member, for the checkout screens of the providers.
create or replace function public.provider_member(p_account uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$ select coalesce((select jsonb_build_object('ok', true, 'email', u.email) from auth.users u where u.id = p_account), jsonb_build_object('ok', false)) $$;

revoke execute on function public.provider_resumed(uuid, text), public.paypal_plans_get(), public.paypal_plans_set(jsonb), public.provider_member(uuid) from public, anon, authenticated;
grant execute on function public.provider_resumed(uuid, text), public.paypal_plans_get(), public.paypal_plans_set(jsonb), public.provider_member(uuid) to service_role;

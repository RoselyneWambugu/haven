-- The $1 plan, the live rate, the free month and the card / PayPal webhooks. Always ends in an error so nothing is kept.
-- Success: the error text is "ALL PASSED (rolled back)".
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  r jsonb; bad text[] := '{}'; n int := 80; u uuid; names text[] := array['PlanA', 'PlanB', 'PlanC'];
  oa uuid; ob uuid; oc uuid; cnt int;
begin
  foreach u in array array[a, b, c] loop
    n := n + 1;
    insert into auth.users (id, instance_id, aud, role, phone, created_at, updated_at) values (u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '2547140000' || n, now(), now());
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
    r := public.register_member('Test Person', date '1995-05-05', null, names[n - 80], 'moon', array['English'], array[]::text[], 'v1');
    if r->>'ok' is distinct from 'true' then raise exception 'SETUP FAILED: %', r; end if;
    reset role;
  end loop;
  -- take away anything the setup may have given, so the free month is available
  update private.fx_rates set per_usd = 130, source = 'test' where currency = 'KES';
  perform public.fx_set(130, 'test');

  -- the rate: plausible and not a sudden jump
  r := public.fx_set(10, 'test');
  if r->>'code' is distinct from 'range' then bad := bad || ('implausible rate accepted: ' || r::text); end if;
  r := public.fx_set(200, 'test');
  if r->>'code' is distinct from 'jump' then bad := bad || ('jump accepted: ' || r::text); end if;
  r := public.fx_set(131.4, 'test');
  if r->>'ok' is distinct from 'true' then bad := bad || ('good rate refused: ' || r::text); end if;
  if (select price_kes from private.plans where id = 'base') <> 132 then bad := bad || ('plan price in shillings: ' || (select price_kes from private.plans where id = 'base')); end if;
  if (select count(*) from private.plans where enabled) <> 1 then bad := bad || 'more than one plan is offered'; end if;

  -- a starts a checkout: priced in dollars and shillings, with a free month
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.start_checkout('base', true);
  if r->>'ok' is distinct from 'true' or (r->>'amount_usd_cents')::int <> 100 or (r->>'amount_kes')::int <> 132 or (r->>'trial')::boolean is not true then bad := bad || ('checkout: ' || r::text); end if;
  oa := (r->>'order_id')::uuid;
  r := public.start_trial(oa, '0712345678');
  if r->>'code' is distinct from 'phone' then bad := bad || ('bad number accepted: ' || r::text); end if;
  r := public.start_trial(oa, '+254712345678');
  if r->>'ok' is distinct from 'true' then bad := bad || ('free month: ' || r::text); end if;
  r := public.my_plan();
  if (r->'subscription'->>'trial')::boolean is not true or (r->>'trial_available')::boolean is not false or (r->>'kes_per_usd')::numeric <> 131.4 then bad := bad || ('my_plan: ' || r::text); end if;
  reset role;
  if not exists (select 1 from private.subscriptions s where s.account_id = a and s.trial and s.ends_at between now() + interval '29 days' and now() + interval '31 days' and s.phone = '+254712345678') then bad := bad || 'the free month is not 30 days'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  if jsonb_array_length(public.my_payments()->'payments') <> 0 then bad := bad || 'the free month is listed as a payment'; end if;
  r := public.start_checkout('base', true);
  if (r->>'trial')::boolean is not false then bad := bad || ('second free month offered: ' || r::text); end if;
  reset role;

  -- b cannot reuse a's number for another free month
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.start_checkout('base', true);
  ob := (r->>'order_id')::uuid;
  r := public.start_trial(ob, '+254712345678');
  if r->>'code' is distinct from 'used' then bad := bad || ('number reused: ' || r::text); end if;
  reset role;

  -- c starts a free month by card: the webhook confirms it, then a renewal and a stop
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  r := public.start_checkout('base', true);
  oc := (r->>'order_id')::uuid;
  reset role;
  r := public.provider_payment('card', c, oc, 'sub_test', now() + interval '30 days', true, 'evt_1', null);
  if r->>'ok' is distinct from 'true' then bad := bad || ('card trial: ' || r::text); end if;
  if not exists (select 1 from private.subscriptions where account_id = c and trial and method = 'card' and provider_sub_id = 'sub_test') then bad := bad || 'card trial subscription'; end if;
  r := public.provider_payment('card', c, oc, 'sub_test', now() + interval '30 days', true, 'evt_1', null);
  if r->>'again' is distinct from 'true' then bad := bad || ('webhook repeated: ' || r::text); end if;
  r := public.provider_payment('card', c, null, 'sub_test', now() + interval '60 days', false, 'in_1', 100);
  if r->>'ok' is distinct from 'true' then bad := bad || ('card renewal: ' || r::text); end if;
  if not exists (select 1 from private.subscriptions where account_id = c and not trial and ends_at > now() + interval '59 days') then bad := bad || 'renewal did not extend'; end if;
  if (select count(*) from private.orders where account_id = c and status = 'paid' and amount_usd_cents = 100 and method = 'card') <> 1 then bad := bad || 'renewal order'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  if jsonb_array_length(public.my_payments()->'payments') <> 1 then bad := bad || ('payments listed: ' || public.my_payments()::text); end if;
  reset role;
  perform public.provider_stopped(c, 'sub_test');
  if not exists (select 1 from private.subscriptions where account_id = c and not auto_renew and cancelled_at is not null and ends_at > now() + interval '59 days') then bad := bad || 'stop kept the paid time'; end if;
  r := public.provider_payment('cash', c, null, null, null, false, 'x', 100);
  if r->>'code' is distinct from 'method' then bad := bad || ('unknown method: ' || r::text); end if;
  r := public.provider_subscription(c);
  if r->>'provider' is distinct from 'card' then bad := bad || ('provider_subscription: ' || r::text); end if;

  -- M-Pesa members are texted before the plan ends, once
  update private.subscriptions set ends_at = now() + interval '2 days' where account_id = a;
  perform private.tick_renewals();
  perform private.tick_renewals();
  select count(*) into cnt from private.sms_outbox where account_id = a and kind = 'renewal';
  if cnt <> 1 then bad := bad || ('renewal texts: ' || cnt); end if;
  if (select body from private.sms_outbox where account_id = a and kind = 'renewal') not like '%KES 132%' then bad := bad || 'the text does not say the price'; end if;

  -- the service-only functions are closed to members
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true); set local role authenticated;
  begin
    perform public.provider_payment('card', a, null, 's', now(), false, 'zz', 100);
    bad := bad || 'a member can call provider_payment';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.fx_set(130, 'x');
    bad := bad || 'a member can set the rate';
  exception when insufficient_privilege then null;
  end;
  reset role;

  if cardinality(bad) > 0 then raise exception 'FAILED: %', array_to_string(bad, ' | '); end if;
  raise exception 'ALL PASSED (rolled back)';
end $$;

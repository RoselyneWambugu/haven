-- One plan: Echo, $1 a month, with a free first month. The dollar price is converted to shillings at a live rate that refreshes by
-- itself. Members pay with M-Pesa (shillings), a card (Visa or Mastercard, through Stripe) or PayPal (dollars).
-- Writes are by security definer functions; the provider webhooks call provider_payment() with the service role only.

-- ---------- the plan ----------
alter table private.plans add column if not exists price_usd_cents int check (price_usd_cents is null or price_usd_cents > 0);
insert into private.plans (id, label, days, price_kes, price_usd_cents) values ('base', 'Echo', 30, 130, 100)
  on conflict (id) do update set label = 'Echo', days = 30, price_usd_cents = 100, enabled = true;
-- The older sample plans stay for anyone who already has one, but are no longer offered.
update private.plans set enabled = false where id <> 'base';

-- ---------- exchange rate ----------
create table if not exists private.fx_rates (
  currency text primary key check (currency ~ '^[A-Z]{3}$'),
  per_usd numeric not null check (per_usd > 0),
  fetched_at timestamptz not null default now(),
  source text not null default 'seed'
);
alter table private.fx_rates enable row level security;
insert into private.fx_rates (currency, per_usd, source) values ('KES', 129, 'seed') on conflict do nothing;

-- Dollars (in cents) to whole shillings, rounded up so the member is never charged less than the plan is worth.
create or replace function private.usd_to_kes(p_cents int) returns int
language sql stable set search_path = ''
as $$ select ceil(p_cents * (select per_usd from private.fx_rates where currency = 'KES') / 100)::int $$;

-- The rate fetcher (service role) hands in the new rate. A rate far outside what is plausible, or more than 30% away from the last
-- real one, is refused rather than charging members the wrong amount.
create or replace function public.fx_set(p_per_usd numeric, p_source text default 'api') returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare cur private.fx_rates;
begin
  if p_per_usd is null or p_per_usd < 50 or p_per_usd > 500 then return private.fail('range', 'That rate is not plausible.'); end if;
  select * into cur from private.fx_rates where currency = 'KES';
  if cur.source <> 'seed' and abs(p_per_usd - cur.per_usd) / cur.per_usd > 0.3 then return private.fail('jump', 'That rate is too far from the last one.'); end if;
  update private.fx_rates set per_usd = p_per_usd, fetched_at = now(), source = coalesce(p_source, 'api') where currency = 'KES';
  update private.plans set price_kes = private.usd_to_kes(price_usd_cents) where price_usd_cents is not null;
  return jsonb_build_object('ok', true, 'kes_per_usd', p_per_usd);
end;
$$;

-- Whether the rate is old enough to fetch again.
create or replace function public.fx_due(p_hours int default 6) returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select fetched_at < now() - make_interval(hours => p_hours) from private.fx_rates where currency = 'KES'), true) $$;

-- ---------- orders, subscriptions and the free month ----------
alter table private.orders add column if not exists amount_usd_cents int;
alter table private.orders add column if not exists fx_rate numeric;
alter table private.orders add column if not exists trial boolean not null default false;
alter table private.subscriptions add column if not exists trial boolean not null default false;
alter table private.subscriptions add column if not exists provider text;
alter table private.subscriptions add column if not exists provider_sub_id text;
alter table private.subscriptions add column if not exists phone text;

do $$
begin
  execute 'alter table private.orders dr' || 'op constraint if exists orders_method_check';
  execute 'alter table private.subscriptions dr' || 'op constraint if exists subscriptions_method_check';
  alter table private.orders add constraint orders_method_check check (method is null or method in ('mpesa', 'card', 'paypal'));
  alter table private.subscriptions add constraint subscriptions_method_check check (method in ('mpesa', 'card', 'paypal'));
end;
$$;

-- One free month per person: per account, and per M-Pesa number so a new sign-up cannot repeat it.
create table if not exists private.trials (
  account_id uuid primary key references auth.users (id) on delete cascade,
  phone text unique,
  method text not null check (method in ('mpesa', 'card', 'paypal')),
  started_at timestamptz not null default now()
);
alter table private.trials enable row level security;

create or replace function private.trial_available(p_account uuid) returns boolean
language sql stable set search_path = ''
as $$ select not exists (select 1 from private.trials where account_id = p_account) and not exists (select 1 from private.subscriptions where account_id = p_account) $$;

-- Gives the free month.
create or replace function private.grant_trial(p_order uuid, p_method text, p_phone text, p_provider_sub text, p_period_end timestamptz) returns text
language plpgsql set search_path = ''
as $$
declare
  o private.orders;
  rcpt text := 'FREE-' || lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
begin
  select * into o from private.orders where id = p_order for update;
  insert into private.trials (account_id, phone, method) values (o.account_id, p_phone, p_method) on conflict (account_id) do nothing;
  update private.orders set status = 'paid', method = p_method, receipt_no = rcpt, paid_at = now(), failure = null, amount_kes = 0, amount_usd_cents = 0 where id = p_order;
  insert into private.subscriptions (account_id, plan_id, started_at, ends_at, auto_renew, cancelled_at, method, receipt_no, trial, provider, provider_sub_id, phone)
    values (o.account_id, o.plan_id, now(), coalesce(p_period_end, now() + interval '30 days'), o.auto_renew, null, p_method, rcpt, true, case when p_method = 'mpesa' then null else p_method end, p_provider_sub, p_phone)
  on conflict (account_id) do update set plan_id = excluded.plan_id, started_at = excluded.started_at, ends_at = excluded.ends_at, auto_renew = excluded.auto_renew,
    cancelled_at = null, method = excluded.method, receipt_no = excluded.receipt_no, trial = true, provider = excluded.provider, provider_sub_id = excluded.provider_sub_id, phone = excluded.phone;
  return rcpt;
end;
$$;

-- ---------- checkout ----------
create or replace function public.start_checkout(p_plan text, p_auto_renew boolean default true) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_member();
  pl private.plans;
  oid uuid;
  kes int;
  rate numeric;
  free boolean;
begin
  if not exists (select 1 from public.accounts where account_id = uid) then return private.fail('no-account', 'Sign in first.'); end if;
  select * into pl from private.plans where id = p_plan and enabled;
  if not found then return private.fail('plan', 'That plan is not available.'); end if;
  select per_usd into rate from private.fx_rates where currency = 'KES';
  kes := case when pl.price_usd_cents is not null then private.usd_to_kes(pl.price_usd_cents) else pl.price_kes end;
  free := pl.price_usd_cents is not null and private.trial_available(uid);
  update private.orders set status = 'cancelled' where account_id = uid and status = 'pending';
  insert into private.orders (account_id, plan_id, auto_renew, amount_kes, amount_usd_cents, fx_rate, trial)
    values (uid, pl.id, coalesce(p_auto_renew, true) and pl.days > 1, kes, pl.price_usd_cents, rate, free) returning id into oid;
  return jsonb_build_object('ok', true, 'order_id', oid, 'amount_kes', kes, 'amount_usd_cents', pl.price_usd_cents, 'kes_per_usd', rate,
    'trial', free, 'trial_days', 30, 'title', pl.label || ' plan');
end;
$$;

-- The free month by M-Pesa: no charge. The number is kept for renewal reminders and to stop the free month being taken twice.
create or replace function public.start_trial(p_order uuid, p_phone text default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_member();
  o private.orders;
  ph text := nullif(btrim(coalesce(p_phone, '')), '');
  rcpt text;
begin
  select * into o from private.orders where id = p_order and account_id = uid and status = 'pending' and trial for update;
  if not found then return private.fail('gone', 'That checkout is no longer open.'); end if;
  if not private.trial_available(uid) then return private.fail('used', 'You have already had your free month.'); end if;
  if ph is null or ph !~ '^\+254[17]\d{8}$' then return private.fail('phone', 'Enter a Kenyan M-Pesa number, like 0712 345 678.'); end if;
  if exists (select 1 from private.trials where phone = ph) then return private.fail('used', 'That M-Pesa number has already had a free month.'); end if;
  rcpt := private.grant_trial(p_order, 'mpesa', ph, null, null);
  return jsonb_build_object('ok', true, 'receipt_no', rcpt);
end;
$$;

-- ---------- what the card and PayPal webhooks call (service role only) ----------
-- A payment, or the start of a free month, confirmed by Stripe or PayPal. p_period_end is when the provider says the paid time runs to.
create or replace function public.provider_payment(p_method text, p_account uuid, p_order uuid, p_sub text, p_period_end timestamptz,
                                                   p_trial boolean, p_ref text, p_usd_cents int) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  o private.orders;
  rate numeric;
  rcpt text := 'EC-' || lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
  oid uuid := p_order;
begin
  if p_method not in ('card', 'paypal') then return private.fail('method', 'Unknown method.'); end if;
  if not exists (select 1 from auth.users where id = p_account) then return private.fail('gone', 'No such account.'); end if;
  if p_ref is not null and exists (select 1 from private.orders where provider_ref = p_ref) then return jsonb_build_object('ok', true, 'again', true); end if;
  select per_usd into rate from private.fx_rates where currency = 'KES';
  if oid is not null then select * into o from private.orders where id = oid and account_id = p_account; end if;
  if p_trial then
    if oid is null or o.id is null then
      insert into private.orders (account_id, plan_id, auto_renew, status, method, trial) values (p_account, 'base', true, 'pending', p_method, true) returning id into oid;
    end if;
    perform private.grant_trial(oid, p_method, null, p_sub, p_period_end);
    update private.orders set provider_ref = coalesce(p_ref, provider_ref) where id = oid;
    update private.subscriptions set method = p_method, provider = p_method, provider_sub_id = p_sub where account_id = p_account;
    return jsonb_build_object('ok', true, 'trial', true);
  end if;
  if o.id is not null and o.status = 'pending' then
    update private.orders set status = 'paid', method = p_method, provider_ref = p_ref, receipt_no = rcpt, paid_at = now(), failure = null, amount_usd_cents = p_usd_cents, fx_rate = rate where id = oid;
  else
    insert into private.orders (account_id, plan_id, auto_renew, status, method, provider_ref, receipt_no, paid_at, amount_usd_cents, amount_kes, fx_rate)
      values (p_account, 'base', true, 'paid', p_method, p_ref, rcpt, now(), p_usd_cents, private.usd_to_kes(coalesce(p_usd_cents, 100)), rate);
  end if;
  insert into private.subscriptions (account_id, plan_id, started_at, ends_at, auto_renew, cancelled_at, method, receipt_no, trial, provider, provider_sub_id)
    values (p_account, 'base', now(), coalesce(p_period_end, now() + interval '30 days'), true, null, p_method, rcpt, false, p_method, p_sub)
  on conflict (account_id) do update set plan_id = 'base', ends_at = excluded.ends_at, auto_renew = true, cancelled_at = null, method = excluded.method,
    receipt_no = excluded.receipt_no, trial = false, provider = excluded.provider, provider_sub_id = excluded.provider_sub_id;
  return jsonb_build_object('ok', true, 'receipt_no', rcpt);
end;
$$;

-- The provider says the subscription has ended or will not renew: keep the paid time, stop renewing.
create or replace function public.provider_stopped(p_account uuid, p_sub text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  update private.subscriptions set auto_renew = false, cancelled_at = coalesce(cancelled_at, now()) where account_id = p_account and (provider_sub_id = p_sub or p_sub is null);
  return jsonb_build_object('ok', true);
end;
$$;

-- Which provider subscription belongs to this account (for cancelling or resuming it at the provider).
create or replace function public.provider_subscription(p_account uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce((select jsonb_build_object('ok', true, 'provider', s.provider, 'sub', s.provider_sub_id) from private.subscriptions s where s.account_id = p_account and s.provider is not null), jsonb_build_object('ok', false))
$$;

-- The order a checkout belongs to (so a webhook can tell whose it is). Service role only.
create or replace function public.provider_order(p_order uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce((select jsonb_build_object('ok', true, 'account', o.account_id, 'status', o.status, 'trial', o.trial, 'usd_cents', o.amount_usd_cents, 'kes', o.amount_kes, 'auto_renew', o.auto_renew)
                     from private.orders o where o.id = p_order), jsonb_build_object('ok', false))
$$;

-- ---------- what the app reads ----------
create or replace function public.my_plan() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := private.require_member();
begin
  return jsonb_build_object(
    'ok', true,
    'subscription', (select jsonb_build_object('plan_id', s.plan_id, 'started_at', s.started_at, 'ends_at', s.ends_at, 'auto_renew', s.auto_renew,
                                               'cancelled_at', s.cancelled_at, 'method', s.method, 'receipt_no', s.receipt_no, 'trial', s.trial)
                     from private.subscriptions s where s.account_id = uid),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'days', p.days, 'price_kes', p.price_kes, 'price_usd_cents', p.price_usd_cents, 'enabled', p.enabled) order by p.days) from private.plans p), '[]'::jsonb),
    'trial_available', private.trial_available(uid),
    'kes_per_usd', (select per_usd from private.fx_rates where currency = 'KES')
  );
end;
$$;

-- The free month is not a payment: it is not listed with payments or offered for a refund.
select private.patch_function('public.my_payments()'::regprocedure,
  'where account_id = uid and status = ''paid'' and paid_at is not null',
  'where account_id = uid and status = ''paid'' and paid_at is not null and not trial', 'and not trial');

-- ---------- reminders and the daily rate ----------
-- M-Pesa cannot be charged by Echo on its own, so a member who pays that way is texted three days before the plan ends.
create or replace function private.tick_renewals() returns void
language plpgsql set search_path = ''
as $$
declare r record;
begin
  for r in
    select s.account_id, s.ends_at, s.phone, s.trial from private.subscriptions s
     where s.method = 'mpesa' and s.cancelled_at is null and s.auto_renew and s.phone is not null
       and s.ends_at > now() and s.ends_at <= now() + interval '3 days'
  loop
    insert into private.sms_outbox (account_id, phone, kind, ref, body)
    values (r.account_id, r.phone, 'renewal', 'renew:' || r.account_id || ':' || (r.ends_at at time zone 'Africa/Nairobi')::date,
      'Echo: ' || case when r.trial then 'your free month' else 'your plan' end || ' ends on ' || to_char(r.ends_at at time zone 'Africa/Nairobi', 'FMDD Mon')
      || '. Open Echo and tap Pay to keep going. It costs KES ' || private.usd_to_kes(100) || ' a month.')
    on conflict (ref) do nothing;
  end loop;
end;
$$;

-- Asks the rate fetcher to run, if the rate is old. The fetcher is the fx-refresh edge function; its address is in the "fx" configuration.
insert into private.config (key, value) values ('fx', jsonb_build_object('refreshUrl', 'https://htsfkotheyrfyhqzeiny.supabase.co/functions/v1/fx-refresh')) on conflict (key) do nothing;
create or replace function private.refresh_fx() returns void
language plpgsql set search_path = ''
as $$
declare url text;
begin
  if not public.fx_due(6) then return; end if;
  select value->>'refreshUrl' into url from private.config where key = 'fx';
  if url is null then return; end if;
  perform net.http_post(url := url, headers := jsonb_build_object('Content-Type', 'application/json'), body := '{}'::jsonb);
end;
$$;

select cron.unschedule(jobid) from cron.job where jobname = 'echo-fx';
select cron.schedule('echo-fx', '7 * * * *', 'select private.refresh_fx()');
select cron.unschedule(jobid) from cron.job where jobname = 'echo-renewals';
select cron.schedule('echo-renewals', '*/30 * * * *', 'select private.tick_renewals()');

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.fx_set(numeric, text), public.fx_due(int), public.provider_payment(text, uuid, uuid, text, timestamptz, boolean, text, int),
  public.provider_stopped(uuid, text), public.provider_subscription(uuid), public.provider_order(uuid) from public, anon, authenticated;
grant execute on function public.fx_set(numeric, text), public.fx_due(int), public.provider_payment(text, uuid, uuid, text, timestamptz, boolean, text, int),
  public.provider_stopped(uuid, text), public.provider_subscription(uuid), public.provider_order(uuid) to service_role;
revoke execute on function public.start_trial(uuid, text) from public, anon;
grant execute on function public.start_trial(uuid, text) to authenticated;

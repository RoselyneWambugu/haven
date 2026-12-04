-- Testing switch (recorded here so the repository matches the live database).
-- While private.config key "testing" has {"openPlans": true}, every member counts as having a plan, so plan-gated features are open for testing.
-- TURN IT OFF BEFORE LAUNCH:  update private.config set value = '{"openPlans":false}' where key = 'testing';
-- Also records that phone numbers are optional on sign-up identities (needed for Google and email sign-up).

insert into private.config (key, value) values ('testing', '{"openPlans":true}') on conflict (key) do nothing;

alter table private.identities alter column phone drop not null;

create or replace function private.has_plan(p_account uuid) returns boolean
language sql stable set search_path = ''
as $$
  select coalesce((select (value ->> 'openPlans')::boolean from private.config where key = 'testing'), false)
      or exists (select 1 from private.subscriptions s where s.account_id = p_account and s.ends_at > now())
$$;

create or replace function public.app_config() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := private.require_member();
begin
  return jsonb_build_object('ok', true,
    'flags', (select value from private.config where key = 'flags'),
    'limits', (select value from private.config where key = 'limits'), 'sessionMoney', private.session_money_json(),
    'topics', coalesce((select jsonb_agg(name order by sort) from private.topics where not retired), '[]'::jsonb), 'languages', coalesce((select jsonb_agg(name order by sort) from private.languages), '[]'::jsonb),
    'plans', private.plans_json(), 'openPlans', coalesce((select (value ->> 'openPlans')::boolean from private.config where key = 'testing'), false));
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.app_config() from public, anon;
grant execute on function public.app_config() to authenticated;

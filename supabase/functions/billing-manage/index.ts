// Stops or restarts renewal at the member's card or PayPal subscription, so the provider matches what the member chose in Echo.
// Body: { action: "stop" | "resume" }. For a member paying by M-Pesa (or with no subscription) there is nothing to do and it answers ok.
// Time already paid for is never taken away: stopping only ends renewal. Secrets: STRIPE_SECRET_KEY, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const ppBase = () => (Deno.env.get('PAYPAL_ENV') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com')

async function stripe(sub: string, stop: boolean): Promise<boolean> {
  const key = Deno.env.get('STRIPE_SECRET_KEY')
  if (!key) return false
  const r = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(sub)}`, {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: `cancel_at_period_end=${stop}`,
  })
  return r.ok
}

async function paypal(sub: string, stop: boolean): Promise<boolean> {
  const id = Deno.env.get('PAYPAL_CLIENT_ID'), secret = Deno.env.get('PAYPAL_CLIENT_SECRET')
  if (!id || !secret) return false
  const t = await fetch(`${ppBase()}/v1/oauth2/token`, {
    method: 'POST', headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials',
  })
  const tok = t.ok ? (((await t.json()) as { access_token?: string }).access_token ?? null) : null
  if (!tok) return false
  // Pausing (suspend) can be undone, cancelling cannot, so stopping renewal pauses.
  const r = await fetch(`${ppBase()}/v1/billing/subscriptions/${encodeURIComponent(sub)}/${stop ? 'suspend' : 'activate'}`, {
    method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: stop ? 'Member stopped renewal' : 'Member resumed renewal' }),
  })
  return r.ok || r.status === 422 // 422: already in that state
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ ok: false, code: 'method' }, 405)
  const url = Deno.env.get('SUPABASE_URL')!
  const user = await createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } }).auth.getUser()
  const uid = user.data.user?.id
  if (!uid) return reply({ ok: false, code: 'auth', error: 'Sign in first.' }, 401)
  const { action } = (await req.json().catch(() => ({}))) as { action?: string }
  if (action !== 'stop' && action !== 'resume') return reply({ ok: false, code: 'action', error: 'Unknown action.' })
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const s = (await admin.rpc('provider_subscription', { p_account: uid })).data as { ok: boolean; provider?: string; sub?: string }
  if (!s?.ok || !s.sub) return reply({ ok: true, none: true })
  try {
    const done = s.provider === 'card' ? await stripe(s.sub, action === 'stop') : s.provider === 'paypal' ? await paypal(s.sub, action === 'stop') : true
    if (!done) return reply({ ok: false, code: 'provider', error: 'We couldn’t reach your payment provider. Try again in a moment.' })
    return reply({ ok: true })
  } catch (_e) {
    return reply({ ok: false, code: 'provider', error: 'We couldn’t reach your payment provider. Try again in a moment.' })
  }
})

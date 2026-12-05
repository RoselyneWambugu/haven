// Starts a PayPal subscription ($1 a month, with 30 days free for a member who has not had their free month) for a pending order.
// The app opens the returned address; PayPal asks the member to approve, and paypal-webhook records it.
// Secrets (set by hand in Supabase): PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET. PAYPAL_ENV = "live" or "sandbox" (default sandbox). Optional: SITE_URL.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const base = () => (Deno.env.get('PAYPAL_ENV') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com')

async function token(): Promise<string | null> {
  const id = Deno.env.get('PAYPAL_CLIENT_ID'), secret = Deno.env.get('PAYPAL_CLIENT_SECRET')
  if (!id || !secret) return null
  const r = await fetch(`${base()}/v1/oauth2/token`, {
    method: 'POST', headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials',
  })
  if (!r.ok) return null
  return ((await r.json()) as { access_token?: string }).access_token ?? null
}

async function api(tok: string, path: string, body: unknown, requestId?: string) {
  const r = await fetch(`${base()}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(requestId ? { 'PayPal-Request-Id': requestId } : {}) },
    body: JSON.stringify(body),
  })
  return { ok: r.ok, json: (await r.json().catch(() => ({}))) as Record<string, any> }
}

const regular = (seq: number) => ({
  tenure_type: 'REGULAR', sequence: seq, total_cycles: 0,
  frequency: { interval_unit: 'MONTH', interval_count: 1 },
  pricing_scheme: { fixed_price: { value: '1.00', currency_code: 'USD' } },
})

// The product and its two plans are made once (the first checkout) and remembered in private.config.
async function plans(tok: string, admin: ReturnType<typeof createClient>): Promise<{ trial: string; paid: string } | null> {
  const env = Deno.env.get('PAYPAL_ENV') === 'live' ? 'live' : 'sandbox'
  const have = ((await admin.rpc('paypal_plans_get')).data ?? {}) as Record<string, string>
  if (have.env === env && have.plan_trial && have.plan_paid) return { trial: have.plan_trial, paid: have.plan_paid }
  const product = await api(tok, '/v1/catalogs/products', { name: 'Echo', description: 'Echo membership', type: 'SERVICE', category: 'SOFTWARE' })
  if (!product.ok || !product.json.id) return null
  const prefs = { auto_bill_outstanding: true, setup_fee: { value: '0', currency_code: 'USD' }, setup_fee_failure_action: 'CANCEL', payment_failure_threshold: 3 }
  const trial = await api(tok, '/v1/billing/plans', {
    product_id: product.json.id, name: 'Echo — $1 a month, first month free', status: 'ACTIVE', payment_preferences: prefs,
    billing_cycles: [{
      tenure_type: 'TRIAL', sequence: 1, total_cycles: 1, frequency: { interval_unit: 'MONTH', interval_count: 1 },
      pricing_scheme: { fixed_price: { value: '0', currency_code: 'USD' } },
    }, regular(2)],
  })
  const paid = await api(tok, '/v1/billing/plans', { product_id: product.json.id, name: 'Echo — $1 a month', status: 'ACTIVE', payment_preferences: prefs, billing_cycles: [regular(1)] })
  if (!trial.ok || !paid.ok || !trial.json.id || !paid.json.id) return null
  await admin.rpc('paypal_plans_set', { p_value: { env, product_id: product.json.id, plan_trial: trial.json.id, plan_paid: paid.json.id } })
  return { trial: trial.json.id, paid: paid.json.id }
}

function safeReturn(given: string | undefined, site: string): string {
  if (given && (given.startsWith(site) || given.startsWith('echo://'))) return given
  return `${site}/plans`
}
const withParam = (u: string, k: string, v: string) => u + (u.includes('?') ? '&' : '?') + `${k}=${encodeURIComponent(v)}`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ ok: false, code: 'method' }, 405)
  const url = Deno.env.get('SUPABASE_URL')!
  const user = await createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } }).auth.getUser()
  const uid = user.data.user?.id
  if (!uid) return reply({ ok: false, code: 'auth', error: 'Sign in first.' }, 401)
  if (!Deno.env.get('PAYPAL_CLIENT_ID') || !Deno.env.get('PAYPAL_CLIENT_SECRET')) return reply({ ok: false, code: 'unavailable', error: 'PayPal isn’t switched on yet.' })

  const { order_id, return_url } = (await req.json().catch(() => ({}))) as { order_id?: string; return_url?: string }
  if (!order_id) return reply({ ok: false, code: 'order', error: 'No order.' })
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const o = (await admin.rpc('provider_order', { p_order: order_id })).data as { ok: boolean; account?: string; status?: string; trial?: boolean }
  if (!o?.ok || o.account !== uid || o.status !== 'pending') return reply({ ok: false, code: 'gone', error: 'That checkout is no longer open.' })

  const fail = () => reply({ ok: false, code: 'provider', error: 'We couldn’t reach PayPal. Try again in a moment.' })
  try {
    const tok = await token()
    if (!tok) return fail()
    const p = await plans(tok, admin)
    if (!p) return fail()
    const site = (Deno.env.get('SITE_URL') ?? 'https://haven-three-xi.vercel.app').replace(/\/$/, '')
    const back = safeReturn(return_url, site)
    const sub = await api(tok, '/v1/billing/subscriptions', {
      plan_id: o.trial ? p.trial : p.paid,
      custom_id: `${uid}:${order_id}`,
      application_context: {
        brand_name: 'Echo', user_action: 'SUBSCRIBE_NOW', shipping_preference: 'NO_SHIPPING',
        return_url: withParam(withParam(back, 'paid', '1'), 'order', order_id), cancel_url: withParam(back, 'cancelled', '1'),
      },
    }, `echo-${order_id}`)
    const approve = (sub.json.links as { rel: string; href: string }[] | undefined)?.find((l) => l.rel === 'approve')?.href
    if (!sub.ok || !approve) return fail()
    return reply({ ok: true, url: approve })
  } catch (_e) {
    return fail()
  }
})

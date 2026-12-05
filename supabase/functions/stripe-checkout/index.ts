// Starts a card (Visa / Mastercard) checkout with Stripe for a member's pending order. The app opens the returned address.
// The plan is $1 a month. A member who has not had their free month starts with 30 days free (the card is saved, not charged).
// Secrets (set by hand in Supabase, never in code): STRIPE_SECRET_KEY. Optional: SITE_URL.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// Where Stripe may send the member back to: our site, or the app's own address.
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
  const key = Deno.env.get('STRIPE_SECRET_KEY')
  if (!key) return reply({ ok: false, code: 'unavailable', error: 'Card payments aren’t switched on yet.' })

  const { order_id, return_url } = (await req.json().catch(() => ({}))) as { order_id?: string; return_url?: string }
  if (!order_id) return reply({ ok: false, code: 'order', error: 'No order.' })
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const o = (await admin.rpc('provider_order', { p_order: order_id })).data as { ok: boolean; account?: string; status?: string; trial?: boolean }
  if (!o?.ok || o.account !== uid || o.status !== 'pending') return reply({ ok: false, code: 'gone', error: 'That checkout is no longer open.' })
  const me = (await admin.rpc('provider_member', { p_account: uid })).data as { ok: boolean; email?: string }

  const site = (Deno.env.get('SITE_URL') ?? 'https://haven-three-xi.vercel.app').replace(/\/$/, '')
  const back = safeReturn(return_url, site)
  const form = new URLSearchParams()
  form.set('mode', 'subscription')
  form.set('client_reference_id', order_id)
  if (me?.email) form.set('customer_email', me.email)
  form.set('success_url', withParam(withParam(back, 'paid', '1'), 'order', order_id))
  form.set('cancel_url', withParam(back, 'cancelled', '1'))
  form.set('line_items[0][quantity]', '1')
  form.set('line_items[0][price_data][currency]', 'usd')
  form.set('line_items[0][price_data][unit_amount]', '100')
  form.set('line_items[0][price_data][recurring][interval]', 'month')
  form.set('line_items[0][price_data][product_data][name]', 'Echo')
  form.set('metadata[account_id]', uid)
  form.set('metadata[order_id]', order_id)
  form.set('subscription_data[metadata][account_id]', uid)
  form.set('subscription_data[metadata][order_id]', order_id)
  if (o.trial) {
    form.set('subscription_data[trial_period_days]', '30')
    form.set('payment_method_collection', 'always')
  }
  try {
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `echo-checkout-${order_id}` },
      body: form,
    })
    const j = (await r.json()) as { url?: string; id?: string; error?: { message?: string } }
    if (!r.ok || !j.url) return reply({ ok: false, code: 'provider', error: 'We couldn’t reach the card checkout. Try again in a moment.' })
    return reply({ ok: true, url: j.url })
  } catch (_e) {
    return reply({ ok: false, code: 'provider', error: 'We couldn’t reach the card checkout. Try again in a moment.' })
  }
})

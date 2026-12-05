// Stripe tells us here when a card subscription starts, renews or stops. The address is public; every call is checked against the
// signing secret, so only Stripe can use it. Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
// In Stripe: Developers > Webhooks > add endpoint <project url>/functions/v1/stripe-webhook with the events
// checkout.session.completed, invoice.paid, customer.subscription.updated, customer.subscription.deleted.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ok = (body: unknown = { ok: true }, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const enc = new TextEncoder()

async function verify(body: string, header: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(',').map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)] }))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${body}`)))
  const hex = Array.from(sig).map((b) => b.toString(16).padStart(2, '0')).join('')
  // Stripe may send several v1 signatures while a secret is being rotated.
  return header.split(',').filter((p) => p.startsWith('v1=')).some((p) => {
    const given = p.slice(3)
    if (given.length !== hex.length) return false
    let diff = 0
    for (let i = 0; i < hex.length; i++) diff |= given.charCodeAt(i) ^ hex.charCodeAt(i)
    return diff === 0
  })
}

type Obj = Record<string, any>
const iso = (unix?: number | null) => (unix ? new Date(unix * 1000).toISOString() : null)

Deno.serve(async (req) => {
  if (req.method !== 'POST') return ok({ ok: false }, 405)
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET')
  if (!secret) return ok({ ok: false, code: 'unavailable' }, 503)
  const body = await req.text()
  if (!(await verify(body, req.headers.get('Stripe-Signature') ?? '', secret))) return ok({ ok: false, code: 'signature' }, 400)
  const event = JSON.parse(body) as { type: string; data: { object: Obj } }
  const o = event.data.object
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // The account and order are stored on the subscription when the checkout is made. Older events may not carry them: ask Stripe.
  async function subscriptionMeta(id: string): Promise<{ account?: string; order?: string; periodEnd?: string | null }> {
    const key = Deno.env.get('STRIPE_SECRET_KEY')
    if (!key) return {}
    const r = await fetch(`https://api.stripe.com/v1/subscriptions/${id}`, { headers: { Authorization: `Bearer ${key}` } })
    if (!r.ok) return {}
    const s = (await r.json()) as Obj
    return { account: s.metadata?.account_id, order: s.metadata?.order_id, periodEnd: iso(s.current_period_end ?? s.items?.data?.[0]?.current_period_end) }
  }

  try {
    if (event.type === 'checkout.session.completed' && o.mode === 'subscription') {
      // Only a free month starts here; a paid first month is recorded by invoice.paid.
      const account = o.metadata?.account_id as string | undefined
      if (!account || !o.subscription) return ok()
      const trialing = o.payment_status === 'no_payment_required'
      if (!trialing) return ok()
      const meta = await subscriptionMeta(o.subscription)
      await admin.rpc('provider_payment', {
        p_method: 'card', p_account: account, p_order: o.metadata?.order_id ?? null, p_sub: o.subscription,
        p_period_end: meta.periodEnd ?? new Date(Date.now() + 30 * 86400000).toISOString(), p_trial: true, p_ref: `stripe:cs:${o.id}`, p_usd_cents: 0,
      })
      await admin.rpc('provider_resumed', { p_account: account, p_sub: o.subscription })
    } else if (event.type === 'invoice.paid') {
      const paid = Number(o.amount_paid ?? 0)
      const sub = (o.subscription ?? o.parent?.subscription_details?.subscription) as string | undefined
      if (!(paid > 0) || !sub) return ok()
      let account = (o.subscription_details?.metadata?.account_id ?? o.parent?.subscription_details?.metadata?.account_id) as string | undefined
      let order = (o.subscription_details?.metadata?.order_id ?? o.parent?.subscription_details?.metadata?.order_id) as string | undefined
      let periodEnd = iso(o.lines?.data?.[0]?.period?.end)
      if (!account || !periodEnd) {
        const m = await subscriptionMeta(sub)
        account ??= m.account; order ??= m.order; periodEnd ??= m.periodEnd ?? null
      }
      if (!account) return ok({ ok: false, code: 'unknown_account' }, 200)
      await admin.rpc('provider_payment', {
        p_method: 'card', p_account: account, p_order: order ?? null, p_sub: sub,
        p_period_end: periodEnd ?? new Date(Date.now() + 30 * 86400000).toISOString(), p_trial: false, p_ref: `stripe:in:${o.id}`, p_usd_cents: paid,
      })
    } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      const account = o.metadata?.account_id as string | undefined
      if (!account) return ok()
      const stopped = event.type === 'customer.subscription.deleted' || o.cancel_at_period_end === true || o.status === 'canceled'
      if (stopped) await admin.rpc('provider_stopped', { p_account: account, p_sub: o.id })
      else if (o.status === 'active' || o.status === 'trialing') await admin.rpc('provider_resumed', { p_account: account, p_sub: o.id })
    }
  } catch (_e) {
    // Answer with an error so Stripe tries again later.
    return ok({ ok: false, code: 'retry' }, 500)
  }
  return ok()
})

// PayPal tells us here when a subscription starts, is paid, or stops. Every call is checked with PayPal before it is believed.
// Secrets: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID, PAYPAL_ENV ("live" or "sandbox").
// In PayPal (developer dashboard > your app > Webhooks) add <project url>/functions/v1/paypal-webhook with the events
// BILLING.SUBSCRIPTION.ACTIVATED, BILLING.SUBSCRIPTION.CANCELLED, BILLING.SUBSCRIPTION.SUSPENDED, BILLING.SUBSCRIPTION.EXPIRED, PAYMENT.SALE.COMPLETED.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ok = (body: unknown = { ok: true }, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const base = () => (Deno.env.get('PAYPAL_ENV') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com')
type Obj = Record<string, any>

async function token(): Promise<string | null> {
  const id = Deno.env.get('PAYPAL_CLIENT_ID'), secret = Deno.env.get('PAYPAL_CLIENT_SECRET')
  if (!id || !secret) return null
  const r = await fetch(`${base()}/v1/oauth2/token`, {
    method: 'POST', headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials',
  })
  return r.ok ? (((await r.json()) as Obj).access_token ?? null) : null
}

async function verified(tok: string, req: Request, event: Obj): Promise<boolean> {
  const id = Deno.env.get('PAYPAL_WEBHOOK_ID')
  if (!id) return false
  const h = (n: string) => req.headers.get(n) ?? ''
  const r = await fetch(`${base()}/v1/notifications/verify-webhook-signature`, {
    method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      auth_algo: h('paypal-auth-algo'), cert_url: h('paypal-cert-url'), transmission_id: h('paypal-transmission-id'),
      transmission_sig: h('paypal-transmission-sig'), transmission_time: h('paypal-transmission-time'), webhook_id: id, webhook_event: event,
    }),
  })
  return r.ok && ((await r.json()) as Obj).verification_status === 'SUCCESS'
}

const split = (custom?: string) => { const [account, order] = (custom ?? '').split(':'); return { account: account || undefined, order: order || undefined } }

Deno.serve(async (req) => {
  if (req.method !== 'POST') return ok({ ok: false }, 405)
  const event = (await req.json().catch(() => null)) as Obj | null
  if (!event?.event_type) return ok({ ok: false, code: 'body' }, 400)
  const tok = await token()
  if (!tok) return ok({ ok: false, code: 'unavailable' }, 503)
  if (!(await verified(tok, req, event))) return ok({ ok: false, code: 'signature' }, 400)
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const r = (event.resource ?? {}) as Obj

  async function subscription(id: string): Promise<Obj | null> {
    const x = await fetch(`${base()}/v1/billing/subscriptions/${id}`, { headers: { Authorization: `Bearer ${tok}` } })
    return x.ok ? ((await x.json()) as Obj) : null
  }

  try {
    const t = event.event_type as string
    if (t === 'BILLING.SUBSCRIPTION.ACTIVATED') {
      const { account, order } = split(r.custom_id)
      if (!account) return ok()
      const plans = ((await admin.rpc('paypal_plans_get')).data ?? {}) as Obj
      if (r.plan_id && r.plan_id === plans.plan_trial) {
        const next = r.billing_info?.next_billing_time as string | undefined
        // The free month is keyed on the PayPal subscription, so activating again after a pause never gives a second one.
        const res = (await admin.rpc('provider_payment', {
          p_method: 'paypal', p_account: account, p_order: order ?? null, p_sub: r.id,
          p_period_end: next ?? new Date(Date.now() + 30 * 86400000).toISOString(), p_trial: true, p_ref: `paypal:act:${r.id}`, p_usd_cents: 0,
        })).data as Obj
        if (res?.again) await admin.rpc('provider_resumed', { p_account: account, p_sub: r.id })
      } else {
        await admin.rpc('provider_resumed', { p_account: account, p_sub: r.id })
      }
    } else if (t === 'PAYMENT.SALE.COMPLETED') {
      const subId = r.billing_agreement_id as string | undefined
      if (!subId) return ok()
      const s = await subscription(subId)
      const { account, order } = split(s?.custom_id)
      if (!account) return ok()
      const cents = Math.round(Number(r.amount?.total ?? 0) * 100)
      if (!(cents > 0)) return ok()
      const next = s?.billing_info?.next_billing_time as string | undefined
      await admin.rpc('provider_payment', {
        p_method: 'paypal', p_account: account, p_order: order ?? null, p_sub: subId,
        p_period_end: next ?? new Date(Date.now() + 30 * 86400000).toISOString(), p_trial: false, p_ref: `paypal:sale:${r.id}`, p_usd_cents: cents,
      })
    } else if (t === 'BILLING.SUBSCRIPTION.CANCELLED' || t === 'BILLING.SUBSCRIPTION.SUSPENDED' || t === 'BILLING.SUBSCRIPTION.EXPIRED') {
      const { account } = split(r.custom_id)
      if (account) await admin.rpc('provider_stopped', { p_account: account, p_sub: r.id })
    }
  } catch (_e) {
    return ok({ ok: false, code: 'retry' }, 500)
  }
  return ok()
})

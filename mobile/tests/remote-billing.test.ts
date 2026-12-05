import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setClient } from '../src/backend/client'
import { Linking as RNLinking } from 'react-native'
import { loadPayments, remoteBilling, requestRefund, syncPlan, wait } from '../src/backend/remoteBilling'
import { stopPolling } from '../src/backend/remoteChat'
import { freshState, getDb, update } from '../src/store/db'
import { resetClock } from '../src/lib/clock'
import { DEFAULT_SETTINGS } from '../src/api/auth'
import type { Account } from '../src/api/types'

const iso = (d: number) => new Date(Date.now() + d * 86400_000).toISOString()
const SUB = { plan_id: 'monthly', started_at: iso(0), ends_at: iso(30), auto_renew: true, cancelled_at: null, method: 'mpesa', receipt_no: 'EC-123456' }
const PLANS = [{ id: 'daily', days: 1, price_kes: 100, enabled: true }, { id: 'monthly', days: 30, price_kes: 1800, enabled: true }, { id: 'yearly', days: 365, price_kes: 12000, enabled: false }]

interface Script { plan?: unknown; checkout?: unknown; pay?: unknown }

function fake(script: Script = {}) {
  const calls: { name: string; args?: Record<string, unknown> }[] = []
  setClient({
    rpc: async (name: string, args?: Record<string, unknown>) => {
      calls.push({ name, args })
      if (name === 'my_plan') return { data: script.plan ?? { ok: true, subscription: null, plans: PLANS }, error: null }
      if (name === 'start_checkout' || name === 'start_session_checkout') return { data: script.checkout ?? { ok: true, order_id: 'o-1', amount_kes: 1800, title: 'Monthly peer plan' }, error: null }
      if (name === 'simulate_payment') return { data: script.pay ?? { ok: true, receipt_no: 'EC-123456' }, error: null }
      return { data: { ok: true }, error: null }
    },
  } as unknown as SupabaseClient)
  return calls
}

/** In tests the stand-in remembers what was opened. */
const Linking = RNLinking as unknown as { opened: string[] }
const settle = () => new Promise<void>((r) => setTimeout(r, 5))

const member = { id: 'u1', standing: 'good', settings: DEFAULT_SETTINGS, public: { penName: 'Me' }, blocked: [] } as unknown as Account

beforeEach(() => {
  wait.ms = 0
  resetClock()
  update({ ...freshState(), account: member, signedIn: true } as never)
})
afterEach(() => stopPolling())

describe('syncing the plan', () => {
  it('shows the member’s plan and takes prices and lengths from the server', async () => {
    fake({ plan: { ok: true, subscription: SUB, plans: PLANS } })
    await syncPlan()
    expect(getDb().subscription).toMatchObject({ planId: 'monthly', autoRenew: true, receiptNo: 'EC-123456', method: 'mpesa' })
    const monthly = getDb().content.plans.find((p) => p.id === 'monthly')!
    expect(monthly).toMatchObject({ priceKes: 1800, days: 30, enabled: true })
    expect(monthly.label).toBe('Monthly')
    expect(getDb().content.plans.find((p) => p.id === 'yearly')!.enabled).toBe(false)
  })

  it('shows no plan when the server has none', async () => {
    update({ subscription: SUB as never })
    fake()
    await syncPlan()
    expect(getDb().subscription).toBeNull()
  })
})

describe('checkout and payment', () => {
  it('says why a session is cheaper when the therapist missed the last one', async () => {
    fake({ checkout: { ok: true, order_id: 'o-2', amount_kes: 1350, title: 'Session with Dr. Amina', discount_pct: 10, discount_note: 'Dr. Amina missed your last session' } })
    const r = await remoteBilling.createCheckout({ kind: 'session', therapistId: 't-amina', mode: 'chat', start: 1_900_000_000_000 })
    expect(r).toEqual({ ok: true, value: { title: 'Session with Dr. Amina (10% off because Dr. Amina missed your last session)', amountKes: 1350 } })
  })

  it('asks the server to open a checkout and keeps its order id and amount', async () => {
    const calls = fake()
    const r = await remoteBilling.createCheckout({ kind: 'plan', planId: 'monthly', autoRenew: true })
    expect(r).toEqual({ ok: true, value: { title: 'Monthly peer plan', amountKes: 1800, trial: false, amountUsdCents: null } })
    expect(calls.find((c) => c.name === 'start_checkout')?.args).toEqual({ p_plan: 'monthly', p_auto_renew: true })
    expect(getDb().checkout).toMatchObject({ id: 'o-1', amountKes: 1800 })
  })

  it('shows the server’s reason when a plan isn’t available', async () => {
    fake({ checkout: { ok: false, code: 'plan', error: 'That plan is not available.' } })
    expect(await remoteBilling.createCheckout({ kind: 'plan', planId: 'yearly', autoRenew: true })).toMatchObject({ ok: false, code: 'plan' })
    expect(getDb().checkout).toBeNull()
  })

  it('a payment that goes through gives the plan and clears the checkout', async () => {
    fake({ plan: { ok: true, subscription: SUB, plans: PLANS } })
    await remoteBilling.createCheckout({ kind: 'plan', planId: 'monthly', autoRenew: true })
    const r = await remoteBilling.pay('mpesa')
    expect(r).toEqual({ ok: true, receiptNo: 'EC-123456' })
    expect(getDb().checkout).toBeNull()
    expect(getDb().subscription?.planId).toBe('monthly')
  })

  it('reports a timeout, low balance, and payments not being switched on', async () => {
    fake({ pay: { ok: false, code: 'timeout', error: 'x' } })
    await remoteBilling.createCheckout({ kind: 'plan', planId: 'monthly', autoRenew: true })
    expect(await remoteBilling.pay('mpesa')).toEqual({ ok: false, failure: 'timeout' })
    fake({ pay: { ok: false, code: 'insufficient', error: 'x' } })
    expect(await remoteBilling.pay('mpesa')).toEqual({ ok: false, failure: 'insufficient' })
    fake({ pay: { ok: false, code: 'unavailable', error: 'Payments aren’t switched on yet.' } })
    expect(await remoteBilling.pay('card')).toEqual({ ok: false, failure: 'unavailable' })
    expect(getDb().subscription).toBeNull()
  })

  it('the demo "fail the next payment" switch still works', async () => {
    const calls = fake()
    await remoteBilling.createCheckout({ kind: 'plan', planId: 'monthly', autoRenew: true })
    update((s) => ({ demo: { ...s.demo, failNextPayment: true } }))
    await remoteBilling.pay('mpesa')
    expect(calls.find((c) => c.name === 'simulate_payment')?.args).toMatchObject({ p_outcome: 'timeout' })
    expect(getDb().demo.failNextPayment).toBe(false)
  })

  it('leaving checkout cancels the order on the server', async () => {
    const calls = fake()
    await remoteBilling.createCheckout({ kind: 'plan', planId: 'monthly', autoRenew: true })
    remoteBilling.cancelCheckout()
    expect(getDb().checkout).toBeNull()
    expect(calls.find((c) => c.name === 'cancel_checkout')?.args).toEqual({ p_order: 'o-1' })
  })
})

describe('managing the plan', () => {
  it('cancelling and renewing show at once and tell the server', async () => {
    update({ subscription: { planId: 'monthly', startedAt: 0, endsAt: Date.now() + 1e9, autoRenew: true, cancelledAt: null, method: 'mpesa', receiptNo: 'x' } } as never)
    const calls = fake({ plan: { ok: true, subscription: { ...SUB, auto_renew: false, cancelled_at: iso(0) }, plans: PLANS } })
    remoteBilling.cancelPlan()
    expect(getDb().subscription?.autoRenew).toBe(false)
    await settle()
    expect(calls.some((c) => c.name === 'cancel_plan')).toBe(true)
    remoteBilling.setAutoRenew(true)
    await settle()
    expect(calls.find((c) => c.name === 'set_auto_renew')?.args).toEqual({ p_on: true })
  })
})

describe('payments and refunds', () => {
  it('lists recent payments, or says it could not', async () => {
    const pay = { id: 'o1', title: 'Monthly plan', amountKes: 1500, receiptNo: 'T-1', paidAt: 1, refundable: true, refund: null }
    setClient({ rpc: async () => ({ data: { ok: true, payments: [pay] }, error: null }) } as unknown as SupabaseClient)
    expect(await loadPayments()).toEqual([pay])
    setClient({ rpc: async () => ({ data: null, error: { message: 'offline' } }) } as unknown as SupabaseClient)
    expect(await loadPayments()).toBeNull()
  })

  it('sends the request and shows the server’s refusal', async () => {
    const calls = fake()
    expect((await requestRefund('o1', 'Charged twice by mistake')).ok).toBe(true)
    expect(calls.find((c) => c.name === 'request_refund')?.args).toEqual({ p_order: 'o1', p_reason: 'Charged twice by mistake' })
    setClient({ rpc: async () => ({ data: { ok: false, code: 'late', error: 'Refunds can be asked for within 14 days of paying.' }, error: null }) } as unknown as SupabaseClient)
    const r = await requestRefund('o1', 'Charged twice by mistake')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('late')
  })
})

describe('the therapy discount', () => {
  it('shows the discounted price from the server and says where the discount comes from', async () => {
    update({ ...freshState(), account: { settings: { ...DEFAULT_SETTINGS } } as unknown as Account } as never)
    fake({ checkout: { ok: true, order_id: 'o-2', amount_kes: 1350, list_kes: 1500, discount_pct: 10, title: 'Session with Dr. Amina Otieno' } })
    const r = await remoteBilling.createCheckout({ kind: 'session', therapistId: 't-amina', mode: 'chat', start: Date.now() + 86400_000 } as never)
    expect(r.ok && r.value).toEqual({ title: 'Session with Dr. Amina Otieno (10% off with your plan)', amountKes: 1350 })
  })

  it('leaves the title alone when there is no discount', async () => {
    update({ ...freshState(), account: { settings: { ...DEFAULT_SETTINGS } } as unknown as Account } as never)
    fake({ checkout: { ok: true, order_id: 'o-3', amount_kes: 1500, discount_pct: 0, title: 'Session with Dr. Amina Otieno' } })
    const r = await remoteBilling.createCheckout({ kind: 'session', therapistId: 't-amina', mode: 'chat', start: Date.now() + 86400_000 } as never)
    expect(r.ok && r.value.title).toBe('Session with Dr. Amina Otieno')
  })
})

describe('paying with M-Pesa', () => {
  function live(opts: { start?: unknown; check?: unknown; statuses?: Record<string, unknown>[] }) {
    const calls: { name: string; args?: Record<string, unknown> }[] = []
    const fns: { action: string }[] = []
    const queue = [...(opts.statuses ?? [])]
    setClient({
      functions: {
        invoke: async (_n: string, o: { body: { action: string } }) => {
          fns.push({ action: o.body.action })
          return { data: o.body.action === 'start' ? opts.start ?? { ok: true, state: 'pending' } : opts.check ?? { ok: true, state: 'pending' }, error: null }
        },
      },
      rpc: async (name: string, args?: Record<string, unknown>) => {
        calls.push({ name, args })
        if (name === 'order_status') return { data: { ok: true, ...(queue.length > 1 ? queue.shift() : queue[0] ?? { status: 'pending' }) }, error: null }
        if (name === 'my_plan') return { data: { ok: true, subscription: null, plans: PLANS }, error: null }
        return { data: { ok: true }, error: null }
      },
    } as unknown as SupabaseClient)
    return { calls, fns }
  }
  const setup = () => {
    update({ ...freshState(), account: { settings: { ...DEFAULT_SETTINGS } } as unknown as Account, checkout: { id: 'o-1', item: { kind: 'plan', planId: 'monthly', autoRenew: true }, amountKes: 1800, createdAt: Date.now() } } as never)
    wait.ms = 0
    wait.pollMs = 0
    wait.maxMs = 2000
  }

  it('waits for the prompt to be answered, then gives the receipt', async () => {
    setup()
    const f = live({ statuses: [{ status: 'pending' }, { status: 'paid', receipt_no: 'EC-777777' }] })
    const r = await remoteBilling.pay('mpesa')
    expect(r).toEqual({ ok: true, receiptNo: 'EC-777777', sessionId: undefined })
    expect(f.fns[0].action).toBe('start')
    expect(f.calls.some((c) => c.name === 'simulate_payment')).toBe(false)
    expect(getDb().checkout).toBeNull()
  })

  it('says so when there is not enough money, or the prompt is cancelled', async () => {
    setup()
    live({ statuses: [{ status: 'failed', failure: 'insufficient' }] })
    expect(await remoteBilling.pay('mpesa')).toEqual({ ok: false, failure: 'insufficient' })
    setup()
    live({ statuses: [{ status: 'failed', failure: 'cancelled' }] })
    expect(await remoteBilling.pay('mpesa')).toEqual({ ok: false, failure: 'cancelled' })
  })

  it('falls back to the test payment when M-Pesa is not set up on the server', async () => {
    setup()
    const f = live({ start: { ok: false, code: 'unavailable' } })
    await remoteBilling.pay('mpesa')
    expect(f.calls.some((c) => c.name === 'simulate_payment')).toBe(true)
  })

  it('does not wait for ever', async () => {
    setup()
    wait.maxMs = 30
    live({ statuses: [{ status: 'pending' }] })
    expect(await remoteBilling.pay('mpesa')).toEqual({ ok: false, failure: 'timeout' })
  })

  it('reports a time taken while paying from the direct check', async () => {
    setup()
    live({ statuses: [{ status: 'pending' }], check: { ok: true, state: 'failed', failure: 'taken' } })
    expect(await remoteBilling.pay('mpesa')).toEqual({ ok: false, failure: 'taken' })
  })

})

describe('the free month and the card and PayPal checkouts', () => {
  const FREE = { ok: true, order_id: 'o-9', amount_kes: 131, amount_usd_cents: 100, kes_per_usd: 130.16, trial: true, trial_days: 30, title: 'Echo plan' }
  function wire(opts: { fn?: Record<string, unknown>; statuses?: Record<string, unknown>[]; manage?: Record<string, unknown> | 'down'; rpcs?: Record<string, unknown> } = {}) {
    const calls: { name: string; args?: Record<string, unknown> }[] = []
    const fns: { name: string; body: Record<string, unknown> }[] = []
    const queue = [...(opts.statuses ?? [])]
    setClient({
      functions: {
        invoke: async (name: string, o: { body: Record<string, unknown> }) => {
          fns.push({ name, body: o.body })
          if (name === 'billing-manage') return opts.manage === 'down' ? { data: null, error: new Error('down') } : { data: opts.manage ?? { ok: true }, error: null }
          return { data: opts.fn ?? { ok: true, url: 'https://pay.example/session' }, error: null }
        },
      },
      rpc: async (name: string, args?: Record<string, unknown>) => {
        calls.push({ name, args })
        if (opts.rpcs && name in opts.rpcs) return { data: opts.rpcs[name], error: null }
        if (name === 'order_status') return { data: { ok: true, ...(queue.length > 1 ? queue.shift() : queue[0] ?? { status: 'pending' }) }, error: null }
        if (name === 'start_checkout') return { data: FREE, error: null }
        if (name === 'my_plan') return { data: { ok: true, subscription: null, plans: PLANS, trial_available: false, kes_per_usd: 130.16 }, error: null }
        return { data: { ok: true }, error: null }
      },
    } as unknown as SupabaseClient)
    return { calls, fns }
  }
  const open = async () => {
    update({ ...freshState(), account: { settings: { ...DEFAULT_SETTINGS }, private: { phone: '+254712345678' } } as unknown as Account } as never)
    wait.ms = 0
    wait.pollMs = 0
    wait.providerMaxMs = 2000
    return remoteBilling.createCheckout({ kind: 'plan', planId: 'base', autoRenew: true })
  }

  it('keeps the dollar price, the shilling price and the free month from the server', async () => {
    wire()
    const r = await open()
    expect(r).toEqual({ ok: true, value: { title: 'Echo plan', amountKes: 131, trial: true, amountUsdCents: 100 } })
    expect(getDb().checkout).toMatchObject({ id: 'o-9', amountKes: 131, trial: true, amountUsdCents: 100 })
    expect(getDb().billingInfo).toEqual({ trialAvailable: true, kesPerUsd: 130.16 })
  })

  it('starts the free month by M-Pesa without a payment, with the number on the account', async () => {
    const w = wire({ rpcs: { start_trial: { ok: true, receipt_no: 'FREE-123456' } } })
    await open()
    const r = await remoteBilling.pay('mpesa')
    expect(r).toEqual({ ok: true, receiptNo: 'FREE-123456' })
    expect(w.calls.find((c) => c.name === 'start_trial')?.args).toEqual({ p_order: 'o-9', p_phone: '+254712345678' })
    expect(w.fns.some((f) => f.name === 'mpesa-pay')).toBe(false)
    expect(getDb().checkout).toBeNull()
  })

  it('uses the number the member typed when there is none on the account', async () => {
    const w = wire({ rpcs: { start_trial: { ok: true, receipt_no: 'FREE-1' } } })
    await open()
    await remoteBilling.pay('mpesa', '+254722000111')
    expect(w.calls.find((c) => c.name === 'start_trial')?.args).toMatchObject({ p_phone: '+254722000111' })
  })

  it('says why the free month was refused', async () => {
    wire({ rpcs: { start_trial: { ok: false, code: 'used', error: 'That M-Pesa number has already had a free month.' } } })
    await open()
    expect(await remoteBilling.pay('mpesa')).toMatchObject({ ok: false, message: 'That M-Pesa number has already had a free month.' })
    expect(getDb().checkout).not.toBeNull()
  })

  it.each([['card', 'stripe-checkout'], ['paypal', 'paypal-checkout']] as const)('%s opens the provider’s page and waits until it confirms', async (method, fn) => {
    const w = wire({ statuses: [{ status: 'pending' }, { status: 'paid', receipt_no: 'FREE-777777' }] })
    Linking.opened.length = 0
    await open()
    const r = await remoteBilling.pay(method)
    expect(r).toEqual({ ok: true, receiptNo: 'FREE-777777' })
    expect(w.fns[0]).toEqual({ name: fn, body: { order_id: 'o-9' } })
    expect(Linking.opened).toEqual(['https://pay.example/session'])
    expect(getDb().checkout).toBeNull()
  })

  it('uses the test payment when card or PayPal payments are not set up', async () => {
    const w = wire({ fn: { ok: false, code: 'unavailable' } })
    await open()
    await remoteBilling.pay('card')
    await open()
    await remoteBilling.pay('paypal')
    expect(w.calls.filter((c) => c.name === 'simulate_payment').map((c) => c.args?.p_method)).toEqual(['card', 'paypal'])
  })

  it('reports a declined payment and a closed checkout', async () => {
    wire({ statuses: [{ status: 'failed' }] })
    await open()
    expect(await remoteBilling.pay('card')).toEqual({ ok: false, failure: 'declined' })
    wire({ statuses: [{ status: 'cancelled' }] })
    expect(await remoteBilling.pay('paypal')).toEqual({ ok: false, failure: 'cancelled' })
  })

  it('stops waiting when the member backs out', async () => {
    wire()
    await open()
    wait.pollMs = 20
    const paying = remoteBilling.pay('card')
    remoteBilling.cancelCheckout()
    expect(await paying).toEqual({ ok: false, failure: 'cancelled' })
  })

  it('does not wait for ever for the provider', async () => {
    wire()
    await open()
    wait.providerMaxMs = 30
    wait.pollMs = 5
    expect(await remoteBilling.pay('paypal')).toEqual({ ok: false, failure: 'timeout' })
  })

  it('stopping renewal changes the card subscription first, then Echo', async () => {
    update({ subscription: { planId: 'base', startedAt: 0, endsAt: Date.now() + 1e9, autoRenew: true, cancelledAt: null, method: 'card', receiptNo: 'x' } } as never)
    const w = wire()
    remoteBilling.cancelPlan()
    await settle()
    expect(w.fns.find((f) => f.name === 'billing-manage')?.body).toEqual({ action: 'stop' })
    expect(w.calls.some((c) => c.name === 'cancel_plan')).toBe(true)
  })

  it('undoes the choice and says so when the card provider cannot be reached', async () => {
    update({ subscription: { planId: 'base', startedAt: 0, endsAt: Date.now() + 1e9, autoRenew: true, cancelledAt: null, method: 'paypal', receiptNo: 'x' } } as never)
    const w = wire({ manage: { ok: false, code: 'provider', error: 'x' } })
    remoteBilling.setAutoRenew(false)
    await settle()
    expect(w.calls.some((c) => c.name === 'set_auto_renew')).toBe(false)
    expect(w.calls.some((c) => c.name === 'my_plan')).toBe(true)
  })

  it('an M-Pesa member has no provider to stop, even when the function is unreachable', async () => {
    update({ subscription: { planId: 'base', startedAt: 0, endsAt: Date.now() + 1e9, autoRenew: true, cancelledAt: null, method: 'mpesa', receiptNo: 'x' } } as never)
    const w = wire({ manage: 'down' })
    remoteBilling.cancelPlan()
    await settle()
    expect(w.calls.some((c) => c.name === 'cancel_plan')).toBe(true)
  })
})

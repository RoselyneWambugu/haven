import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import { PLANS } from '../src/data/help'
import { resetClock } from '../src/lib/clock'
import { planKes, planPriceLabel, usd } from '../src/lib/plan'
import { freshState, getDb, update } from '../src/store/db'

describe('the one plan: $1 a month', () => {
  it('is the only plan switched on, and it is priced in dollars', () => {
    const on = getDb().content.plans.filter((p) => p.enabled)
    expect(on.map((p) => p.id)).toEqual(['base'])
    expect(PLANS.find((p) => p.id === 'base')).toMatchObject({ priceUsdCents: 100, days: 30 })
  })

  it('writes dollars plainly', () => {
    expect(usd(100)).toBe('$1')
    expect(usd(150)).toBe('$1.50')
    expect(usd(5)).toBe('$0.05')
  })

  it('turns the dollar price into shillings at the day’s rate, rounding up', () => {
    const base = PLANS.find((p) => p.id === 'base')!
    expect(planKes(base, 130.16)).toBe(131)
    expect(planKes(base, 129)).toBe(129)
    expect(planKes({ priceKes: 1500, priceUsdCents: null }, 130)).toBe(1500)
    expect(planKes({ priceKes: null, priceUsdCents: null }, 130)).toBeNull()
  })

  it('names the price in dollars, or in shillings for an older plan', () => {
    expect(planPriceLabel({ priceKes: 130, priceUsdCents: 100, period: 'per month' }, 'KES 131')).toBe('$1 a month')
    expect(planPriceLabel({ priceKes: 1500, priceUsdCents: null, period: 'per month' }, 'KES 1,500')).toBe('KES 1,500 per month')
  })
})

describe('the free first month (demo)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetClock()
    update(freshState())
    api.auth.submitDetails({ fullName: 'Amina Otieno', dob: '14/03/1998', email: 'amina@example.com', password: 'Fern2026a' })
    api.auth.acceptConsents()
    const otp = api.auth.requestOtp('register')
    if (!otp.ok) throw new Error('otp')
    api.auth.verifyOtp(otp.value.demoCode)
    api.auth.saveProfileDraft({ penName: 'QuietHeron', avatar: 'moon', languages: ['English'] })
    api.auth.completeRegistration('web')
  })

  async function buy(method: 'mpesa' | 'card' | 'paypal') {
    const p = api.billing.pay(method)
    await vi.advanceTimersByTimeAsync(3000)
    return p
  }

  it('offers the free month to a new member and converts the price at the stored rate', () => {
    update((s) => ({ billingInfo: { ...s.billingInfo, kesPerUsd: 130.16 } }))
    const r = api.billing.createCheckout({ kind: 'plan', planId: 'base', autoRenew: true })
    expect(r).toMatchObject({ ok: true, value: { trial: true, amountKes: 131, amountUsdCents: 100 } })
    expect(getDb().checkout).toMatchObject({ trial: true, amountUsdCents: 100 })
  })

  it.each(['mpesa', 'card', 'paypal'] as const)('starts a free month with %s, once', async (method) => {
    api.billing.createCheckout({ kind: 'plan', planId: 'base', autoRenew: true })
    expect(await buy(method)).toMatchObject({ ok: true })
    expect(getDb().subscription).toMatchObject({ planId: 'base', method, trial: true, autoRenew: true })
    expect(getDb().billingInfo.trialAvailable).toBe(false)
    // Buying again later is a paid month, not a second free one.
    api.billing.createCheckout({ kind: 'plan', planId: 'base', autoRenew: true })
    expect(getDb().checkout?.trial).toBe(false)
    expect(await buy(method)).toMatchObject({ ok: true })
    expect(getDb().subscription?.trial).toBe(false)
  })

  it('does not offer the older plans', () => {
    for (const id of ['daily', 'monthly', 'yearly'] as const) {
      expect(api.billing.createCheckout({ kind: 'plan', planId: id, autoRenew: true })).toMatchObject({ ok: false })
    }
  })
})

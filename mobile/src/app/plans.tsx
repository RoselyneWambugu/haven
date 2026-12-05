import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api } from '@/api'
import { REMOTE } from '@/backend/client'
import { syncPlan } from '@/backend/remoteBilling'
import { Button } from '@/components/Button'
import { Badge } from '@/components/Controls'
import { Icon } from '@/components/Icon'
import { Screen, TopBar } from '@/components/Layout'
import { Banner, Card } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { now } from '@/lib/clock'
import { kes } from '@/lib/money'
import { go } from '@/lib/nav'
import { FREE_ITEMS, planIncludes, planKes, planState, usd } from '@/lib/plan'
import { dayLong } from '@/lib/time'
import { useDb } from '@/store/db'
import { colors } from '@/theme'
import { PageHero } from '@/components/PageHero'

/**
 * Join Echo. There is one plan: $1 a month, with the first month free. The shilling amount follows the day's exchange rate.
 * Urgent help and the help centre are free, and the screen says so.
 */
export default function Plans() {
  const plans = useDb((s) => s.content.plans)
  const plan = plans.find((p) => p.enabled) ?? plans[0]
  const info = useDb((s) => s.billingInfo)
  const sub = useDb((s) => s.subscription)
  const [error, setError] = useState<string | null>(null)
  const state = planState(sub, now())
  const current = sub && state !== 'none' && state !== 'lapsed'
  const free = info.trialAvailable && !sub
  const dollars = plan.priceUsdCents != null ? usd(plan.priceUsdCents) : null
  const inKes = planKes(plan, info.kesPerUsd)

  // The rate and the free month come from the server, so ask for the latest when the screen opens.
  useEffect(() => {
    if (REMOTE) void syncPlan()
  }, [])

  return (
    <Screen
      testID="plans"
      header={<TopBar back />}
      footer={
        <Button
          testID="plans-continue"
          label={free ? 'Start your free month' : dollars ? `Continue · ${dollars} a month` : 'Continue'}
          onPress={async () => {
            const r = await api.billing.createCheckout({ kind: 'plan', planId: plan.id, autoRenew: true })
            if (!r.ok) return setError(r.error)
            go('/checkout')
          }}
        />
      }
    >
      <PageHero scene="hills-dawn" note="A gentle start" height={104} />
      <Text variant="title">Join Echo</Text>
      <Text variant="body" muted>
        One plan opens the whole of Echo: peer chat, the Community, support spaces, group chats and booking a therapist. Therapist sessions are paid for one at a time.
      </Text>
      {current && sub ? (
        <Banner testID="plans-current" tone="green" icon="check" title="You already have a plan">
          {sub.trial ? 'Your free month' : 'Your plan'} runs until {dayLong(sub.endsAt)}. Pay again to add another month.
        </Banner>
      ) : null}
      <View testID={`plan-${plan.id}`} style={{ borderRadius: 24, padding: 20, gap: 6, backgroundColor: colors.fern, borderWidth: 1.5, borderColor: colors.sun }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="h2" color={colors.paper} style={{ flex: 1 }}>
            {plan.label}
          </Text>
          {free ? <Badge tone="sun" label="First month free" /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text testID="plans-price" variant="display" color={colors.paper} style={{ fontSize: 34, lineHeight: 38 }}>
            {dollars ?? kes(inKes)}
          </Text>
          <Text variant="small" color={colors.lichen}>
            {plan.period.replace('per ', 'a ')}
          </Text>
        </View>
        {dollars ? (
          <Text testID="plans-kes" variant="small" color={colors.lichen}>
            About {kes(inKes)} a month at today’s rate. M-Pesa is charged in shillings; card and PayPal are charged {dollars}.
          </Text>
        ) : null}
      </View>
      {free ? (
        <Banner testID="plans-trial-note" tone="green" icon="check" title="Your first month is free">
          You add M-Pesa, a card or PayPal now and pay nothing today. After 30 days Echo renews at {dollars ?? kes(inKes)} a month unless you cancel first. You can cancel any time in My plan, and we remind you before the first payment.
        </Banner>
      ) : (
        <Text variant="small" muted>
          Renews every month until you cancel. Cancel any time in My plan and keep full access until the end of what you paid for.
        </Text>
      )}
      <Card testID="plans-includes">
        <Text variant="h3">{plan.label} includes</Text>
        {planIncludes(plan).map((x) => (
          <View key={x} style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Icon name="check" size={16} color={colors.moss} />
            <Text variant="small" style={{ flex: 1 }}>
              {x}
            </Text>
          </View>
        ))}
      </Card>
      <Card tone="lichen">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="h3">Always free</Text>
          <Badge label="No plan needed" />
        </View>
        {FREE_ITEMS.map((x) => (
          <View key={x} style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Icon name="check" size={16} color={colors.mossDeep} />
            <Text variant="small" style={{ flex: 1 }}>
              {x}
            </Text>
          </View>
        ))}
      </Card>
      {error ? <Banner tone="clay">{error}</Banner> : null}
    </Screen>
  )
}

import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api } from '@/api'
import { Avatar, Ripple } from '@/components/Art'
import { Button } from '@/components/Button'
import { Dice } from '@/components/Dice'
import { Screen, TopBar } from '@/components/Layout'
import { Banner, Card } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { now } from '@/lib/clock'
import { ageBandLabel } from '@/lib/identity'
import { go, goBack, replace } from '@/lib/nav'
import { planState } from '@/lib/plan'
import { useDb } from '@/store/db'
import { useNow } from '@/store/useNow'
import { colors } from '@/theme'
import { PageHero } from '@/components/PageHero'

/**
 * Matching (PRD MAT-1 to MAT-8). Starts a search on arrival if one isn't running,
 * shows a calm waiting state, then reveals the person with pen name, avatar, languages and age range only.
 */
export default function Match() {
  const state = useDb((s) => s.match)
  const conversations = useDb((s) => s.conversations)
  const sub = useDb((s) => s.subscription)
  const open = useDb((s) => s.account?.public.openToChats ?? true)
  const [error, setError] = useState<{ text: string; code?: string } | null>(null)
  const clock = useNow(5000)

  useEffect(() => {
    if (state.state === 'idle') {
      void Promise.resolve(api.match.start()).then((r) => {
        if (!r.ok) setError({ text: r.error, code: r.code })
      })
    }
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const found = state.state === 'found' ? conversations.find((c) => c.id === state.conversationId) : null
  const needsPlan = planState(sub, now()) === 'none' || planState(sub, now()) === 'lapsed'

  if (found?.peer) {
    const p = found.peer
    return (
      <Screen
        testID="match-found"
        header={<TopBar logo />}
        footer={
          <>
            <Button
              testID="match-say-hello"
              label="Say hello"
              onPress={() => {
                api.match.acknowledgeFound()
                replace(`/chat/${found.id}`)
              }}
            />
            <Button
              testID="match-not-now"
              variant="ghost"
              label="Not now"
              onPress={() => {
                api.match.acknowledgeFound()
                goBack('/chats')
              }}
            />
          </>
        }
      >
        <PageHero scene="sea-day" note="A kind hello" height={96} />
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 8 }}>
          <Dice rolling={false} size={52} />
          <Text variant="small" muted>
            You’re matched with
          </Text>
          <Avatar kind={p.avatar} size={96} />
          <Text variant="title" align="center">
            {p.penName}
          </Text>
        </View>
        <Card tone="lichen">
          <Text variant="small">Speaks {p.languages.join(', ')}</Text>
          <Text variant="small">Age range {ageBandLabel(p.ageBand)}</Text>
          <Text variant="caption" muted style={{ marginTop: 6 }}>
            We matched you on language and age range. That is all they know about you too.
          </Text>
        </Card>
        <Banner tone="green" icon="shield">
          No links, phone numbers or addresses can be sent here. Report or block at any time from the chat.
        </Banner>
      </Screen>
    )
  }

  if (error || state.state === 'paused') {
    const text = error?.text ?? 'Matching is paused.'
    const code = error?.code ?? 'paused-matching'
    return (
      <Screen testID="match-blocked" header={<TopBar back />}>
        <Text variant="title">We couldn’t start a search</Text>
        <Banner tone="sun" icon="lock">
          {text}
        </Banner>
        {code === 'chat-limit' ? <Button testID="match-go-chats" label="Go to my chats" onPress={() => goBack('/chats')} /> : null}
        {code === 'needs-plan' || (needsPlan && state.state !== 'paused' && code !== 'chat-limit') ? <Button testID="match-see-plans" label="See plans" onPress={() => go('/plans')} /> : null}
        {code !== 'chat-limit' && (code === 'paused-matching' || state.state === 'paused' || !open) ? (
          <Button
            testID="match-resume"
            label="Turn matching back on"
            onPress={async () => {
              api.match.setOpenToChats(true)
              setError(null)
              const r = await api.match.start()
              if (!r.ok) setError({ text: r.error, code: r.code })
            }}
          />
        ) : null}
      </Screen>
    )
  }

  if (state.state === 'none') {
    return (
      <Screen
        testID="match-none"
        header={<TopBar back />}
        footer={
          <>
            <Button
              testID="match-look-again"
              label="Look again"
              onPress={async () => {
                api.match.acknowledgeNone()
                const r = await api.match.start()
                if (!r.ok) setError({ text: r.error, code: r.code })
              }}
            />
            <Button testID="match-none-back" variant="ghost" label="Back to my chats" onPress={() => { api.match.acknowledgeNone(); goBack('/chats') }} />
          </>
        }
      >
        <View style={{ alignItems: 'center', gap: 12, paddingTop: 16 }}>
          <Dice rolling={false} size={56} />
        </View>
        <Text variant="title" align="center">
          No one is free right now
        </Text>
        <Text variant="body" muted align="center">
          We looked for half an hour and nobody who speaks your language and is in a similar age range was free. People come and go through the day.
        </Text>
        <Banner tone="green" icon="clock">
          Try again in a little while. Evenings are usually busier. You don’t need to refresh anything: while you’re searching, Echo keeps checking for you.
        </Banner>
      </Screen>
    )
  }

  return (
    <Screen
      testID="match-searching"
      header={<TopBar back />}
      footer={
        <>
          <Button
            testID="match-stop"
            variant="ghost"
            label="Stop looking"
            onPress={() => {
              api.match.cancelSearch()
              goBack('/chats')
            }}
          />
          <Text variant="caption" muted align="center">
            You can leave this screen. We’ll tell you when you’re matched.
          </Text>
        </>
      }
    >
      <View style={{ height: 240, alignItems: 'center', justifyContent: 'center', marginTop: 20 }}>
        <Ripple size={190} color={colors.lichenDeep} />
        <Dice rolling />
      </View>
      <Text variant="title" align="center">
        Rolling the dice
      </Text>
      <Text variant="h3" align="center" muted>
        Finding someone for you
      </Text>
      <Text variant="body" muted align="center">
        We’re looking for a person who speaks your language and is in a similar age range. It can take a little while.
      </Text>
      {state.state === 'searching' && clock - state.startedAt >= 2 * 60_000 ? (
        <Banner testID="match-still-looking" tone="sun" icon="clock" title="No one is free just yet">
          That can happen when it’s quiet. You don’t need to refresh: Echo keeps checking and will tell you the moment someone is. If nobody turns up in 30 minutes, we’ll say so.
        </Banner>
      ) : null}
    </Screen>
  )
}

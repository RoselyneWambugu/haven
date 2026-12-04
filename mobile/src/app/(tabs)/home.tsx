import { Pressable, View } from 'react-native'
import { api } from '@/api'
import { Avatar, Face, type Mood } from '@/components/Art'
import { Button } from '@/components/Button'
import { Badge } from '@/components/Controls'
import { Icon } from '@/components/Icon'
import { Photo } from '@/components/Photo'
import { Doodle, Sketch } from '@/components/Sketch'
import { sketchFor } from '@/lib/sketches'
import { HelpIcon, Screen, TopBar } from '@/components/Layout'
import { Banner, Card } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { now } from '@/lib/clock'
import { go } from '@/lib/nav'
import { planState } from '@/lib/plan'
import { dayAndClock, eat } from '@/lib/time'
import { THERAPISTS } from '@/data/seed'
import { useDb } from '@/store/db'
import { colors, font } from '@/theme'

const MOODS: { value: Mood; label: string }[] = [
  { value: 1, label: 'Very low' },
  { value: 2, label: 'Low' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
]

function greeting(): string {
  const h = eat(now()).hour
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Home() {
  const account = useDb((s) => s.account)
  const sub = useDb((s) => s.subscription)
  const sessions = useDb((s) => s.sessions)
  const conversations = useDb((s) => s.conversations)
  const match = useDb((s) => s.match)
  const posts = useDb((s) => s.posts)

  const plan = planState(sub, now())
  const next = sessions.filter((x) => x.status === 'booked' && x.end > now()).sort((a, b) => a.start - b.start)[0]
  const therapist = next ? THERAPISTS.find((t) => t.id === next.therapistId) : null
  const live = conversations.filter((c) => !c.archived && !c.ended)
  const unread = live.reduce((n, c) => n + c.unread, 0)
  const highlight = plan === 'none' || plan === 'lapsed' ? undefined : posts.filter((p) => p.status === 'published' && !p.mine && !p.space).sort((a, b) => b.supports - a.supports)[0]
  const moodOn = useDb((s) => s.content.flags.moodCheckin)
  const mood = account?.mood && now() - account.mood.at < 24 * 3600_000 ? account.mood.value : null

  return (
    <Screen tab testID="home" header={<TopBar avatar urgent={false} right={<HelpIcon />} />}>
      <Sketch testID="home-sketch-top" text={sketchFor('home-top', now())} deco="arrow" tilt={-3} size={24} />
      <View>
        <Text variant="title">
          {greeting()}, {account?.public.penName ?? ''}
        </Text>
        <Text variant="body" muted>
          How are you feeling today?
        </Text>
      </View>

      {moodOn ? (
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessibilityRole="radiogroup">
        {MOODS.map((m) => (
          <Pressable
            key={m.value}
            testID={`mood-${m.value}`}
            accessibilityRole="radio"
            accessibilityLabel={m.label}
            accessibilityState={{ checked: mood === m.value }}
            onPress={() => api.auth.setMood(m.value)}
            style={{ alignItems: 'center', gap: 4, minWidth: 56 }}
          >
            <Face mood={m.value} selected={mood === m.value} />
            <Text variant="caption" muted>
              {m.label}
            </Text>
          </Pressable>
        ))}
      </View>
      ) : null}
      {moodOn && mood !== null && mood <= 2 ? (
        <Banner tone="green" icon="heart" title="That sounds hard">
          You don’t have to carry it alone. A therapist or a peer can listen.
        </Banner>
      ) : null}

      {plan === 'none' || plan === 'lapsed' ? (
        <Card tone="cocoa" testID="home-plan-card">
          <Text variant="h3" color={colors.paper}>
            {plan === 'lapsed' ? 'Your plan has ended' : 'Start with a plan'}
          </Text>
          <Text variant="small" color={colors.latte} style={{ marginTop: 4, marginBottom: 12 }}>
            {plan === 'lapsed' ? 'Your chats are read-only until you renew.' : 'A plan lets you chat with peers. Therapist sessions are booked and paid separately.'}
          </Text>
          <Button testID="home-see-plans" label={plan === 'lapsed' ? 'Renew' : 'See plans'} variant="light" onPress={() => go('/plans')} />
        </Card>
      ) : plan === 'ending' ? (
        <Banner tone="sun" icon="clock" title="Your plan ends soon">
          It won’t renew. Chats become read-only when it ends.
        </Banner>
      ) : null}

      {next && therapist ? (
        <Pressable
          onPress={() => go(`/sessions/${next.id}`)}
          testID="home-next-session"
          accessibilityRole="button"
          accessibilityLabel={`Next session with ${therapist.name}, ${dayAndClock(next.start)}`}
          style={{ borderRadius: 28, overflow: 'hidden', minHeight: 150, justifyContent: 'flex-end' }}
        >
          <Photo scene="forest-dusk" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(22,32,28,0.42)' }} />
          <View style={{ padding: 18, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="cal" size={18} color={colors.milk} />
              <Text variant="small" color={colors.milk}>
                Next session
              </Text>
              <View style={{ flex: 1 }} />
              <Badge label={next.mode === 'video' ? 'Video' : next.mode === 'voice' ? 'Voice' : 'Chat'} />
            </View>
            <Text variant="h2" color={colors.milk} style={{ fontFamily: font.sansBold }}>
              {therapist.name}
            </Text>
            <Text variant="small" color={colors.lichen}>
              {dayAndClock(next.start)}
            </Text>
          </View>
        </Pressable>
      ) : null}

      <Card tone="milk" testID="home-chats-card" style={{ overflow: 'hidden' }}>
        <Photo scene="room-warm" style={{ height: 84, marginHorizontal: -16, marginTop: -16, marginBottom: 12 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="h3">Ongoing conversations</Text>
          {unread > 0 ? <Badge tone="sun" label={`${unread} new`} /> : null}
        </View>
        {live.length ? (
          <View style={{ marginTop: 10, gap: 8 }}>
            {live.slice(0, 2).map((c) => {
              const th = c.therapistId ? THERAPISTS.find((t) => t.id === c.therapistId) : null
              return (
                <Pressable key={c.id} accessibilityRole="button" onPress={() => go(`/chat/${c.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
                  {c.peer ? <Avatar kind={c.peer.avatar} size={36} /> : <Icon name="person" size={24} color={colors.mossDeep} />}
                  <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
                    {c.peer?.penName ?? th?.name ?? 'Therapist'}
                  </Text>
                  <View testID={`chat-kind-${c.id}`}>
                    <Badge icon={c.kind === 'therapist' ? 'check' : undefined} tone={c.kind === 'therapist' ? 'sun' : 'plain'} label={c.kind === 'therapist' ? 'Therapist' : 'Match'} />
                  </View>
                  {c.unread > 0 ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.sun }} /> : null}
                </Pressable>
              )
            })}
            {live.length > 2 ? <Text variant="caption" muted>{`+ ${live.length - 2} more in Chats`}</Text> : null}
          </View>
        ) : (
          <Text variant="small" muted style={{ marginTop: 4 }}>
            No one yet. Echo can find someone who speaks your language and is in a similar age range.
          </Text>
        )}
        <View style={{ marginTop: 12 }}>
          {match.state === 'searching' ? (
            <Button testID="home-searching" label="Looking for someone…" variant="quiet" onPress={() => go('/match')} />
          ) : (
            <Button testID="find-someone" label={live.length ? 'Open chats' : 'Find someone to talk to'} onPress={() => (live.length ? go('/chats') : go('/match'))} />
          )}
        </View>
      </Card>

      {highlight ? (
        <Card onPress={() => go(`/forum/${highlight.id}`)} testID="home-forum-card" accessibilityLabel={`Community post: ${highlight.title}`}>
          <Text variant="small" muted>
            From the community
          </Text>
          <Text variant="h3" style={{ marginTop: 2 }}>
            {highlight.title}
          </Text>
          <Text variant="small" muted numberOfLines={2} style={{ marginTop: 4 }}>
            {highlight.body}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <Avatar kind={highlight.authorAvatar} size={26} ring={false} />
            <Text variant="caption" muted>
              {highlight.authorName} · {highlight.supports} supports · {highlight.comments.length} comments
            </Text>
          </View>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 6, paddingTop: 6 }}>
        <Doodle name="sprout" size={44} color={colors.sage} opacity={0.9} />
        <Sketch testID="home-sketch-bottom" text={sketchFor('home-bottom', now())} deco="underline" tilt={-3} size={26} align="right" />
      </View>
    </Screen>
  )
}

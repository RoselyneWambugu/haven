import { Pressable, ScrollView, View } from 'react-native'
import { api } from '@/api'
import { Avatar, Face, type Mood } from '@/components/Art'
import { Button } from '@/components/Button'
import { Badge } from '@/components/Controls'
import { Icon, type IconName } from '@/components/Icon'
import { Screen, TopBar } from '@/components/Layout'
import { Photo, Portrait } from '@/components/Photo'
import { Doodle, Sketch } from '@/components/Sketch'
import { Banner, Card } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import type { Conversation, Session } from '@/api/types'
import { expiresAt, leftLabel, lifetimeLabel, THERAPIST_CHAT_LIFETIME_MS, CHAT_LIFETIME_MS } from '@/lib/chatLife'
import { now } from '@/lib/clock'
import { go } from '@/lib/nav'
import { planState } from '@/lib/plan'
import { sceneForTopic } from '@/lib/photos'
import { sketchFor } from '@/lib/sketches'
import { dayAndClock, eat } from '@/lib/time'
import { THERAPISTS } from '@/data/seed'
import { useDb } from '@/store/db'
import { useNow } from '@/store/useNow'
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

const modeLabel = (m: Session['mode']) => (m === 'video' ? 'Video' : m === 'voice' ? 'Voice' : 'Chat')

/** One of "Your people": a picture, who it is, and how long is left, as a thin bar. */
function PersonTile({ conv, sessions, at }: { conv: Conversation; sessions: Session[]; at: number }) {
  const th = conv.therapistId ? THERAPISTS.find((t) => t.id === conv.therapistId) : null
  const total = conv.kind === 'therapist' ? THERAPIST_CHAT_LIFETIME_MS : CHAT_LIFETIME_MS
  const left = Math.max(0, expiresAt(conv, sessions) - at)
  const frac = Math.min(1, left / total)
  const name = conv.peer?.penName ?? th?.name ?? 'Therapist'
  return (
    <Pressable
      key={conv.id}
      testID={`person-${conv.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${conv.kind === 'therapist' ? 'therapist' : 'match'}, ${conv.unread ? `${conv.unread} new, ` : ''}ends in ${leftLabel(left)}`}
      onPress={() => go(`/chat/${conv.id}`)}
      style={{ width: 166, borderRadius: 20, backgroundColor: colors.milk, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}
    >
      <View style={{ height: 92 }}>
        {conv.kind === 'therapist' && th ? <Portrait id={th.id} style={{ flex: 1 }} /> : <Photo scene={sceneForTopic(conv.peer?.topics?.[0] ?? name)} style={{ flex: 1 }} />}
        <View testID={`chat-kind-${conv.id}`} style={{ position: 'absolute', left: 10, top: 10 }}>
          <Badge icon={conv.kind === 'therapist' ? 'check' : undefined} tone={conv.kind === 'therapist' ? 'sun' : 'plain'} label={conv.kind === 'therapist' ? 'Therapist' : 'Match'} />
        </View>
        {conv.unread > 0 ? <View style={{ position: 'absolute', right: 10, top: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.sun }} /> : null}
      </View>
      <View style={{ padding: 12, paddingTop: 10 }}>
        <Text variant="h3" numberOfLines={1} style={{ fontFamily: font.serifMedium, fontSize: 16, lineHeight: 21 }}>
          {name}
        </Text>
        <Text variant="caption" muted numberOfLines={1}>
          {`Ends in ${leftLabel(left)}`}
        </Text>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: colors.line, marginTop: 10 }}>
          <View style={{ width: `${Math.round(frac * 100)}%`, height: 3, borderRadius: 2, backgroundColor: colors.ink }} />
        </View>
      </View>
    </Pressable>
  )
}

/** A line in Today: a tick or an empty circle, a title, a small line under it, and a chevron. */
function Task({ done, title, sub, onPress, testID, icon }: { done?: boolean; title: string; sub: string; onPress?: () => void; testID?: string; icon?: IconName }) {
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.line }}>
      {done ? (
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.moss, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={15} color={colors.white} />
        </View>
      ) : (
        <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#CFCDC4', alignItems: 'center', justifyContent: 'center' }}>
          {icon ? <Icon name={icon} size={13} color={colors.muted} /> : null}
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text variant="body" style={{ fontSize: 15, lineHeight: 20 }}>{title}</Text>
        <Text variant="caption" muted>{sub}</Text>
      </View>
      {onPress ? <Icon name="chevron" size={18} color="#A8ADA6" /> : null}
    </View>
  )
  if (!onPress) return <View testID={testID}>{inner}</View>
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {inner}
    </Pressable>
  )
}

export default function Home() {
  const account = useDb((s) => s.account)
  const sub = useDb((s) => s.subscription)
  const sessions = useDb((s) => s.sessions)
  const conversations = useDb((s) => s.conversations)
  const match = useDb((s) => s.match)
  const posts = useDb((s) => s.posts)
  const at = useNow(30_000)

  const plan = planState(sub, now())
  const next = sessions.filter((x) => x.status === 'booked' && x.end > now()).sort((a, b) => a.start - b.start)[0]
  const therapist = next ? THERAPISTS.find((t) => t.id === next.therapistId) : null
  const live = conversations.filter((c) => !c.archived && !c.ended)
  const unread = live.reduce((n, c) => n + c.unread, 0)
  const highlight = plan === 'none' || plan === 'lapsed' ? undefined : posts.filter((p) => p.status === 'published' && !p.mine && !p.space).sort((a, b) => b.supports - a.supports)[0]
  const moodOn = useDb((s) => s.content.flags.moodCheckin)
  const mood = account?.mood && now() - account.mood.at < 24 * 3600_000 ? account.mood.value : null
  const eatDay = (ms: number) => Math.floor((ms + 3 * 3600_000) / 86_400_000)
  const sameDay = (a: number, b: number) => eatDay(a) === eatDay(b)
  const todaySession = next && therapist && sameDay(next.start, now()) ? next : null
  const chatsToAnswer = live.filter((c) => c.unread > 0).slice(0, 2)
  const taskCount = (moodOn ? 1 : 0) + (todaySession ? 1 : 0) + chatsToAnswer.length

  return (
    <Screen tab testID="home" header={<TopBar avatar />}>
      <View>
        <Text variant="h2" style={{ fontFamily: font.light, fontSize: 23, lineHeight: 28 }}>
          {greeting()},
        </Text>
        <Text variant="display" style={{ fontSize: 35, lineHeight: 38 }}>
          {account?.public.penName ?? ''}
        </Text>
      </View>

      {plan === 'ending' ? (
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
          style={{ height: 124, borderRadius: 22, overflow: 'hidden', justifyContent: 'center' }}
        >
          <Photo scene="forest-dusk" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(22,32,28,0.32)' }} />
          <View style={{ paddingHorizontal: 18, gap: 1 }}>
            <Text variant="small" color={colors.milk} style={{ opacity: 0.9 }}>
              Next session
            </Text>
            <Text variant="h2" color={colors.milk} style={{ fontFamily: font.sansSemi, fontSize: 24, lineHeight: 29 }}>
              {therapist.name}
            </Text>
            <Text variant="small" color={colors.milk}>
              {dayAndClock(next.start)} · {modeLabel(next.mode)}
            </Text>
          </View>
          <View style={{ position: 'absolute', right: 18, top: 16, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Text variant="small" color={colors.milk}>Open</Text>
            <Icon name="chevron" size={15} color={colors.milk} />
          </View>
        </Pressable>
      ) : (
        <Pressable
          onPress={() => go(live.length ? '/chats' : '/match')}
          accessibilityRole="button"
          accessibilityLabel={`This week, ${live.length} ${live.length === 1 ? 'conversation' : 'conversations'}`}
          style={{ height: 124, borderRadius: 22, overflow: 'hidden', justifyContent: 'center' }}
        >
          <Photo scene="forest-dusk" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(22,32,28,0.32)' }} />
          <View style={{ paddingHorizontal: 18 }}>
            <Text variant="small" color={colors.milk} style={{ opacity: 0.9 }}>This week</Text>
            <Text variant="display" color={colors.milk} style={{ fontSize: 34, lineHeight: 38, fontFamily: font.sansSemi }}>
              {live.length} <Text variant="display" color={colors.milk} style={{ fontSize: 34, lineHeight: 38, fontFamily: font.light }}>{live.length === 1 ? 'conversation' : 'conversations'}</Text>
            </Text>
          </View>
          <View style={{ position: 'absolute', right: 18, top: 16, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Text variant="small" color={colors.milk}>{live.length ? 'Open chats' : 'Find someone'}</Text>
            <Icon name="chevron" size={15} color={colors.milk} />
          </View>
        </Pressable>
      )}

      <View testID="home-chats-card" style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="h2" style={{ fontFamily: font.serifMedium, fontSize: 21, lineHeight: 26 }} accessibilityRole="header">Your people</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="See all chats" onPress={() => go('/chats')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Text variant="small" muted>See all</Text>
            <Icon name="chevron" size={14} color={colors.muted} />
          </Pressable>
        </View>
        {unread > 0 ? <Badge tone="sun" label={`${unread} new`} /> : null}
        {live.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }} style={{ marginHorizontal: -18 }} contentInset={{ left: 18, right: 18 }}>
            <View style={{ width: 6 }} />
            {live.map((c) => (
              <PersonTile key={c.id} conv={c} sessions={sessions} at={at} />
            ))}
            <View style={{ width: 6 }} />
          </ScrollView>
        ) : (
          <Text variant="small" muted>
            No one yet. Echo can find someone who speaks your language and is in a similar age range.
          </Text>
        )}
        {match.state === 'searching' ? (
          <Button testID="home-searching" label="Looking for someone…" variant="quiet" onPress={() => go('/match')} />
        ) : (
          <Button testID="find-someone" variant={live.length ? 'quiet' : 'primary'} label={live.length ? 'Open chats' : 'Find someone to talk to'} onPress={() => (live.length ? go('/chats') : go('/match'))} />
        )}
      </View>

      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="h2" style={{ fontFamily: font.serifMedium, fontSize: 21, lineHeight: 26 }} accessibilityRole="header">Today</Text>
          <Text variant="small" muted>{taskCount === 1 ? '1 task' : `${taskCount} tasks`}</Text>
        </View>
        {moodOn ? (
          <>
            <Task done={mood !== null} title="Daily check-in" sub={mood !== null ? `Mood · ${MOODS.find((m) => m.value === mood)?.label}` : 'Mood · 1 min'} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12 }} accessibilityRole="radiogroup">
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
                  <Text variant="caption" muted>{m.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
        {moodOn && mood !== null && mood <= 2 ? (
          <Banner tone="green" icon="heart" title="That sounds hard">
            You don’t have to carry it alone. A therapist or a peer can listen.
          </Banner>
        ) : null}
        {todaySession && therapist ? (
          <Task testID="home-today-session" icon="video" title={`Session with ${therapist.name}`} sub={`${modeLabel(todaySession.mode)} · ${dayAndClock(todaySession.start)}`} onPress={() => go(`/sessions/${todaySession.id}`)} />
        ) : null}
        {chatsToAnswer.map((c) => (
          <Task key={c.id} icon="chats" title={`Reply to ${c.peer?.penName ?? THERAPISTS.find((t) => t.id === c.therapistId)?.name ?? 'your therapist'}`} sub={`${c.kind === 'therapist' ? 'Therapist' : 'Match'} · ${c.unread} new · ${lifetimeLabel(c)} chat`} onPress={() => go(`/chat/${c.id}`)} />
        ))}
        {!taskCount ? (
          <Text variant="small" muted style={{ paddingVertical: 12 }}>Nothing planned today. Take it easy.</Text>
        ) : null}
      </View>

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

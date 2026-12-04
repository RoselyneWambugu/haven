import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { AppDownload } from '@/components/AppDownload'
import { Avatar, Face, LogoMark, type Mood } from '@/components/Art'
import { Botanical } from '@/components/Botanicals'
import { Photo } from '@/components/Photo'
import { Sketch } from '@/components/Sketch'
import type { Scene } from '@/lib/photos'
import { Button } from '@/components/Button'
import { Icon, type IconName } from '@/components/Icon'
import { useWide } from '@/components/Portal'
import { Text } from '@/components/Text'
import { go } from '@/lib/nav'
import { MEMBERS_ON_WEB } from '@/lib/webMembers'
import { colors, font, radius } from '@/theme'

/** Ornament is gone with the old look: a short hand-drawn line stands in for it. */
const Ornament = ({ width = 100, align }: { width?: number; align?: 'center' }) => (
  <View style={{ width, height: 3, borderRadius: 2, backgroundColor: colors.sage, alignSelf: align === 'center' ? 'center' : 'flex-start' }} />
)

const PROMISES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'eye', title: 'Anonymous by default', body: 'A pen name and an avatar. That is all anyone sees.' },
  { icon: 'check', title: 'Verified therapists', body: 'Checked before they can take clients.' },
  { icon: 'lock', title: 'Contact details blocked', body: 'No links, numbers or addresses in chats.' },
  { icon: 'shield', title: 'Block and report', body: 'Anyone, at any time, in one tap.' },
]

const SERVICES: { icon: IconName; title: string; body: string; band: string; ink: string; scene: Scene }[] = [
  { icon: 'chats', scene: 'room-warm', title: 'Peer chat', body: 'Matched by age range and language with someone who understands.', band: colors.moss, ink: colors.paper },
  { icon: 'heart', scene: 'forest-mist', title: 'Therapists', body: 'Verified therapists by chat, voice or video, at a time that suits you.', band: colors.fern, ink: colors.paper },
  { icon: 'forum', scene: 'hills-dawn', title: 'Community', body: 'Share and read posts under a pen name, in spaces for one issue each.', band: colors.sage, ink: colors.fern },
  { icon: 'help', scene: 'leaf', title: 'Help centre', body: 'Plain answers to the questions people ask most.', band: colors.sunSoft, ink: colors.sunInk },
]

const STEPS: { title: string; body: string }[] = [
  { title: 'Join privately', body: 'Choose a pen name and an avatar. That is all anyone sees.' },
  { title: 'Connect', body: 'Get matched with a peer, or book a verified therapist.' },
  { title: 'Talk safely', body: 'Links, phone numbers and addresses are blocked, and you can report or block anyone.' },
]

const MOODS: { mood: Mood; label: string }[] = [
  { mood: 5, label: 'Great' },
  { mood: 4, label: 'Good' },
  { mood: 3, label: 'Okay' },
  { mood: 2, label: 'Low' },
  { mood: 1, label: 'Struggling' },
]

const MOOD_LINE: Record<Mood, string> = {
  5: 'Lovely to hear. Echo is here whenever you want company.',
  4: 'Glad things feel good. Echo is here when you want to talk.',
  3: 'Okay is a fine place to start. Someone here will listen.',
  2: 'That sounds hard. You don’t have to carry it alone.',
  1: 'Thank you for saying so. You don’t have to carry it alone. Someone here will listen.',
}

/** One "Sign in" button that opens a short list: which door are you going through? Tapping anywhere else closes it. */
function SignInMenu() {
  const [open, setOpen] = useState(false)
  const choose = (path: string) => {
    setOpen(false)
    go(path)
  }
  const items: { testID: string; label: string; sub: string; icon: IconName; path: string }[] = [
    ...(MEMBERS_ON_WEB ? [{ testID: 'signin-member', label: 'I’m a member', sub: 'Sign in to support and community', icon: 'chats' as IconName, path: '/login' }] : []),
    { testID: 'nav-therapist', label: 'I’m a therapist', sub: 'Open the therapist portal', icon: 'heart', path: '/portal' },
    { testID: 'landing-staff', label: 'Echo staff', sub: 'Open the staff dashboard', icon: 'shield', path: '/staff/sign-in' },
  ]
  return (
    <View style={{ position: 'relative', zIndex: 30 }}>
      {open ? <Pressable accessibilityLabel="Close the sign-in list" accessibilityRole="button" onPress={() => setOpen(false)} style={{ position: 'absolute', top: -2000, bottom: -2000, left: -4000, right: -4000 }} /> : null}
      <Pressable
        testID="landing-signin"
        accessibilityRole="button"
        accessibilityLabel="Sign in"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 20, borderRadius: 999, backgroundColor: colors.moss }}
      >
        <Text variant="label" color={colors.white}>Sign in</Text>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Icon name="chevron" size={14} color={colors.white} />
        </View>
      </Pressable>
      {open ? (
        <View testID="signin-menu" accessibilityRole="menu" style={{ position: 'absolute', top: 52, right: 0, width: 280, padding: 8, gap: 2, borderRadius: 22, backgroundColor: colors.milk, borderWidth: 1, borderColor: colors.line, shadowColor: colors.ink, shadowOpacity: 0.14, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 }}>
          {items.map((it) => (
            <Pressable key={it.testID} testID={it.testID} accessibilityRole="menuitem" accessibilityLabel={it.label} onPress={() => choose(it.path)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: pressed ? colors.lichen : 'transparent' })}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.lichen, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={it.icon} size={18} color={colors.mossDeep} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="label">{it.label}</Text>
                <Text variant="caption" muted>{it.sub}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** The front door. On the live website it is for therapists and staff; members are pointed to the mobile app. */
export default function Landing() {
  const wide = useWide()
  const [mood, setMood] = useState<Mood | null>(null)
  const pad = wide ? 56 : 20
  const headline = wide ? { fontSize: 64, lineHeight: 68, letterSpacing: -1.2 } : { fontSize: 42, lineHeight: 46, letterSpacing: -0.8 }

  return (
    <ScrollView testID="landing" style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ paddingBottom: 0 }}>
      {/* Top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 14 : 8, paddingHorizontal: pad, paddingVertical: 16, backgroundColor: colors.milk, borderBottomWidth: 1, borderBottomColor: colors.line, zIndex: 30 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LogoMark size={46} />
          <View>
            <Text variant="h3" style={{ fontSize: 24, lineHeight: 26 }}>
              Echo
            </Text>
            <Text variant="caption" color={colors.muted}>
              Peer support and therapy
            </Text>
          </View>
        </View>
        <View style={{ flex: 1 }} />
        <Pressable
          testID="landing-therapist-signup"
          accessibilityRole="button"
          accessibilityLabel="Therapist sign up"
          onPress={() => go('/portal/apply')}
          style={{ minHeight: 44, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1.5, borderColor: colors.moss, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text variant="label" color={colors.mossDeep}>{wide ? 'Therapist sign up' : 'Sign up'}</Text>
        </Pressable>
        <SignInMenu />
      </View>

      {/* Hero */}
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: wide ? 40 : 28, paddingHorizontal: pad, paddingTop: wide ? 48 : 28, paddingBottom: wide ? 56 : 32 }}>
        <View style={{ flex: wide ? 1.05 : undefined, gap: 18, width: wide ? undefined : '100%' }}>
          <Text variant="display" style={headline}>
            A space to speak.
          </Text>
          <Text variant="display" color={colors.sage} style={{ ...headline, fontFamily: font.hand, letterSpacing: 0, fontSize: wide ? 84 : 56, lineHeight: wide ? 80 : 52 }}>
            Someone to listen.
          </Text>
          <Ornament width={wide ? 150 : 110} />
          <Text variant="body" muted style={{ maxWidth: 480, fontSize: wide ? 18 : 16, lineHeight: wide ? 28 : 24 }}>
            Talk anonymously with people who understand, or with a verified therapist, at your own pace. Echo is made for people in Kenya.
          </Text>
          {MEMBERS_ON_WEB ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 }}>
              <Button testID="landing-start" label="Get started" block={false} onPress={() => go('/register')} />
              <Button testID="landing-have-account" label="I already have an account" variant="ghost" block={false} onPress={() => go('/login')} />
            </View>
          ) : (
            <View testID="landing-app-note" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4, padding: 16, maxWidth: 480, borderRadius: radius.md, backgroundColor: colors.milk, borderWidth: 1, borderColor: colors.line }}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.moss, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="phone" size={22} color={colors.paper} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="label">Get the Echo mobile app</Text>
                <Text variant="small" muted>
                  Members sign up and log in on the app. This website is for therapists and Echo staff.
                </Text>
              </View>
            </View>
          )}
          <AppDownload variant={MEMBERS_ON_WEB ? 'ghost' : 'primary'} />
        </View>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', height: wide ? 500 : 330 }}>
          <View style={{ flex: 1, borderRadius: 40, overflow: 'hidden' }}>
            <Photo scene="forest-mist" style={{ flex: 1 }} />
            <View style={{ position: 'absolute', top: 22, left: 24 }}>
              <Sketch text="Small steps, big healing" deco="arrow" tilt={-4} size={wide ? 32 : 24} color={colors.milk} />
            </View>
          </View>
          <Botanical name="lotus-corner" size={wide ? 260 : 180} opacity={0.95} style={{ right: wide ? -50 : -20, bottom: wide ? -70 : -48 }} />
          <View style={{ position: 'absolute', left: wide ? -24 : 6, bottom: 28, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, paddingRight: 18, borderRadius: radius.md, backgroundColor: colors.milk, borderWidth: 1, borderColor: colors.sun }}>
            <Avatar kind="moon" size={42} />
            <View>
              <Text variant="label">Your pen name</Text>
              <Text variant="caption" muted>
                The only thing anyone sees
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Promises: a dark strip, as the first thing under the hero */}
      <View style={{ marginHorizontal: pad, borderRadius: radius.lg, backgroundColor: colors.fern, flexDirection: 'row', flexWrap: 'wrap', paddingVertical: wide ? 10 : 6 }}>
        {PROMISES.map((p, i) => (
          <View key={p.title} style={{ flexGrow: 1, flexBasis: wide ? 240 : '100%', flexDirection: 'row', gap: 14, alignItems: 'center', padding: 20, borderLeftWidth: wide && i > 0 ? 1 : 0, borderLeftColor: 'rgba(176,138,79,0.4)' }}>
            <View style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: colors.sun, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={p.icon} size={22} color="#D9B672" />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="label" color={colors.paper}>
                {p.title}
              </Text>
              <Text variant="caption" color="#BFCDB8">
                {p.body}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* How it works, and a check-in */}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 48 : 24, paddingHorizontal: pad, paddingTop: wide ? 72 : 44, alignItems: wide ? 'center' : 'stretch' }}>
        <View style={{ flex: 1, gap: 16 }}>
          <Text variant="title" style={wide ? { fontSize: 40, lineHeight: 44 } : undefined}>
            Your pace, your people
          </Text>
          <Ornament width={110} />
          <Text variant="body" muted style={{ maxWidth: 460 }}>
            Echo is built so that talking is easy and safe: you choose how much to share, who to talk to, and when to stop.
          </Text>
          {STEPS.map((s, i) => (
            <View key={s.title} style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.lichen, borderWidth: 1.5, borderColor: colors.sage, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="label" color={colors.mossDeep}>
                  {i + 1}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="label">{s.title}</Text>
                <Text variant="small" muted>
                  {s.body}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <View style={{ flex: 1, padding: 6, borderRadius: radius.lg, backgroundColor: colors.lichen }}>
          <View testID="checkin" style={{ gap: 14, padding: 24, borderRadius: radius.lg - 6, backgroundColor: colors.milk, borderWidth: 1.5, borderColor: colors.sun, borderStyle: 'dashed' }}>
            <Text variant="h2">How are you feeling today?</Text>
            <Text variant="small" muted>
              Nothing is saved until you join.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {MOODS.map((m) => (
                <Pressable key={m.mood} testID={`mood-${m.mood}`} accessibilityRole="button" accessibilityLabel={m.label} accessibilityState={{ selected: mood === m.mood }} onPress={() => setMood(m.mood)} style={{ alignItems: 'center', gap: 4, minWidth: 48 }}>
                  <Face mood={m.mood} selected={mood === m.mood} size={44} />
                  <Text variant="caption" muted>
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            {mood ? (
              <View testID="checkin-reply" style={{ gap: 10 }}>
                <Text variant="small">{MOOD_LINE[mood]}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Button label="Talk to someone" size="sm" block={false} onPress={() => go(MEMBERS_ON_WEB ? '/register' : '/mobile-app')} />
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {/* What is here */}
      <View style={{ paddingHorizontal: pad, paddingTop: wide ? 72 : 44, gap: 18, alignItems: 'center' }}>
        <Text variant="title" align="center" style={wide ? { fontSize: 40, lineHeight: 44 } : undefined}>
          What you’ll find in Echo
        </Text>
        <Ornament width={110} align="center" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignSelf: 'stretch' }}>
          {SERVICES.map((s) => (
            <View key={s.title} style={{ flexGrow: 1, flexBasis: wide ? 220 : 240, borderRadius: radius.md, backgroundColor: colors.milk, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
              <View style={{ height: 110 }}>
                <Photo scene={s.scene} style={{ flex: 1 }} />
                <View style={{ position: 'absolute', left: 14, bottom: -18, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.moss, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.milk }}>
                  <Icon name={s.icon} size={18} color={colors.paper} />
                </View>
              </View>
              <View style={{ gap: 6, padding: 18, paddingTop: 26 }}>
                <Text variant="h3">{s.title}</Text>
                <Text variant="small" muted>
                  {s.body}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Footer */}
      <View style={{ marginTop: wide ? 80 : 48, backgroundColor: colors.fern, paddingHorizontal: pad, paddingTop: wide ? 48 : 32, paddingBottom: 28, gap: 28 }}>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 56 : 28 }}>
          <View style={{ flex: 1.4, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <LogoMark size={44} />
              <Text variant="h3" color={colors.paper} style={{ fontSize: 24 }}>
                Echo
              </Text>
            </View>
            <Text variant="small" color="#BFCDB8" style={{ maxWidth: 340 }}>
              Peer support and therapy for people in Kenya. Anonymous by default, and always one tap from help.
            </Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="label" color="#D9B672">
              For the team
            </Text>
            <Pressable testID="therapist-link" accessibilityRole="link" accessibilityLabel="I’m a therapist" onPress={() => go('/portal')} style={{ minHeight: 40, justifyContent: 'center' }}>
              <Text variant="small" color={colors.paper}>
                I’m a therapist
              </Text>
            </Pressable>
            <Pressable testID="staff-link" accessibilityRole="link" accessibilityLabel="Echo staff sign-in" onPress={() => go('/staff/sign-in')} style={{ minHeight: 40, justifyContent: 'center' }}>
              <Text variant="small" color={colors.paper}>
                Echo staff
              </Text>
            </Pressable>
            <Pressable testID="footer-download" accessibilityRole="link" accessibilityLabel="Download the app" onPress={() => go('/mobile-app')} style={{ minHeight: 40, justifyContent: 'center' }}>
              <Text variant="small" color={colors.paper}>
                Download the app
              </Text>
            </Pressable>
            <Pressable testID="terms-link" accessibilityRole="link" accessibilityLabel="Terms and privacy" onPress={() => go('/about')} style={{ minHeight: 40, justifyContent: 'center' }}>
              <Text variant="small" color={colors.paper}>
                Terms and privacy
              </Text>
            </Pressable>
          </View>
          <View style={{ flex: 1.2, gap: 10 }}>
            <Text variant="label" color="#D9B672">
              Good to know
            </Text>
            <Text variant="small" color="#BFCDB8">
              Echo is peer support, not emergency care.
            </Text>
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: 'rgba(176,138,79,0.35)' }} />
        <Text variant="caption" color="#8FA595">
          Echo. Not an emergency service.
        </Text>
      </View>
    </ScrollView>
  )
}

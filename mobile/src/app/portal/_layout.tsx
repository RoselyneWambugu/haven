import { REMOTE } from '@/backend/client'
import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import { router, Slot, useSegments } from 'expo-router'
import { api } from '@/api'
import { Badge } from '@/components/Controls'
import { DashboardFrame, type NavItem } from '@/components/Frame'
import type { IconName } from '@/components/Icon'
import { Text } from '@/components/Text'
import { THERAPISTS } from '@/data/seed'
import { useDb } from '@/store/db'
import { colors } from '@/theme'

const NAV: { key: string; label: string; path: string; icon: IconName }[] = [
  { key: 'today', label: 'Today', path: '/portal/today', icon: 'home' },
  { key: 'inbox', label: 'Inbox', path: '/portal/inbox', icon: 'chats' },
  { key: 'calendar', label: 'Calendar', path: '/portal/calendar', icon: 'cal' },
  { key: 'sessions', label: 'Sessions', path: '/portal/sessions', icon: 'video' },
  { key: 'forum', label: 'Forum', path: '/portal/forum', icon: 'forum' },
  { key: 'groups', label: 'Group chats', path: '/portal/groups', icon: 'heart' },
  { key: 'events', label: 'Events', path: '/portal/events', icon: 'ticket' },
  { key: 'notifications', label: 'Notifications', path: '/portal/notifications', icon: 'bell' },
  { key: 'earnings', label: 'Earnings', path: '/portal/earnings', icon: 'wallet' },
  { key: 'profile', label: 'Profile', path: '/portal/profile', icon: 'person' },
  { key: 'help', label: 'Help', path: '/portal/help', icon: 'help' },
]
const PUBLIC = new Set(['sign-in', 'apply'])

/**
 * The therapist portal frame: a top bar with the main sections. Therapists work with notes, calendars and calls,
 * so this is drawn as a desktop web app (PRD THR-14, D23). Sign-in and the application are the only pages open without signing in.
 */
export default function PortalLayout() {
  const segs = useSegments() as string[]
  const page = segs[1] ?? ''
  const signedIn = useDb((s) => s.portal?.signedIn ?? false)
  const therapistId = useDb((s) => s.portal?.therapistId)
  const unread = useDb((s) => s.portal?.threads.reduce((n, t) => n + t.unread, 0) ?? 0)
  const noteCount = useDb((s) => s.portalNotes.filter((n) => !n.read).length)
  const th = THERAPISTS.find((t) => t.id === therapistId)

  useEffect(() => {
    if (!signedIn && !PUBLIC.has(page)) router.replace('/portal/sign-in' as never)
    if (signedIn && page === '') router.replace('/portal/today' as never)
  }, [signedIn, page])

  // Session screens take the whole window, so the live call is not crowded by navigation.
  const bare = !signedIn || page === 'session'
  const items: NavItem[] = NAV.map((n) => ({
    key: n.key, label: n.label, icon: n.icon, testID: `nav-${n.key}`, dot: (n.key === 'inbox' && unread > 0) || (n.key === 'notifications' && noteCount > 0),
    accessibilityLabel: n.key === 'inbox' && unread ? `Inbox, ${unread} unread` : n.key === 'notifications' && noteCount ? `Notifications, ${noteCount} new` : n.label, onPress: () => router.push(n.path as never),
  }))
  const active = page === 'wrap-up' ? 'sessions' : page
  const user =
    signedIn && th ? (
      <View style={{ gap: 8 }}>
        <Badge icon="check" label="Verified" />
        <Text variant="small" bold>
          {th.name}
        </Text>
        {REMOTE ? (
          <Pressable testID="portal-sign-in-methods" accessibilityRole="link" accessibilityLabel="Sign-in methods" onPress={() => router.push('/settings/sign-in-methods' as never)} style={{ minHeight: 40, justifyContent: 'center' }}>
            <Text variant="small" color={colors.mossDeep} style={{ textDecorationLine: 'underline' }}>
              Sign-in methods
            </Text>
          </Pressable>
        ) : null}
        <Pressable testID="portal-sign-out" accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => { api.portal.signOut(); router.replace('/portal/sign-in' as never) }} style={{ minHeight: 40, justifyContent: 'center' }}>
          <Text variant="small" color={colors.mossDeep} style={{ textDecorationLine: 'underline' }}>
            Sign out
          </Text>
        </Pressable>
      </View>
    ) : null

  return (
    <DashboardFrame brand="echo" tagline="Therapist portal" items={items} active={active} user={user} showNav={!bare} bottomKeys={['today', 'inbox', 'calendar', 'sessions']}>
      <Slot />
    </DashboardFrame>
  )
}

import { useState } from 'react'
import { Platform, Pressable, ScrollView, View } from 'react-native'
import { replace } from '@/lib/nav'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors } from '@/theme'
import { LogoMark } from './Art'
import { EdgeBlooms } from './Botanicals'
import { Icon, type IconName } from './Icon'
import { Sheet } from './Sheet'
import { useWide } from './Portal'
import { Text } from './Text'

export interface NavItem {
  key: string
  label: string
  onPress: () => void
  testID?: string
  accessibilityLabel?: string
  /** A small orange dot, for something that needs attention. */
  dot?: boolean
  /** The icon on the phone's bottom bar and in its More sheet. */
  icon?: IconName
}

/**
 * The frame for the therapist portal and the staff dashboard. On a wide window the navigation is a sidebar on the left,
 * with the person's details at its foot. On a narrow window it folds into a header with a scrolling tab row.
 * Pages without navigation (sign-in, a live session) get the header only.
 */
export function DashboardFrame({
  brand, tagline, dark, items, active, user, showNav, children, homeHref, bottomKeys,
}: {
  brand: string
  tagline?: string
  dark?: boolean
  items: NavItem[]
  active: string
  /** Who is signed in, and how to sign out. */
  user?: React.ReactNode
  showNav: boolean
  children: React.ReactNode
  /** Where the logo takes you. Defaults to the public front page: the landing page on the web, the welcome screen on a phone. */
  homeHref?: string
  /** On a phone, put these sections on a bar along the bottom (like the member app) and the rest behind a More button. */
  bottomKeys?: string[]
}) {
  const [more, setMore] = useState(false)
  const insets = useSafeAreaInsets()
  const wide = useWide()
  const fg = dark ? colors.paper : colors.ink
  const muted = dark ? colors.lichen : colors.muted
  const bar = dark ? colors.fern : colors.milk

  const home = homeHref ?? (Platform.OS === 'web' ? '/landing' : '/welcome')
  const logo = (
    <Pressable testID="frame-home" accessibilityRole="link" accessibilityLabel={`${brand}, back to the home page`} onPress={() => replace(home)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
      <LogoMark size={40} />
      <View>
        <Text variant="h3" color={fg}>
          {brand}
        </Text>
        {tagline ? (
          <Text variant="caption" color={muted}>
            {tagline}
          </Text>
        ) : null}
      </View>
    </Pressable>
  )

  if (showNav && wide) {
    return (
      <View testID="sidebar-frame" style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.paper, paddingTop: insets.top }}>
        <View testID="sidebar" accessibilityRole="tablist" style={{ width: 236, backgroundColor: bar, paddingVertical: 20, paddingHorizontal: 12, gap: 4, borderRightWidth: dark ? 0 : 1, borderRightColor: colors.line}}>
          <View style={{ paddingHorizontal: 10, paddingBottom: 18 }}>{logo}</View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 2 }} showsVerticalScrollIndicator={false}>
            {items.map((n) => {
              const on = active === n.key
              return (
                <Pressable
                  key={n.key}
                  testID={n.testID}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={n.accessibilityLabel ?? n.label}
                  onPress={n.onPress}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: items.length > 12 ? 38 : 44, paddingHorizontal: 12, borderRadius: 999, backgroundColor: on ? (dark ? 'rgba(246,245,240,0.16)' : colors.moss) : 'transparent' }}
                >
                  <Text variant="label" color={on ? colors.white : muted} style={{ flex: 1 }}>
                    {n.label}
                  </Text>
                  {n.dot ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.sun }} /> : null}
                </Pressable>
              )
            })}
          </ScrollView>
          {user ? <View style={{ paddingHorizontal: 10, paddingTop: 14, gap: 8, borderTopWidth: 1, borderTopColor: dark ? 'rgba(242,235,221,0.2)' : colors.line }}>{user}</View> : null}
        </View>
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <EdgeBlooms top />
          {children}
        </View>
      </View>
    )
  }

  if (showNav && bottomKeys) {
    const main = bottomKeys.map((k) => items.find((n) => n.key === k)).filter((n): n is NavItem => !!n)
    const rest = items.filter((n) => !bottomKeys.includes(n.key))
    const inMore = rest.some((n) => n.key === active)
    const moreDot = rest.some((n) => n.dot)
    const Tab = ({ testID, label, icon, on, dot, onPress, accessibilityLabel }: { testID?: string; label: string; icon: IconName; on: boolean; dot?: boolean; onPress: () => void; accessibilityLabel?: string }) => (
      <Pressable testID={testID} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={accessibilityLabel ?? label} onPress={onPress} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
        <View style={{ height: 3, width: 24, borderRadius: 2, backgroundColor: on ? colors.moss : 'transparent', marginBottom: 2 }} />
        <View>
          <Icon name={icon} size={22} color={on ? colors.ink : colors.mocha} />
          {dot ? <View style={{ position: 'absolute', top: -2, right: -5, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.sun }} /> : null}
        </View>
        <Text variant="caption" bold={on} color={on ? colors.ink : colors.mocha}>
          {label}
        </Text>
      </Pressable>
    )
    return (
      <View testID="phone-frame" style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6, backgroundColor: bar, borderBottomWidth: dark ? 0 : 1, borderBottomColor: colors.line }}>
          <Pressable testID="frame-home" accessibilityRole="link" accessibilityLabel={`${brand}, back to the home page`} onPress={() => replace(home)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
            <LogoMark size={32} />
            <Text variant="h3" color={fg}>
              {brand}
            </Text>
            {tagline ? (
              <Text variant="small" color={muted}>
                {tagline}
              </Text>
            ) : null}
          </Pressable>
        </View>
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <EdgeBlooms top />
          {children}
        </View>
        <View testID="bottom-nav" accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: bar, borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 6, paddingBottom: insets.bottom }}>
          {main.map((n) => (
            <Tab key={n.key} testID={n.testID} label={n.label} icon={n.icon ?? 'dots'} on={active === n.key} dot={n.dot} accessibilityLabel={n.accessibilityLabel} onPress={n.onPress} />
          ))}
          <Tab testID="nav-more" label="More" icon="dots" on={inMore} dot={moreDot} accessibilityLabel={moreDot ? 'More, something needs attention' : 'More'} onPress={() => setMore(true)} />
        </View>
        <Sheet visible={more} onClose={() => setMore(false)} testID="more-sheet" title="More">
          {rest.map((n) => (
            <Pressable
              key={n.key}
              testID={n.testID}
              accessibilityRole="button"
              accessibilityState={{ selected: active === n.key }}
              accessibilityLabel={n.accessibilityLabel ?? n.label}
              onPress={() => { setMore(false); n.onPress() }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingHorizontal: 14, borderRadius: 18, backgroundColor: active === n.key ? colors.lichen : colors.milk, borderWidth: 1, borderColor: colors.line }}
            >
              <Icon name={n.icon ?? 'dots'} size={22} color={colors.ink} />
              <Text variant="label" style={{ flex: 1 }}>
                {n.label}
              </Text>
              {n.dot ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.sun }} /> : null}
              <Icon name="chevron" size={16} color={colors.muted} />
            </Pressable>
          ))}
          {user ? <View style={{ paddingTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.line }}>{user}</View> : null}
        </Sheet>
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 24, paddingVertical: 12, backgroundColor: bar, flexWrap: 'wrap', borderBottomWidth: dark ? 0 : 1, borderBottomColor: colors.line }}>
        {logo}
        <View style={{ flex: 1 }} />
        {user}
        {!showNav && !user ? (
          <Pressable testID="frame-back-home" accessibilityRole="link" accessibilityLabel="Back to the home page" onPress={() => replace(home)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: dark ? colors.sage : colors.line, backgroundColor: dark ? 'transparent' : colors.milk }}>
            <Icon name="back" size={16} color={fg} />
            <Text variant="label" color={fg}>
              Back to home
            </Text>
          </Pressable>
        ) : null}
      </View>
      {showNav ? (
        <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.paper }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, gap: 4 }} accessibilityRole="tablist">
            {items.map((n) => {
              const on = active === n.key
              return (
                <Pressable key={n.key} testID={n.testID} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={n.accessibilityLabel ?? n.label} onPress={n.onPress} style={{ paddingHorizontal: 14, minHeight: 48, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: on ? colors.moss : 'transparent' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text variant="label" color={on ? colors.mossDeep : colors.muted}>
                      {n.label}
                    </Text>
                    {n.dot ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.sun }} /> : null}
                  </View>
                </Pressable>
              )
            })}
          </ScrollView>
        </View>
      ) : null}
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <EdgeBlooms top />
        {children}
      </View>
    </View>
  )
}

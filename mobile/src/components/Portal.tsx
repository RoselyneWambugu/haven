import { ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native'
import { colors } from '@/theme'
import { Button } from './Button'
import { Text } from './Text'
import { Sketch } from './Sketch'
import { useSegments } from 'expo-router'
import { now } from '@/lib/clock'
import { sketchFor } from '@/lib/sketches'

/** True on a desktop-sized window. The portal lays out in two columns there and stacks on narrow ones. */
export function useWide(): boolean {
  return useWindowDimensions().width >= 900
}

/** A page in the portal: a title, a short line under it, and content with comfortable margins. */
export function PortalPage({ title, sub, actions, children, testID, gap = 18 }: { title: string; sub?: string; actions?: React.ReactNode; children: React.ReactNode; testID?: string; gap?: number }) {
  const staff = (useSegments()[0] as string | undefined) === 'staff'
  const wide = useWide()
  return (
    <ScrollView
      testID={testID}
      // The staff dashboard fills the window; on a very wide screen the content stops at a readable width and stays centred.
      contentContainerStyle={{ padding: wide ? 28 : 16, paddingBottom: 56, gap, ...(staff ? { width: '100%', maxWidth: 1680, alignSelf: 'center' as const } : null) }}
      style={{ flex: 1, backgroundColor: 'transparent' }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <View style={{ gap: 4, flexShrink: 1 }}>
          <Text variant="title">{title}</Text>
          {sub ? (
            <Text variant="small" muted>
              {sub}
            </Text>
          ) : null}
        </View>
        {actions ?? (wide ? <Sketch testID="page-note" text={sketchFor(staff ? 'staff' : 'portal', now())} deco="smile" tilt={-3} size={26} align="right" /> : null)}
      </View>
      {children}
    </ScrollView>
  )
}

/** A white panel with an optional heading. */
export function Panel({ title, children, style, tone = 'milk', testID }: { title?: string; children: React.ReactNode; style?: ViewStyle; tone?: 'milk' | 'lichen' | 'sun'; testID?: string }) {
  const bg = { milk: colors.milk, lichen: colors.lichen, sun: colors.sunSoft }[tone]
  return (
    <View testID={testID} style={[{ backgroundColor: bg, borderRadius: 26, padding: 20, gap: 12, borderWidth: tone === 'milk' ? 1 : 0, borderColor: colors.line }, style]}>
      {title ? <Text variant="h3">{title}</Text> : null}
      {children}
    </View>
  )
}

/** A big number with a small label. Nothing here ranks therapists against each other (THR-15). */
export function Stat({ value, label, tone }: { value: string; label: string; tone?: 'sun' }) {
  return (
    <View style={{ flex: 1, minWidth: 140, backgroundColor: tone === 'sun' ? colors.sunSoft : colors.milk, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 2 }} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="title">{value}</Text>
      <Text variant="small" muted>
        {label}
      </Text>
    </View>
  )
}

/** A number with minus and plus buttons. */
export function Stepper({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
      <Text variant="small" style={{ flex: 1 }}>
        {label}
      </Text>
      <Button size="sm" variant="quiet" label="−" accessibilityHint={`Lower ${label}`} onPress={() => onChange(Math.max(min, value - step))} />
      <Text variant="label" style={{ minWidth: 28, textAlign: 'center' }} accessibilityLabel={`${label}: ${value}`}>
        {value}
      </Text>
      <Button size="sm" variant="quiet" label="+" accessibilityHint={`Raise ${label}`} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  )
}

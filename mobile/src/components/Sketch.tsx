import { View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { Text } from './Text'
import { colors, font } from '@/theme'

/**
 * A handwritten note, a little tilted, with a hand-drawn underline, arrow or smile. It is decoration, so screen readers skip it:
 * the same message is never the only way to find anything.
 */
export function Sketch({ text, deco = 'underline', tilt = -4, size = 20, color = colors.ink, align = 'left', maxWidth, testID }: {
  text: string
  deco?: 'underline' | 'arrow' | 'smile' | 'none'
  tilt?: number
  size?: number
  color?: string
  align?: 'left' | 'right' | 'center'
  maxWidth?: number
  testID?: string
}) {
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ maxWidth, transform: [{ rotate: `${tilt}deg` }], alignItems: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start', alignSelf: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start' }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        <Text style={{ fontFamily: font.hand, fontSize: size, lineHeight: size * 1.02, color }}>{text}</Text>
        {deco === 'arrow' ? (
          <Svg width={26} height={16} viewBox="0 0 26 16" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M2 12c6-1 12-4 20-8M16 3l6 1-2 6" />
          </Svg>
        ) : null}
        {deco === 'smile' ? (
          <Svg width={20} height={20} viewBox="0 0 20 20" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round">
            <Circle cx={10} cy={10} r={8} />
            <Path d="M6.5 11.5c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3M7 7.5v.5M13 7.5v.5" />
          </Svg>
        ) : null}
      </View>
      {deco === 'underline' ? (
        <Svg width={Math.min(220, Math.max(60, text.length * size * 0.42))} height={8} viewBox="0 0 120 8" preserveAspectRatio="none" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" style={{ marginTop: 1 }}>
          <Path d="M2 5c18-4 36-4 56-2s38 2 60-1" />
        </Svg>
      ) : null}
    </View>
  )
}

/** A small line drawing to sit in a corner: a sun, a sprout, a heart, a cloud, a star, a wave or a bird. */
export type DoodleName = 'sun' | 'sprout' | 'heart' | 'cloud' | 'star' | 'wave' | 'bird'
const PATHS: Record<DoodleName, string> = {
  sun: 'M24 14a10 10 0 1 0 .1 0M24 2v6M24 40v6M2 24h6M40 24h6M8.5 8.5l4 4M35.5 35.5l4 4M39.5 8.5l-4 4M12.5 35.5l-4 4',
  sprout: 'M24 44V24M24 26c-9 0-14-5-14-13 9 0 14 5 14 13ZM24 30c8 0 13-4 14-11-8 0-13 4-14 11Z',
  heart: 'M24 40S6 30 6 17a9 9 0 0 1 18-4 9 9 0 0 1 18 4c0 13-18 23-18 23Z',
  cloud: 'M14 34a8 8 0 0 1-1-16 11 11 0 0 1 21-2 8.5 8.5 0 0 1 1 18Z',
  star: 'M24 5l5.5 12 13 1.5-9.7 8.8 2.8 12.9L24 33l-11.6 7.2 2.8-12.9L5.5 18.5l13-1.5Z',
  wave: 'M3 18c5-7 10-7 15 0s10 7 15 0 10-7 12 0M3 32c5-7 10-7 15 0s10 7 15 0 10-7 12 0',
  bird: 'M4 22c8-2 14 0 20 8 6-8 12-10 20-8-6 2-10 6-12 12-3-3-5-4-8-4s-5 1-8 4C14 28 10 24 4 22Z',
}
export function Doodle({ name, size = 40, color = colors.ink, opacity = 0.55, tilt = 0 }: { name: DoodleName; size?: number; color?: string; opacity?: number; tilt?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ opacity, transform: [{ rotate: `${tilt}deg` }] }}>
      <Svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d={PATHS[name]} />
      </Svg>
    </View>
  )
}

import { useEffect, useRef } from 'react'
import { Animated, Easing, Platform, View } from 'react-native'
import { Button } from '@/components/Button'
import { useReducedMotion } from '@/components/Art'
import { Botanical } from '@/components/Botanicals'
import { Photo } from '@/components/Photo'
import { Sketch } from '@/components/Sketch'
import { Screen, TopBar } from '@/components/Layout'
import { Text } from '@/components/Text'
import { useT } from '@/i18n'
import { go } from '@/lib/nav'
import { colors, font } from '@/theme'

const native = Platform.OS !== 'web'
const WORD_MS = 110

/** One line of words that rise into place one after another. Still, and all at once, for anyone who prefers reduced motion. */
function Words({ text, start, reduced, italic, color }: { text: string; start: number; reduced: boolean; italic?: boolean; color: string }) {
  const words = text.split(' ')
  const v = useRef(words.map(() => new Animated.Value(reduced ? 1 : 0))).current
  useEffect(() => {
    if (reduced) return v.forEach((x) => x.setValue(1))
    const run = Animated.stagger(WORD_MS, v.map((x) => Animated.timing(x, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: native })))
    const t = setTimeout(() => run.start(), start)
    return () => {
      clearTimeout(t)
      run.stop()
    }
  }, [reduced, start, v])
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {words.map((w, i) => (
        <Animated.View key={i} style={{ opacity: v[i], transform: [{ translateY: v[i].interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
          <Text variant="display" color={color} style={italic ? { fontFamily: font.hand, fontSize: 50, lineHeight: 46, letterSpacing: 0 } : { fontSize: 40, lineHeight: 44 }}>
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </Text>
        </Animated.View>
      ))}
    </View>
  )
}

/** The first thing a person sees: a calm place and a plain promise. Get started asks who you are; signing in does not, because Echo already knows. */
export default function Welcome() {
  const t = useT()
  const reduced = useReducedMotion()
  const rest = useRef(new Animated.Value(reduced ? 1 : 0)).current
  useEffect(() => {
    if (reduced) return rest.setValue(1)
    const id = setTimeout(() => Animated.timing(rest, { toValue: 1, duration: 800, useNativeDriver: native }).start(), 1800)
    return () => clearTimeout(id)
  }, [reduced, rest])
  return (
    <Screen testID="welcome" scroll={false} bare header={<TopBar logo />} gap={16}
      footer={
        <>
          <Button testID="get-started" label={t('Get started')} onPress={() => go('/who')} />
          <Button testID="have-account" label={t('I already have an account')} variant="ghost" onPress={() => go('/login')} />
          <Text variant="caption" align="center" muted>
            Echo is peer support, not emergency care.
          </Text>
        </>
      }
    >
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 8, gap: 18 }}>
        <View style={{ flex: 1, maxHeight: 440, minHeight: 170 }}>
          <Photo scene="forest-mist" style={{ flex: 1, borderRadius: 32 }} />
          <Botanical name="lotus-corner" size={170} opacity={0.95} style={{ right: -34, bottom: -52 }} />
          <Botanical name="leaves-edge" size={150} opacity={0.95} style={{ left: -34, bottom: -44 }} />
          <View style={{ position: 'absolute', top: 16, left: 18 }}>
            <Sketch text="Small steps, big healing" deco="arrow" tilt={-4} size={22} color={colors.milk} />
          </View>
        </View>
        <View accessibilityRole="header" accessibilityLabel={`${t('A space to speak.')} ${t('Someone to listen.')}`}>
          <Words text={t('A space to speak.')} start={400} reduced={reduced} color={colors.ink} />
          <Words text={t('Someone to listen.')} start={1100} reduced={reduced} italic color={colors.sage} />
        </View>
        <Animated.View style={{ opacity: rest }}>
          <Text variant="body" muted>
            Talk anonymously with people who understand, or with a verified therapist.
          </Text>
        </Animated.View>
      </View>
    </Screen>
  )
}

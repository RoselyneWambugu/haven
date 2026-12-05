import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { colors } from '@/theme'
import { Text } from './Text'

/** The FARM lotus mark: three rows of sage petals and a small bud in the centre. Flat fills, so it stays clear at small sizes. */
export function FarmMark({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M100,152 Q85,88.2 100,36 Q115,88.2 100,152 Z" fill="#46603c" />
      <Path d="M106,153 Q113.98,93.26 151.6,59.5 Q148.1,109.9 106,153 Z" fill="#5c7a4f" />
      <Path d="M94,153 Q86.02,93.26 48.4,59.5 Q51.86,109.9 94,153 Z" fill="#5c7a4f" />
      <Path d="M110,154 Q131.88,105.17 177.77,101.02 Q162.68,144.57 110,154 Z" fill="#6f8f61" />
      <Path d="M90,154 Q68.12,105.17 22.23,101.02 Q37.32,144.57 90,154 Z" fill="#6f8f61" />
      <Path d="M114,156 Q140.64,117.41 176.08,140.51 Q155.64,177.55 114,156 Z" fill="#8aa876" />
      <Path d="M86,156 Q59.36,117.41 23.92,140.51 Q44.36,177.55 86,156 Z" fill="#8aa876" />
      <Path d="M100,150 Q91,129.1 100,112 Q109,129.1 100,150 Z" fill="#a9c48e" />
    </Svg>
  )
}

/** A thin strip at the bottom of every page: the FARM mark and the word FARM. */
export function FarmFooter({ bottomInset = 0 }: { bottomInset?: number }) {
  return (
    <View
      testID="farm-footer"
      accessible
      accessibilityLabel="FARM"
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingTop: 8, paddingBottom: 8 + bottomInset, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.milk }}
    >
      <FarmMark size={18} />
      <Text variant="small" bold color={colors.muted}>
        FARM
      </Text>
    </View>
  )
}

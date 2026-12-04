import { View } from 'react-native'
import { Photo, Shade } from './Photo'
import { Sketch } from './Sketch'
import type { Scene } from '@/lib/photos'
import { colors } from '@/theme'

/**
 * A rounded picture banner for the top of a page, with an optional handwritten note on it. It is decoration: the page's own title and text
 * stay below it, so nothing depends on the picture.
 */
export function PageHero({ scene, note, height = 110, testID }: { scene: Scene; note?: string; height?: number; testID?: string }) {
  return (
    <View testID={testID} style={{ height, borderRadius: 26, overflow: 'hidden', justifyContent: 'flex-end', padding: 16 }}>
      <Photo scene={scene} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      <Shade from={0.25} strength={0.55} />
      {note ? <Sketch text={note} deco="smile" tilt={-3} size={28} color={colors.milk} /> : null}
    </View>
  )
}

import { StyleSheet, View } from 'react-native'
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg'
import { useId } from 'react'

/**
 * Lotus flowers and leaves, drawn as soft line art, for the edges of screens. They sit behind everything, never take a tap, and are hidden
 * from screen readers: they are decoration only. On a light screen they are sage and moss; on a dark one, lichen.
 */
export type BotanicalTone = 'light' | 'dark'

const PAL = {
  light: { stroke: '#4E6B58', petalA: '#FCFBF8', petalB: '#C3CFBA', leafA: '#DCE3D3', leafB: '#9DB3A1', gold: '#B08A4F' },
  dark: { stroke: '#DCE3D3', petalA: 'rgba(220,227,211,0.20)', petalB: 'rgba(120,148,127,0.30)', leafA: 'rgba(120,148,127,0.28)', leafB: 'rgba(120,148,127,0.10)', gold: '#D9B672' },
} as const

const LEAF = 'M0 0C8-13 26-15 42 0C26 11 8 13 0 0Z'
const LEAF_VEIN = 'M3 0C15-1 26-1 38 0'

/** A branch with leaves along a curve; `flip` turns it the other way. */
function Sprig({ x, y, rot = 0, scale = 1, pal, id }: { x: number; y: number; rot?: number; scale?: number; pal: (typeof PAL)[BotanicalTone]; id: string }) {
  const leaves: [number, number, number, number][] = [
    [6, -4, -62, 0.9], [14, -18, 28, 0.85], [30, -34, -50, 0.95], [40, -52, 36, 0.8], [58, -66, -38, 0.9], [66, -84, 28, 0.7], [84, -92, -24, 0.7],
  ]
  return (
    <G transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`}>
      <Path d="M0 0C10-30 30-60 52-96" stroke={pal.stroke} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      {leaves.map(([lx, ly, a, s], i) => (
        <G key={i} transform={`translate(${lx} ${ly}) rotate(${a}) scale(${s})`}>
          <Path d={LEAF} fill={`url(#${id}l)`} stroke={pal.stroke} strokeWidth={1.3} strokeLinejoin="round" />
          <Path d={LEAF_VEIN} stroke={pal.stroke} strokeWidth={0.9} fill="none" strokeLinecap="round" opacity={0.7} />
        </G>
      ))}
    </G>
  )
}

/** One lotus flower, open, sitting on the water. */
function Lotus({ x, y, scale = 1, rot = 0, pal, id }: { x: number; y: number; scale?: number; rot?: number; pal: (typeof PAL)[BotanicalTone]; id: string }) {
  const petal = { fill: `url(#${id}p)`, stroke: pal.stroke, strokeWidth: 1.5, strokeLinejoin: 'round' as const }
  const vein = { stroke: pal.stroke, strokeWidth: 0.9, fill: 'none' as const, strokeLinecap: 'round' as const, opacity: 0.6 }
  return (
    <G transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`}>
      {/* outer petals */}
      <Path d="M0 0C-44 6-82-14-96-48C-58-52-18-34 0 0Z" {...petal} />
      <Path d="M0 0C44 6 82-14 96-48C58-52 18-34 0 0Z" {...petal} />
      {/* middle petals */}
      <Path d="M0 0C-38-8-60-40-62-80C-30-70-6-38 0 0Z" {...petal} />
      <Path d="M0 0C38-8 60-40 62-80C30-70 6-38 0 0Z" {...petal} />
      {/* centre petal */}
      <Path d="M0 0C-22-26-24-62 0-100C24-62 22-26 0 0Z" {...petal} />
      <Path d="M0-8C-6-34-6-60 0-88" {...vein} />
      <Path d="M-6-8C-30-22-44-44-50-66" {...vein} />
      <Path d="M6-8C30-22 44-44 50-66" {...vein} />
      <Path d="M-8-4C-40-4-66-18-82-40" {...vein} />
      <Path d="M8-4C40-4 66-18 82-40" {...vein} />
      {/* the golden heart, and the water line */}
      <Path d="M-5-4C-5-12 5-12 5-4Z" fill={pal.gold} opacity={0.9} />
      <Path d="M-70 6C-40 14-18 10 0 12C18 10 40 14 70 6" stroke={pal.stroke} strokeWidth={1.1} fill="none" strokeLinecap="round" opacity={0.45} />
    </G>
  )
}

export type BotanicalName = 'lotus-corner' | 'lotus-edge' | 'leaves-edge' | 'lotus-pair'

/**
 * A piece of botanical art in its own box. It is drawn big and cropped by the screen edge (pass negative offsets), the way the leaves
 * crowd in from the side of the screen in a photograph.
 */
export function Botanical({ name, size = 220, tone = 'light', opacity = 1, flip = false, style }: { name: BotanicalName; size?: number; tone?: BotanicalTone; opacity?: number; flip?: boolean; style?: object }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const pal = PAL[tone]
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ position: 'absolute', width: size, height: size, opacity, transform: [{ scaleX: flip ? -1 : 1 }] }, style]}
    >
      <Svg width={size} height={size} viewBox="0 0 240 240" fill="none">
        <Defs>
          <LinearGradient id={`${id}p`} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={pal.petalB} />
            <Stop offset="1" stopColor={pal.petalA} />
          </LinearGradient>
          <LinearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={pal.leafA} />
            <Stop offset="1" stopColor={pal.leafB} />
          </LinearGradient>
        </Defs>
        {name === 'lotus-corner' ? (
          <>
            <Sprig x={40} y={230} rot={-8} scale={1.1} pal={pal} id={id} />
            <Sprig x={150} y={236} rot={14} scale={0.9} pal={pal} id={id} />
            <Lotus x={110} y={184} scale={0.95} rot={-6} pal={pal} id={id} />
          </>
        ) : null}
        {name === 'lotus-edge' ? (
          <>
            <Sprig x={20} y={210} rot={-20} scale={1.05} pal={pal} id={id} />
            <Lotus x={84} y={170} scale={0.8} rot={8} pal={pal} id={id} />
            <Lotus x={170} y={208} scale={0.5} rot={-12} pal={pal} id={id} />
          </>
        ) : null}
        {name === 'leaves-edge' ? (
          <>
            <Sprig x={30} y={236} rot={-4} scale={1.25} pal={pal} id={id} />
            <Sprig x={96} y={236} rot={18} scale={1} pal={pal} id={id} />
            <Sprig x={14} y={150} rot={-30} scale={0.8} pal={pal} id={id} />
          </>
        ) : null}
        {name === 'lotus-pair' ? (
          <>
            <Lotus x={80} y={190} scale={0.85} rot={-8} pal={pal} id={id} />
            <Lotus x={168} y={176} scale={0.62} rot={14} pal={pal} id={id} />
            <Sprig x={196} y={236} rot={20} scale={0.75} pal={pal} id={id} />
          </>
        ) : null}
      </Svg>
    </View>
  )
}

/**
 * The edge decoration a screen carries by default: a lotus and leaves peeking in at the top right, and leaves climbing the lower left,
 * where the floating bar sits on a tab screen. Drawn behind cards, so it shows in the margins and the empty space, as in the reference.
 */
export function EdgeBlooms({ tab, tone = 'light', top = true }: { tab?: boolean; tone?: BotanicalTone; top?: boolean }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {top ? <Botanical name="lotus-edge" size={200} tone={tone} opacity={tone === 'dark' ? 0.9 : 0.5} style={{ right: -92, top: 48, transform: [{ rotate: '-78deg' }] }} /> : null}
      <Botanical name="leaves-edge" size={tab ? 210 : 190} tone={tone} opacity={tone === 'dark' ? 0.9 : 0.55} style={{ left: -78, bottom: tab ? 36 : 12 }} />
      {tab ? <Botanical name="lotus-edge" size={150} tone={tone} opacity={0.5} flip style={{ right: -56, bottom: 150 }} /> : null}
    </View>
  )
}

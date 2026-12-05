import { useId, useState } from 'react'
import { Image, View, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg'
import { THERAPISTS } from '@/data/seed'
import { lookFor, type Scene } from '@/lib/photos'
import { useDb } from '@/store/db'

/**
 * Pictures. Until real photographs are added, these are drawn scenes (misty forest, calm sea, soft window light, a candle, plants) in the
 * app's soft colours. Each fills whatever box it is put in and crops from the centre, exactly as a photograph would, so swapping in a real
 * photo later does not change any layout. They are decoration: screen readers skip them unless a label is given.
 */
const ID = (raw: string) => raw.replace(/[^a-zA-Z0-9]/g, '')

function Pines({ w, h, y, count, fill, seed, size }: { w: number; h: number; y: number; count: number; fill: string; seed: number; size: number }) {
  // A steady pseudo-random spread, so the picture never shifts between renders.
  let r = seed
  const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296)
  const out = []
  for (let k = 0; k < count; k++) {
    const x = rnd() * (w + 20) - 10
    const s = (0.7 + rnd() * 0.55) * size
    out.push(<Path key={k} d={`M${x} ${y - s * 1.9} L${x - s * 0.42} ${y - s * 0.9} L${x - s * 0.2} ${y - s * 0.9} L${x - s * 0.55} ${y} L${x + s * 0.55} ${y} L${x + s * 0.2} ${y - s * 0.9} L${x + s * 0.42} ${y - s * 0.9}Z`} fill={fill} />)
    out.push(<Rect key={`t${k}`} x={x - 1.5} y={y} width={3} height={Math.max(0, h - y)} fill={fill} />)
  }
  return <G>{out}</G>
}

const W = 200
const H = 120

function SceneArt({ scene, uid }: { scene: Scene; uid: string }) {
  const g = (n: string) => `url(#${uid}${n})`
  switch (scene) {
    case 'forest-mist':
    case 'forest-dusk': {
      const dusk = scene === 'forest-dusk'
      const sky: [string, string] = dusk ? ['#36443F', '#6E7D74'] : ['#B9C2BC', '#DDE0D8']
      const far = dusk ? '#55655D' : '#9CA9A2'
      const mid = dusk ? '#3C4B44' : '#6F8279'
      const tree = dusk ? '#1B2621' : '#27362F'
      const tree2 = dusk ? '#121B17' : '#1B2823'
      return (
        <>
          <Defs>
            <LinearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={sky[0]} /><Stop offset="1" stopColor={sky[1]} /></LinearGradient>
            <LinearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#ffffff" stopOpacity="0" /><Stop offset="1" stopColor={sky[1]} stopOpacity="0.8" /></LinearGradient>
          </Defs>
          <Rect width={W} height={H} fill={g('s')} />
          <Path d={`M-10 ${H * 0.55} L${W * 0.22} ${H * 0.3} L${W * 0.4} ${H * 0.5} L${W * 0.62} ${H * 0.22} L${W * 0.85} ${H * 0.48} L${W + 10} ${H * 0.36} V${H} H-10Z`} fill={far} opacity={0.9} />
          <Rect width={W} height={H} fill={g('f')} opacity={0.55} />
          <Path d={`M-10 ${H * 0.7} Q ${W * 0.3} ${H * 0.45} ${W * 0.55} ${H * 0.66} T ${W + 10} ${H * 0.6} V${H} H-10Z`} fill={mid} />
          <Pines w={W} h={H} y={H * 0.78} count={9} fill={tree2} seed={3} size={H * 0.16} />
          <Pines w={W} h={H} y={H * 1.02} count={11} fill={tree} seed={7} size={H * 0.28} />
          <Rect width={W} height={H} fill={g('f')} opacity={0.3} />
        </>
      )
    }
    case 'sea-day':
    case 'sea-night': {
      const day = scene === 'sea-day'
      const [a, b, c] = day ? ['#C9D7D6', '#E9E4D6', '#7FA3A6'] : ['#2A3A45', '#566C73', '#1B2A33']
      return (
        <>
          <Defs>
            <LinearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={a} /><Stop offset="0.55" stopColor={b} /><Stop offset="0.56" stopColor={c} /><Stop offset="1" stopColor={a} />
            </LinearGradient>
          </Defs>
          <Rect width={W} height={H} fill={g('s')} />
          <Circle cx={W * 0.66} cy={H * 0.42} r={H * 0.12} fill="#F7EBD3" opacity={0.9} />
          {[0, 1, 2, 3, 4].map((k) => <Rect key={k} x={W * (0.2 + 0.12 * k)} y={H * (0.6 + 0.06 * k)} width={W * (0.5 - 0.06 * k)} height={1.6} fill="#ffffff" opacity={0.35} />)}
        </>
      )
    }
    case 'room-warm':
      return (
        <>
          <Defs>
            <LinearGradient id={`${uid}s`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#EBD9BD" /><Stop offset="1" stopColor="#CDB48F" /></LinearGradient>
            <LinearGradient id={`${uid}l`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFF6DE" stopOpacity="0.9" /><Stop offset="1" stopColor="#FFF6DE" stopOpacity="0" /></LinearGradient>
          </Defs>
          <Rect width={W} height={H} fill={g('s')} />
          <Path d={`M${W * 0.1} ${H * 0.05} H${W * 0.55} L${W * 0.95} ${H * 0.95} H${W * 0.5}Z`} fill={g('l')} />
          <Ellipse cx={W * 0.78} cy={H * 0.86} rx={W * 0.26} ry={H * 0.1} fill="#000000" opacity={0.13} />
          <Rect x={W * 0.68} y={H * 0.55} width={W * 0.2} height={H * 0.3} rx={6} fill="#B9906A" />
        </>
      )
    case 'leaf': {
      const leaf = (cx: number, cy: number, rot: number, sc: number, fill: string, k: number) => (
        <G key={k} transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${sc})`}>
          <Path d="M0 0 C-30 -30 -30 -80 0 -110 C30 -80 30 -30 0 0Z" fill={fill} />
          <Path d="M0 0 V-100" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.5} />
        </G>
      )
      return (
        <>
          <Defs>
            <LinearGradient id={`${uid}s`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#DFE5D6" /><Stop offset="1" stopColor="#C3CFBA" /></LinearGradient>
          </Defs>
          <Rect width={W} height={H} fill={g('s')} />
          {leaf(W * 0.3, H * 1.05, -24, H / 90, '#6F8C74', 0)}
          {leaf(W * 0.55, H * 1.1, 6, H / 80, '#4F6E58', 1)}
          {leaf(W * 0.78, H * 1.05, 30, H / 95, '#86A08A', 2)}
          {leaf(W * 0.15, H * 0.8, -50, H / 130, '#9CB39D', 3)}
        </>
      )
    }
    case 'candle':
      return (
        <>
          <Defs>
            <RadialGradient id={`${uid}r`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFD58A" /><Stop offset="0.25" stopColor="#E9A04F" stopOpacity="0.7" /><Stop offset="1" stopColor="#E9A04F" stopOpacity="0" /></RadialGradient>
          </Defs>
          <Rect width={W} height={H} fill="#1B1F1D" />
          <Circle cx={W * 0.5} cy={H * 0.45} r={H * 0.55} fill={g('r')} />
          <Rect x={W * 0.46} y={H * 0.5} width={W * 0.08} height={H * 0.4} rx={3} fill="#E9DFC9" />
          <Path d={`M${W * 0.5} ${H * 0.3} q${W * 0.05} ${H * 0.1} 0 ${H * 0.18} q${-W * 0.05} ${-H * 0.08} 0 ${-H * 0.18}Z`} fill="#FFE7A8" />
        </>
      )
    case 'hills-dawn':
    default:
      return (
        <>
          <Defs>
            <LinearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#E8C9A6" /><Stop offset="1" stopColor="#F3E6D2" /></LinearGradient>
          </Defs>
          <Rect width={W} height={H} fill={g('s')} />
          <Circle cx={W * 0.7} cy={H * 0.4} r={H * 0.16} fill="#E9A15B" opacity={0.9} />
          <Path d={`M-10 ${H * 0.62} Q ${W * 0.25} ${H * 0.4} ${W * 0.5} ${H * 0.6} T ${W + 10} ${H * 0.55} V${H} H-10Z`} fill="#C9A98F" />
          <Path d={`M-10 ${H * 0.76} Q ${W * 0.3} ${H * 0.58} ${W * 0.6} ${H * 0.74} T ${W + 10} ${H * 0.7} V${H} H-10Z`} fill="#8E9A86" />
          <Path d={`M-10 ${H * 0.9} Q ${W * 0.4} ${H * 0.78} ${W + 10} ${H * 0.88} V${H} H-10Z`} fill="#3C4B3F" />
        </>
      )
  }
}

/** A scene that fills its box and crops from the centre. */
export function Photo({ scene, style, label, testID }: { scene: Scene; style?: ViewStyle; label?: string; testID?: string }) {
  const uid = ID(useId())
  return (
    <View
      testID={testID}
      style={[{ overflow: 'hidden', backgroundColor: '#DCE3D3' }, style]}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      accessibilityLabel={label}
      accessibilityRole={label ? 'image' : undefined}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <SceneArt scene={scene} uid={uid} />
      </Svg>
    </View>
  )
}

/** A portrait stand-in for a person, steady for the same id. Replaced by their own photo once they add one. */
export function Portrait({ id, style, label }: { id: string; style?: ViewStyle; label?: string }) {
  const uid = ID(useId())
  const l = lookFor(id)
  const w = 100
  const h = 120
  // A therapist's own picture, once they add one. Until then (or if it won't load) the drawn portrait stays.
  const photoUrl = useDb((s) => (s.directoryVersion >= 0 ? THERAPISTS.find((t) => t.id === id)?.photoUrl : undefined))
  const [failed, setFailed] = useState<string | null>(null)
  if (photoUrl && failed !== photoUrl) {
    return (
      <View
        testID="portrait-photo"
        style={[{ overflow: 'hidden', backgroundColor: l.bg[0] }, style]}
        accessibilityElementsHidden={!label}
        importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
        accessibilityLabel={label}
        accessibilityRole={label ? 'image' : undefined}
      >
        <Image source={{ uri: photoUrl }} resizeMode="cover" onError={() => setFailed(photoUrl)} style={{ width: '100%', height: '100%' }} />
      </View>
    )
  }
  return (
    <View
      style={[{ overflow: 'hidden', backgroundColor: l.bg[0] }, style]}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      accessibilityLabel={label}
      accessibilityRole={label ? 'image' : undefined}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={`${uid}b`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={l.bg[0]} /><Stop offset="1" stopColor={l.bg[1]} /></LinearGradient>
          <RadialGradient id={`${uid}k`} cx="0.4" cy="0.35" r="0.7"><Stop offset="0" stopColor="#ffffff" stopOpacity="0.25" /><Stop offset="1" stopColor="#000000" stopOpacity="0.16" /></RadialGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#${uid}b)`} />
        <Circle cx={w * 0.2} cy={h * 0.25} r={w * 0.18} fill="#ffffff" opacity={0.3} />
        <Circle cx={w * 0.85} cy={h * 0.4} r={w * 0.12} fill="#ffffff" opacity={0.2} />
        <Path d={`M${w * 0.05} ${h + 4} Q${w * 0.08} ${h * 0.72} ${w * 0.5} ${h * 0.7} Q${w * 0.92} ${h * 0.72} ${w * 0.95} ${h + 4}Z`} fill={l.cloth} />
        <Rect x={w * 0.42} y={h * 0.5} width={w * 0.16} height={h * 0.24} rx={w * 0.04} fill={l.skin} />
        <Ellipse cx={w * 0.5} cy={h * 0.4} rx={w * 0.18} ry={h * 0.2} fill={l.skin} />
        <Path d={`M${w * 0.3} ${h * 0.42} Q${w * 0.28} ${h * 0.14} ${w * 0.5} ${h * 0.15} Q${w * 0.74} ${h * 0.14} ${w * 0.7} ${h * 0.42} Q${w * 0.68} ${h * 0.27} ${w * 0.5} ${h * 0.26} Q${w * 0.33} ${h * 0.27} ${w * 0.3} ${h * 0.42}Z`} fill={l.hair} />
        <Rect width={w} height={h} fill={`url(#${uid}k)`} />
      </Svg>
    </View>
  )
}

/** A soft dark fade up from the bottom of a picture, so white words on it stay readable. */
export function Shade({ from = 0.3, strength = 0.78 }: { from?: number; strength?: number }) {
  const uid = ID(useId())
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10">
        <Defs>
          <LinearGradient id={`${uid}sh`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={from} stopColor="#0E1612" stopOpacity="0" />
            <Stop offset="1" stopColor="#0E1612" stopOpacity={strength} />
          </LinearGradient>
        </Defs>
        <Rect width="10" height="10" fill={`url(#${uid}sh)`} />
      </Svg>
    </View>
  )
}

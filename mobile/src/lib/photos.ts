/** Which picture goes with which subject. Pictures are chosen by topic so a member can find a subject without reading. */
export type Scene = 'forest-mist' | 'forest-dusk' | 'sea-day' | 'sea-night' | 'room-warm' | 'leaf' | 'candle' | 'hills-dawn'

const BY_TOPIC: Record<string, Scene> = {
  grief: 'candle',
  anxiety: 'sea-day',
  loneliness: 'room-warm',
  'work stress': 'forest-mist',
  relationships: 'leaf',
  family: 'room-warm',
  wellbeing: 'hills-dawn',
  depression: 'forest-dusk',
  sleep: 'sea-night',
  'the latest talk': 'room-warm',
  gossip: 'room-warm',
  polls: 'leaf',
}
const ALL: Scene[] = ['forest-mist', 'forest-dusk', 'sea-day', 'sea-night', 'room-warm', 'leaf', 'candle', 'hills-dawn']

/** The same word always gets the same picture. A topic we have not seen gets one by its letters. */
export function sceneForTopic(topic: string): Scene {
  const k = topic.trim().toLowerCase()
  if (BY_TOPIC[k]) return BY_TOPIC[k]
  let h = 0
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return ALL[h % ALL.length]
}

export interface Look { skin: string; hair: string; cloth: string; bg: [string, string] }
const SKINS = ['#C79570', '#8D5B3B', '#B9784F', '#D2A57E', '#6E4630']
const HAIRS = ['#2A1D12', '#1B1410', '#3A2A1E', '#0F0B08']
const CLOTHS = ['#4C6A58', '#B49A63', '#6F8C74', '#33423B', '#8A9A8F']
const BGS: [string, string][] = [['#D9DDD0', '#BFC8BB'], ['#CBD5D3', '#A9B8B6'], ['#EDE3CF', '#D9CBAE'], ['#DCE3D3', '#C3CFBA']]

/** A steady stand-in portrait look for a person (until a real photo is added): the same id always looks the same. */
export function lookFor(id: string): Look {
  let h = 7
  for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) >>> 0
  return { skin: SKINS[h % SKINS.length], hair: HAIRS[(h >>> 3) % HAIRS.length], cloth: CLOTHS[(h >>> 5) % CLOTHS.length], bg: BGS[(h >>> 7) % BGS.length] }
}

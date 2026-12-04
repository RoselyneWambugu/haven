/**
 * The little handwritten notes that sit around the app, like a friend's margin notes. Each place has a few; one is chosen by the day,
 * so a note stays put for the whole day and a new one greets you tomorrow. They are gentle, never pushy, and never promise a cure.
 */
export type SketchPlace = 'home-top' | 'home-bottom' | 'therapists' | 'community' | 'watch' | 'chats' | 'me' | 'sessions' | 'portal' | 'staff' | 'empty'

export const SKETCHES: Record<SketchPlace, string[]> = {
  'home-top': ['Small steps, big healing', 'One breath at a time', 'You showed up. That counts.', 'Be gentle with yourself'],
  'home-bottom': ['Better than yesterday', 'Rest is progress too', 'Slow is still moving', 'Proud of you'],
  therapists: ['Good day :)', 'Asking for help is brave', 'You deserve to be heard', 'Take your time'],
  community: ['You belong here', 'Kind words go far', 'Someone needed to read this', 'Say it, you are not alone'],
  watch: ['Press play, breathe out', 'Ten minutes for you', 'Learn something kind today', 'Sit back, you earned it'],
  chats: ['Be kind, be heard', 'Listen, then share', 'It is okay to pause', 'Two voices are lighter'],
  me: ['You are doing great', 'Look how far you have come', 'Your pace is the right pace', 'Be your own friend'],
  sessions: ['Plan today, heal gently', 'Show up for yourself', 'One session at a time', 'Good things take time'],
  portal: ['Listening is the work', 'One person at a time', 'You are not alone in this', 'Rest counts as work too'],
  staff: ['Careful work, kindly done', 'Behind every case is a person', 'Slow down on the hard ones', 'Thank you for keeping people safe'],
  empty: ['A fresh page', 'Nothing yet, and that is okay', 'Start small', 'Whenever you are ready'],
}

/** The note for a place on a given day (days since 1970, East Africa Time not needed: it only has to be steady for a day). */
export function sketchFor(place: SketchPlace, atMs: number): string {
  const list = SKETCHES[place]
  const day = Math.floor(atMs / 86_400_000)
  return list[((day % list.length) + list.length) % list.length]
}

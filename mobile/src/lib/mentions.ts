import type { ForumPost } from '@/api/types'

/** Tagging people in a comment by pen name (@PenName). Only people already in the conversation can be tagged. */
export const MAX_TAGS = 5

const TAG = /(^|[^A-Za-z0-9_@])@([A-Za-z][A-Za-z0-9_]{2,19})/g

/** The pen names of the people in a conversation: the post's author and everyone who has commented. Never a therapist. `self` adds your own. */
export function threadNames(post: ForumPost, mine: string | undefined, self = false): string[] {
  const out = new Map<string, string>()
  const add = (name: string | undefined, isMine: boolean, therapist: boolean) => {
    if (!name || therapist || (isMine && !self)) return
    if (!out.has(name.toLowerCase())) out.set(name.toLowerCase(), name)
  }
  add(post.authorName, post.mine, false)
  for (const c of post.comments) add(c.authorName, c.mine, !!c.therapistId)
  if (mine && self) add(mine, true, false)
  return [...out.values()]
}

/** The people tagged in `text` who are in `names`, in the order they appear, at most five. */
export function tagsIn(text: string, names: string[]): string[] {
  const byKey = new Map(names.map((n) => [n.toLowerCase(), n]))
  const found: string[] = []
  for (const m of text.matchAll(TAG)) {
    const name = byKey.get(m[2].toLowerCase())
    if (name && !found.includes(name)) found.push(name)
    if (found.length >= MAX_TAGS) break
  }
  return found
}

/** The text with real tags written as plain names, so the contact-details check does not read a tag as a social handle. */
export function untag(text: string, names: string[]): string {
  let out = text
  for (const n of tagsIn(text, names)) out = out.replace(new RegExp(`@${n}(?![A-Za-z0-9_])`, 'gi'), n)
  return out
}

export interface Piece {
  text: string
  tag: boolean
}

/** Splits a comment into plain text and tags, so the tags can be drawn bold. */
export function pieces(text: string, tagged: string[] | undefined): Piece[] {
  if (!tagged || !tagged.length) return [{ text, tag: false }]
  const set = new Set(tagged.map((n) => n.toLowerCase()))
  const out: Piece[] = []
  let last = 0
  for (const m of text.matchAll(TAG)) {
    if (!set.has(m[2].toLowerCase())) continue
    const start = (m.index ?? 0) + m[1].length
    if (start > last) out.push({ text: text.slice(last, start), tag: false })
    out.push({ text: `@${m[2]}`, tag: true })
    last = start + 1 + m[2].length
  }
  if (last < text.length) out.push({ text: text.slice(last), tag: false })
  return out.length ? out : [{ text, tag: false }]
}

/** The "@che" being typed at the very end of the draft, or null. An empty query ("@") lists everyone. */
export function activeTag(text: string): { query: string } | null {
  const m = /(?:^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{0,19})$/.exec(text)
  return m ? { query: m[1] } : null
}

/** Who to suggest for what is being typed: names that start with it first, then names that contain it. */
export function suggest(names: string[], query: string, already: string[] = []): string[] {
  const q = query.toLowerCase()
  const left = names.filter((n) => !already.includes(n))
  return [...left.filter((n) => n.toLowerCase().startsWith(q)), ...left.filter((n) => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q))].slice(0, 6)
}

/** Replaces the "@che" at the end of the draft with the chosen name, and a space. */
export function insertTag(text: string, name: string): string {
  return text.replace(/@([A-Za-z0-9_]{0,19})$/, `@${name} `)
}

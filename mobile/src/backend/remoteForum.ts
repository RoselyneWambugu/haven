import { forum as mockForum } from '@/api/social'
import { spaces as mockSpaces } from '@/api/spaces'
import { notify } from '@/api/notify'
import type { AvatarKind, ForumComment, ForumPost, Res } from '@/api/types'
import { spaceById } from '@/data/spaces'
import { now } from '@/lib/clock'
import { detectBlockedContent, explainBlock } from '@/lib/safety'
import { canChat, planState } from '@/lib/plan'
import { threadNames, untag } from '@/lib/mentions'
import { getDb, update } from '@/store/db'
import { showToast } from '@/store/toast'
import { supabase } from './client'
import { detectNames, explainNames, GOSSIP_SPACE, GOSSIP_TOPIC, isGossip } from '@/lib/gossip'
import { cleanOptions, isPoll, validatePoll } from '@/lib/polls'
import type { PollState } from '@/api/types'

interface RemoteComment { id: string; author_name: string; author_avatar: AvatarKind; author_key?: string; text: string; at: string; mine: boolean; mentions?: string[]; mentions_me?: boolean; likes?: number; my_reaction?: number }
interface RemotePost {
  id: string
  author_name: string
  author_avatar: AvatarKind
  author_key: string
  topic: string
  space: string | null
  title: string
  body: string
  created_at: string
  status: ForumPost['status']
  mine: boolean
  supports: number
  supported_by_me: boolean
  comments: RemoteComment[]
}

type Reply = { ok: true; [k: string]: unknown } | { ok: false; code: string; error: string }
const OFFLINE = 'We couldn’t reach Echo. Check your connection and try again.'
const ms = (iso: string): number => new Date(iso).getTime()

async function rpc(name: string, args?: Record<string, unknown>): Promise<Reply> {
  const { data, error } = await supabase().rpc(name, args)
  if (error) return { ok: false, code: 'network', error: OFFLINE }
  return (data ?? { ok: true }) as Reply
}

const toComment = (c: RemoteComment): ForumComment => ({
  id: c.id, authorName: c.author_name, authorAvatar: c.author_avatar, authorKey: c.author_key, therapistId: null, therapistName: null, text: c.text, at: ms(c.at), hiddenReason: null, mine: c.mine,
  mentions: c.mentions ?? [], mentionsMe: c.mentions_me === true, likes: c.likes ?? 0, myReaction: c.my_reaction === 1 ? 1 : c.my_reaction === -1 ? -1 : 0,
})

const toPost = (p: RemotePost): ForumPost => ({
  id: p.id, authorName: p.author_name, authorAvatar: p.author_avatar, authorKey: p.author_key, topic: p.topic, space: p.space ?? undefined, title: p.title, body: p.body,
  createdAt: ms(p.created_at), supports: p.supports, supportedByMe: p.supported_by_me, comments: p.comments.map(toComment), status: p.status, mine: p.mine,
})

let syncing: Promise<void> | null = null

/** Brings the community and the member's spaces in line with the server, and tells them about replies and posts going live. */
export function syncForum(): Promise<void> {
  if (syncing) return syncing
  syncing = (async () => {
    const { data, error } = await supabase().rpc('forum_feed')
    const d = data as { ok?: boolean; posts?: RemotePost[]; spaces?: string[] } | null
    if (error || !d || d.ok !== true || !Array.isArray(d.posts)) return
    const before = new Map(getDb().posts.map((p) => [p.id, p]))
    const posts = d.posts.map((p) => {
      const post = toPost(p)
      const prevPoll = before.get(p.id)?.poll
      return prevPoll ? { ...post, poll: prevPoll } : post
    })
    // Being tagged is told to the person tagged, wherever the conversation is. Only recent ones, so a new phone does not wake up with a pile.
    const muted = new Set(getDb().mutedAuthors)
    for (const p of posts)
      for (const c of p.comments)
        if (c.mentionsMe && !c.mine && now() - c.at < 7 * 86_400_000 && !(c.authorKey && muted.has(c.authorKey)))
          notify.push('forum', `tag:${c.id}`, 'You were tagged', `${c.authorName} tagged you in “${p.title}”.`, `/forum/${p.id}?comment=${c.id}`)
    for (const p of posts) {
      const prev = before.get(p.id)
      if (!p.mine || !prev) continue
      if (prev.status === 'pending' && p.status === 'published') notify.push('forum', `post:${p.id}`, 'Your post is now live', p.title, `/forum/${p.id}`)
      const known = new Set(prev.comments.map((c) => c.id))
      for (const c of p.comments) if (!c.mine && !c.mentionsMe && !known.has(c.id)) notify.push('forum', `reply:${c.id}`, 'New reply to your post', `${c.authorName} replied to “${p.title}”.`, `/forum/${p.id}`)
    }
    update({ posts, spaces: d.spaces ?? [] })
    await syncPolls()
  })().finally(() => {
    syncing = null
  })
  return syncing
}

/** The answers, and the counts the member is allowed to see, for the polls they can read. */
export async function syncPolls(): Promise<void> {
  const r = await rpc('poll_list')
  if (!r.ok || typeof r.polls !== 'object' || !r.polls) return
  const polls = r.polls as Record<string, PollState>
  update((s) => ({ posts: s.posts.map((p) => (polls[p.id] ? { ...p, poll: polls[p.id] } : p)) }))
}

const needsPlan = (): Res | null => {
  const db = getDb()
  return canChat(planState(db.subscription, now())) ? null : { ok: false, error: 'The community needs an active plan.', code: 'needs-plan' }
}

export const remoteForum = {
  ...mockForum,

  /** The light card for a pen name: how long they have been here, to the month. */
  async memberCard(key: string): Promise<{ since: number } | null> {
    const r = await rpc('member_card', { p_key: key })
    return r.ok && typeof r.since === 'number' ? { since: r.since } : null
  },

  async create(input: { topic: string; title: string; body: string; space?: string }): Promise<Res<{ post: ForumPost; pending: boolean }>> {
    const gate = needsPlan()
    if (gate) return gate as Res<{ post: ForumPost; pending: boolean }>
    // Checked here for a quick answer, and again on the server so the rule holds even if the app is changed.
    const check = detectBlockedContent(`${input.title}\n${input.body}`)
    if (check.blocked) return { ok: false, error: explainBlock(check.reasons), code: 'blocked' }
    if (input.space === GOSSIP_SPACE) {
      const names = detectNames(`${input.title}\n${input.body}`)
      if (names.length) return { ok: false, error: explainNames(names), code: 'names' }
    }
    const space = input.space ? spaceById(input.space) : undefined
    const r = await rpc('create_post', { p_topic: input.space === GOSSIP_SPACE ? GOSSIP_TOPIC : space ? space.name : input.topic, p_title: input.title, p_body: input.body, p_space: input.space ?? null })
    if (!r.ok) return { ok: false, error: r.error, code: r.code }
    await syncForum()
    const id = String(r.post_id)
    const post = getDb().posts.find((p) => p.id === id)
    if (!post) return { ok: false, error: OFFLINE, code: 'network' }
    return { ok: true, value: { post, pending: r.pending === true } }
  },

  /** Asks a poll. Checked here for a quick answer, and again on the server. */
  async createPoll(input: { question: string; options: string[] }): Promise<Res<{ post: ForumPost; pending: boolean }>> {
    const gate = needsPlan()
    if (gate) return gate as Res<{ post: ForumPost; pending: boolean }>
    const err = validatePoll(input.question, input.options)
    if (err) return { ok: false, error: err, code: 'invalid' }
    const r = await rpc('create_poll', { p_question: input.question.trim(), p_options: cleanOptions(input.options) })
    if (!r.ok) return { ok: false, error: r.error, code: r.code }
    await syncForum()
    const id = String(r.post_id)
    const post = getDb().posts.find((p) => p.id === id)
    if (!post) return { ok: false, error: OFFLINE, code: 'network' }
    return { ok: true, value: { post, pending: r.pending === true } }
  },

  /** Adds a poll at the bottom of the member's own post. Checked here for a quick answer, and again on the server. */
  async attachPoll(id: string, input: { question: string; options: string[] }): Promise<Res> {
    const gate = needsPlan()
    if (gate) return gate
    const post = getDb().posts.find((p) => p.id === id)
    const err = validatePoll(input.question, input.options, post?.space === GOSSIP_SPACE)
    if (err) return { ok: false, error: err, code: 'invalid' }
    const r = await rpc('attach_poll', { p_post: id, p_question: input.question.trim(), p_options: cleanOptions(input.options) })
    if (!r.ok) return { ok: false, error: r.error, code: r.code }
    await syncPolls()
    return { ok: true, value: undefined }
  },

  async vote(id: string, idx: number): Promise<Res> {
    const gate = needsPlan()
    if (gate) return gate
    const r = await rpc('poll_vote', { p_post: id, p_idx: idx })
    await syncPolls()
    return r.ok ? { ok: true, value: undefined } : { ok: false, error: r.error, code: r.code }
  },

  async edit(id: string, patch: { title: string; body: string }): Promise<Res> {
    const r = await rpc('edit_post', { p_post: id, p_title: patch.title, p_body: patch.body })
    if (!r.ok) return { ok: false, error: r.error, code: r.code }
    await syncForum()
    return { ok: true, value: undefined }
  },

  remove(id: string): void {
    update((s) => ({ posts: s.posts.filter((p) => !(p.id === id && p.mine)) }))
    void rpc('remove_post', { p_post: id }).then(() => syncForum())
  },

  async comment(postId: string, text: string): Promise<Res<{ comment: ForumComment }>> {
    const post = getDb().posts.find((x) => x.id === postId)
    if (post && isGossip(post)) return { ok: false, error: 'The latest talk takes reactions, not replies.', code: 'gossip' }
    if (post && isPoll(post)) return { ok: false, error: 'Polls take votes, not replies.', code: 'gossip' }
    const gate = needsPlan()
    if (gate) return gate as Res<{ comment: ForumComment }>
    const t = text.trim()
    if (!t) return { ok: false, error: 'Write a comment first.', code: 'empty' }
    const check = detectBlockedContent(untag(t, post ? threadNames(post, getDb().account?.public.penName, true) : []))
    if (check.blocked) return { ok: false, error: explainBlock(check.reasons), code: 'blocked' }
    const r = await rpc('add_comment', { p_post: postId, p_text: t })
    if (!r.ok) return { ok: false, error: r.error, code: r.code }
    await syncForum()
    const comment = getDb().posts.find((p) => p.id === postId)?.comments.find((c) => c.id === String(r.comment_id))
    if (!comment) return { ok: false, error: OFFLINE, code: 'network' }
    return { ok: true, value: { comment } }
  },

  /** Likes or dislikes someone else's comment. Shown at once, then confirmed by the server. */
  async react(postId: string, commentId: string, value: -1 | 0 | 1): Promise<Res> {
    const gate = needsPlan()
    if (gate) return gate
    const was = getDb().posts.find((p) => p.id === postId)?.comments.find((c) => c.id === commentId)
    if (was?.mine) return { ok: false, error: 'You can’t react to your own comment.', code: 'own' }
    update((s) => ({
      posts: s.posts.map((p) => (p.id === postId ? { ...p, comments: p.comments.map((c) => (c.id === commentId ? { ...c, myReaction: value, likes: Math.max(0, (c.likes ?? 0) + (value === 1 ? 1 : 0) - (c.myReaction === 1 ? 1 : 0)) } : c)) } : p)),
    }))
    const r = await rpc('react_comment', { p_comment: commentId, p_value: value })
    await syncForum()
    return r.ok ? { ok: true, value: undefined } : { ok: false, error: r.error, code: r.code }
  },

  toggleSupport(id: string): void {
    if (needsPlan()) return void showToast('The community needs an active plan.')
    update((s) => ({ posts: s.posts.map((p) => (p.id === id ? { ...p, supportedByMe: !p.supportedByMe, supports: p.supports + (p.supportedByMe ? -1 : 1) } : p)) }))
    void rpc('toggle_support', { p_post: id }).then((r) => {
      if (!r.ok) showToast(r.error)
      return syncForum()
    })
  },

  /** The server publishes posts and adds replies; the device has no timers of its own to restart. */
  resume(): void {},
}

export const remoteSpaces = {
  ...mockSpaces,

  join(id: string): Res {
    const gate = needsPlan()
    if (gate) return { ok: false, error: 'Support spaces need an active plan.', code: 'needs-plan' }
    if (!getDb().spaces.includes(id)) update((s) => ({ spaces: [...s.spaces, id] }))
    void rpc('join_space', { p_space: id }).then((r) => {
      if (!r.ok) showToast(r.error)
      return syncForum()
    })
    return { ok: true, value: undefined }
  },

  leave(id: string): void {
    update((s) => ({ spaces: s.spaces.filter((x) => x !== id) }))
    void rpc('leave_space', { p_space: id }).then(() => syncForum())
  },

  /** There are no starter posts on the real backend. */
  ensureSeeds(): void {},
}

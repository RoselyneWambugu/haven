import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import { activeTag, insertTag, MAX_TAGS, pieces, suggest, tagsIn, threadNames, untag } from '../src/lib/mentions'
import { detectBlockedContent } from '../src/lib/safety'
import { resetClock } from '../src/lib/clock'
import { freshState, getDb, update } from '../src/store/db'
import type { ForumComment, ForumPost } from '../src/api/types'

const c = (name: string, extra: Partial<ForumComment> = {}): ForumComment => ({ id: `c-${name}`, authorName: name, authorAvatar: 'moon', therapistId: null, therapistName: null, text: 'x', at: 0, hiddenReason: null, mine: false, ...extra })
const post = (extra: Partial<ForumPost> = {}): ForumPost => ({ id: 'p', authorName: 'QuietPine', authorAvatar: 'pine', authorKey: 'k', topic: 'Grief', title: 't', body: 'b', createdAt: 0, supports: 0, supportedByMe: false, comments: [], status: 'published', mine: false, ...extra })

describe('who can be tagged', () => {
  it('is the post’s author and the people who commented, once each, never a therapist or yourself', () => {
    const p = post({ comments: [c('GentleFern'), c('gentlefern'), c('Me', { mine: true }), c('Dr Amina', { therapistId: 't1' }), c('SoftDune')] })
    expect(threadNames(p, 'Me')).toEqual(['QuietPine', 'GentleFern', 'SoftDune'])
    expect(threadNames(p, 'Me', true)).toContain('Me')
  })
  it('leaves out your own name when you wrote the post', () => {
    expect(threadNames(post({ mine: true, authorName: 'Me' }), 'Me')).toEqual([])
  })
})

describe('reading tags', () => {
  const names = ['QuietPine', 'GentleFern', 'SoftDune']
  it('finds the people named, whatever the case, in order, once each', () => {
    expect(tagsIn('Thank you @gentlefern and @QuietPine, @GentleFern again', names)).toEqual(['GentleFern', 'QuietPine'])
  })
  it('ignores names outside the conversation, and an email', () => {
    expect(tagsIn('@Nobody123 hi, mail me a@GentleFern.com', names)).toEqual([])
  })
  it('stops at five', () => {
    const many = ['AAAa', 'BBBb', 'CCCc', 'DDDd', 'EEEe', 'FFFf']
    expect(tagsIn(many.map((n) => `@${n}`).join(' '), many)).toHaveLength(MAX_TAGS)
  })
  it('is not read as a social handle by the contact-details check, but any other @name still is', () => {
    expect(detectBlockedContent('Thank you @GentleFern').blocked).toBe(true)
    expect(detectBlockedContent(untag('Thank you @GentleFern', names)).blocked).toBe(false)
    expect(detectBlockedContent(untag('Thank you @GentleFern, find me @someone_else', names)).blocked).toBe(true)
  })
  it('splits a comment so the tags can be drawn bold', () => {
    expect(pieces('Hi @GentleFern, thanks @SoftDune!', ['GentleFern', 'SoftDune'])).toEqual([
      { text: 'Hi ', tag: false }, { text: '@GentleFern', tag: true }, { text: ', thanks ', tag: false }, { text: '@SoftDune', tag: true }, { text: '!', tag: false },
    ])
    expect(pieces('Hi @Stranger', ['GentleFern'])).toEqual([{ text: 'Hi @Stranger', tag: false }])
  })
})

describe('picking a name while typing', () => {
  const names = ['QuietPine', 'GentleFern', 'SoftDune', 'FernHill']
  it('sees the tag being typed at the end, and nothing else', () => {
    expect(activeTag('Thank you @Ge')).toEqual({ query: 'Ge' })
    expect(activeTag('@')).toEqual({ query: '' })
    expect(activeTag('Thank you @GentleFern ')).toBeNull()
    expect(activeTag('a@b')).toBeNull()
  })
  it('suggests names that start with it first, leaves out ones already tagged', () => {
    expect(suggest(names, 'fern')).toEqual(['FernHill', 'GentleFern'])
    expect(suggest(names, '', ['QuietPine'])).toEqual(['GentleFern', 'SoftDune', 'FernHill'])
  })
  it('puts the chosen name in place of what was typed', () => {
    expect(insertTag('Thank you @Ge', 'GentleFern')).toBe('Thank you @GentleFern ')
  })
})

describe('tagging and reacting in the app', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetClock()
    update(freshState())
    api.auth.submitDetails({ fullName: 'Amina Otieno', dob: '14/03/1998', email: 'amina@example.com', password: 'Fern2026a' })
    api.auth.acceptConsents()
    const otp = api.auth.requestOtp('register')
    if (!otp.ok) throw new Error('otp')
    api.auth.verifyOtp(otp.value.demoCode)
    api.auth.saveProfileDraft({ penName: 'QuietHeron', avatar: 'moon', languages: ['English'] })
    api.auth.completeRegistration('web')
    api.demo.grantPlan('monthly')
  })

  it('lets a comment tag someone in the conversation, and turns away any other @name', () => {
    const seeded = getDb().posts.find((p) => p.status === 'published' && !p.mine && p.comments.some((x) => !x.mine && !x.therapistId))!
    const peer = seeded.comments.find((x) => !x.mine && !x.therapistId)!.authorName
    const ok = api.forum.comment(seeded.id, `Thank you @${peer}`)
    expect(ok.ok && ok.value.comment.mentions).toEqual([peer])
    expect(api.forum.comment(seeded.id, 'Add me @someone_else')).toMatchObject({ ok: false, code: 'blocked' })
  })

  it('tells the member when a peer tags them, and the notice opens that comment', () => {
    api.forum.create({ topic: 'Grief', title: 'A hard week', body: 'Work has been heavy and I am tired.' })
    vi.advanceTimersByTime(90_000)
    const mine = getDb().posts.find((p) => p.mine)!
    const tagging = mine.comments.find((x) => x.mentionsMe)!
    expect(tagging.text.startsWith('@QuietHeron ')).toBe(true)
    expect(getDb().notifications.find((n) => n.title === 'You were tagged')?.href).toBe(`/forum/${mine.id}?comment=${tagging.id}`)
  })

  it('likes and dislikes a comment, once each, and not your own', () => {
    const seeded = getDb().posts.find((p) => p.status === 'published' && !p.mine && p.comments.some((x) => !x.mine && !x.therapistId))!
    const other = seeded.comments.find((x) => !x.mine && !x.therapistId)!
    const get = () => getDb().posts.find((p) => p.id === seeded.id)!.comments.find((x) => x.id === other.id)!
    const before = get().likes ?? 0
    api.forum.react(seeded.id, other.id, 1)
    expect(get()).toMatchObject({ myReaction: 1, likes: before + 1 })
    api.forum.react(seeded.id, other.id, -1)
    expect(get()).toMatchObject({ myReaction: -1, likes: before })
    api.forum.react(seeded.id, other.id, 0)
    expect(get().myReaction).toBe(0)
    const own = api.forum.comment(seeded.id, 'Thank you for sharing this')
    if (!own.ok) throw new Error('comment')
    expect(api.forum.react(seeded.id, own.value.comment.id, 1)).toMatchObject({ ok: false, code: 'own' })
  })
})

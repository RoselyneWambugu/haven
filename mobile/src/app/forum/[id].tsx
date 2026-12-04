import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import type { ScrollViewInstance } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { api } from '@/api'
import { PersonTap } from '@/components/PersonCard'
import { Avatar } from '@/components/Art'
import { Button } from '@/components/Button'
import { Badge, Check } from '@/components/Controls'
import { Field } from '@/components/Field'
import { Icon } from '@/components/Icon'
import { PlanGate, usePlan } from '@/components/PlanGate'
import { Screen, TopBar } from '@/components/Layout'
import { Sheet } from '@/components/Sheet'
import { Banner, Card, Divider, Row } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { THERAPISTS } from '@/data/seed'
import { now } from '@/lib/clock'
import { go, goBack } from '@/lib/nav'
import { relative } from '@/lib/time'
import { detectBlockedContent, explainBlock } from '@/lib/safety'
import { useDb } from '@/store/db'
import type { ReportReason } from '@/api'
import { colors } from '@/theme'
import { isGossip, topicLabel } from '@/lib/gossip'
import { isPoll } from '@/lib/polls'
import { PollCard, PostPoll } from '@/components/PollCard'
import { PageHero } from '@/components/PageHero'
import { sceneForTopic } from '@/lib/photos'
import { activeTag, insertTag, MAX_TAGS, pieces, suggest, tagsIn, threadNames, untag } from '@/lib/mentions'
import type { ForumComment } from '@/api'

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'self-harm', label: 'Encourages self-harm' },
  { value: 'scam', label: 'Scam or asking for money' },
  { value: 'sexual', label: 'Sexual or unwanted content' },
  { value: 'other', label: 'Something else' },
]

const EDIT_MS = 15 * 60_000

export default function PostDetail() {
  const { id, comment: focusId } = useLocalSearchParams<{ id: string; comment?: string }>()
  const post = useDb((s) => s.posts.find((p) => p.id === id))
  const forumOn = useDb((s) => s.content.flags.forum)
  const plan = usePlan()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const [reporting, setReporting] = useState<{ target: 'post' | 'comment'; id: string } | null>(null)
  const [reason, setReason] = useState<ReportReason>('harassment')
  const [editing, setEditing] = useState(false)
  const [eTitle, setETitle] = useState('')
  const [eBody, setEBody] = useState('')
  const [eError, setEError] = useState<string | null>(null)
  const [commentMenu, setCommentMenu] = useState<ForumComment | null>(null)
  const scrollRef = useRef<ScrollViewInstance>(null)
  const spots = useRef<Record<string, number>>({})
  const scrolled = useRef<string | null>(null)
  const myName = useDb((s) => s.account?.public.penName)
  const [focused, setFocused] = useState<string | null>(focusId ?? null)

  // Opening a "you were tagged" notification lands on the comment, and marks it for a few seconds.
  useEffect(() => {
    if (focusId) {
      setFocused(focusId)
      scrolled.current = null
      const t = setTimeout(() => setFocused(null), 6000)
      return () => clearTimeout(t)
    }
  }, [focusId])
  const reveal = (cid: string, y: number) => {
    spots.current[cid] = y
    if (cid === focusId && scrolled.current !== cid) {
      scrolled.current = cid
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })
    }
  }

  if (!post) {
    return (
      <Screen header={<TopBar back />} testID="post-gone">
        <Text variant="title">This post isn’t here</Text>
        <Button label="Back to Community" onPress={() => goBack('/forum')} />
      </Screen>
    )
  }

  if (!plan) {
    return (
      <Screen testID="post-locked" header={<TopBar back />}>
        <PlanGate what="The community" />
      </Screen>
    )
  }
  const canEdit = post.mine && now() - post.createdAt <= EDIT_MS
  const names = threadNames(post, myName, true)
  const pickable = threadNames(post, myName)
  const tagged = tagsIn(text, names)
  const typing = activeTag(text)
  const options = typing && tagged.length < MAX_TAGS ? suggest(pickable, typing.query, tagged) : []
  // A tag of someone in the conversation is a name, not a social handle.
  const draftBlock = detectBlockedContent(untag(text, names))

  async function sendComment() {
    const r = await api.forum.comment(post!.id, text)
    if (!r.ok) return setError(r.error)
    setText('')
    setError(null)
  }

  return (
    <Screen
      testID="post-detail"
      keyboard
      scrollRef={scrollRef}
      header={
        <TopBar
          back
          right={
            <Pressable testID="post-menu" accessibilityRole="button" accessibilityLabel="Post options" onPress={() => setMenu(true)} hitSlop={8} style={{ padding: 8 }}>
              <Icon name="dots" size={22} color={colors.ink} />
            </Pressable>
          }
        />
      }
      footer={
        post.status === 'published' && forumOn && !isGossip(post) && !isPoll(post) ? (
          <View style={{ gap: 8 }}>
            {draftBlock.blocked ? (
              <Banner tone="clay" icon="shield">
                {explainBlock(draftBlock.reasons)}
              </Banner>
            ) : error ? (
              <Banner tone="clay">{error}</Banner>
            ) : null}
            {options.length ? (
              <View testID="tag-suggestions" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {options.map((n) => (
                  <Pressable key={n} testID={`tag-pick-${n}`} accessibilityRole="button" accessibilityLabel={`Tag ${n}`} onPress={() => setText(insertTag(text, n))} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.lichen, justifyContent: 'center' }}>
                    <Text variant="small" bold color={colors.mossDeep}>@{n}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              {pickable.length ? (
                <Pressable testID="tag-button" accessibilityRole="button" accessibilityLabel="Tag someone" onPress={() => !typing && setText((t) => `${t}${t && !/\s$/.test(t) ? ' ' : ''}@`)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lichen, alignItems: 'center', justifyContent: 'center' }}>
                  <Text variant="label" color={colors.mossDeep}>@</Text>
                </Pressable>
              ) : null}
              <View style={{ flex: 1 }}>
                <Field testID="comment-input" label="Add a comment" hideLabel placeholder="Add a kind comment" value={text} onChangeText={(v) => { setText(v); setError(null) }} maxLength={600} />
              </View>
              <Button testID="comment-send" label="Send" size="sm" disabled={!text.trim() || draftBlock.blocked} onPress={sendComment} />
            </View>
          </View>
        ) : undefined
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <PersonTap name={post.authorName} avatar={post.authorAvatar} authorKey={post.authorKey} disabled={isGossip(post)} onReport={() => setReporting({ target: 'post', id: post.id })} onMuted={() => goBack('/forum')}>
          <Avatar kind={post.authorAvatar} size={38} />
          <View style={{ flexShrink: 1 }}>
            <Text variant="label">{post.authorName}</Text>
          </View>
        </PersonTap>
        <Text variant="caption" muted style={{ flex: 1 }}>
          {relative(post.createdAt, now())} · {topicLabel(post)}
        </Text>
      </View>
      <PageHero scene={sceneForTopic(topicLabel(post))} height={96} />
      {isPoll(post) && post.poll ? <PollCard post={post} open={false} /> : <Text variant="title">{post.title}</Text>}
      {isPoll(post) ? null : <Text variant="body">{post.body}</Text>}
      {isPoll(post) ? null : <PostPoll post={post} />}
      {post.status === 'pending' ? (
        <Banner tone="sun" icon="clock" title="Being checked">
          Only you can see this until it’s checked. Comments open once it’s live.
        </Banner>
      ) : null}
      {isPoll(post) ? null : (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable
          testID="support"
          accessibilityRole="button"
          accessibilityLabel={isGossip(post) ? (post.supportedByMe ? 'Remove your reaction' : 'React: heard it') : post.supportedByMe ? 'Remove your support' : 'Send support'}
          accessibilityState={{ selected: post.supportedByMe }}
          onPress={() => api.forum.toggleSupport(post.id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: post.supportedByMe ? colors.moss : colors.lichen }}
        >
          <Icon name="heart" size={18} color={post.supportedByMe ? colors.white : colors.mossDeep} />
          <Text variant="label" color={post.supportedByMe ? colors.white : colors.mossDeep}>
            {isGossip(post) ? (post.supportedByMe ? 'You heard it' : 'Heard it') : post.supportedByMe ? 'You sent support' : 'Send support'} · {post.supports}
          </Text>
        </Pressable>
      </View>
      )}
      <Divider />
      {isPoll(post) ? (
        <Banner testID="poll-no-replies" tone="green" icon="shield">
          Polls take votes, not replies. If a poll names someone or is unkind, report it from the menu.
        </Banner>
      ) : null}
      {isGossip(post) ? (
        <Banner testID="gossip-no-replies" tone="green" icon="shield">
          The latest talk takes reactions, not replies. If a post names someone or is cruel, report it from the menu.
        </Banner>
      ) : null}
      {isGossip(post) || isPoll(post) ? null : <Text variant="h3">{post.comments.length ? `${post.comments.length} comment${post.comments.length === 1 ? '' : 's'}` : 'No comments yet'}</Text>}
      {(isGossip(post) || isPoll(post) ? [] : post.comments).map((c) => {
        const th = c.therapistId ? THERAPISTS.find((t) => t.id === c.therapistId) : null
        const on = focused === c.id
        const canReact = !c.mine
        return (
          <View key={c.id} testID={`comment-${c.id}`} onLayout={(e) => reveal(c.id, e.nativeEvent.layout.y)} style={on ? { borderRadius: 22, borderWidth: 2, borderColor: colors.moss } : { borderRadius: 22, borderWidth: 2, borderColor: 'transparent' }}>
          <Card tone={th || on ? 'lichen' : 'milk'}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {th ? (
                <>
                  <Icon name="shield" size={18} color={colors.mossDeep} />
                  <Text variant="small" bold style={{ flexShrink: 1 }}>
                    {c.authorName}
                  </Text>
                </>
              ) : (
                <PersonTap name={c.authorName} avatar={c.authorAvatar} authorKey={c.authorKey} onReport={() => setReporting({ target: 'comment', id: c.id })}>
                  <Avatar kind={c.authorAvatar} size={26} ring={false} />
                  <Text variant="small" bold style={{ flexShrink: 1 }}>
                    {c.authorName}
                  </Text>
                </PersonTap>
              )}
              {th ? <Badge icon="check" label="Verified therapist" /> : null}
              <View style={{ flex: 1 }} />
              <Text variant="caption" muted>
                {relative(c.at, now())}
              </Text>
              {!c.mine && !th ? (
                <Pressable testID={`comment-menu-${c.id}`} accessibilityRole="button" accessibilityLabel="Comment options" onPress={() => setCommentMenu(c)} hitSlop={6} style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginRight: -8 }}>
                  <Icon name="dotsv" size={20} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
            {c.hiddenReason ? (
              <Text variant="small" muted italic style={{ marginTop: 6 }}>
                This comment was hidden because it shared contact details.
              </Text>
            ) : (
              <Text variant="small" style={{ marginTop: 6 }}>
                {pieces(c.text, c.mentions).map((x, i) =>
                  x.tag ? (
                    <Text key={i} variant="small" bold color={colors.mossDeep}>
                      {x.text}
                    </Text>
                  ) : (
                    x.text
                  ),
                )}
              </Text>
            )}
            {th ? (
              <View style={{ marginTop: 8, gap: 6 }}>
                <Text variant="caption" muted>
                  General information, not treatment or advice for you.
                </Text>
                <Pressable accessibilityRole="button" onPress={() => go(`/therapists/${th.id}`)} style={{ minHeight: 36, justifyContent: 'center' }}>
                  <Text variant="small" bold color={colors.mossDeep}>
                    View profile
                  </Text>
                </Pressable>
              </View>
            ) : !c.hiddenReason ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                {canReact ? (
                  <>
                    <Pressable
                      testID={`comment-like-${c.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={c.myReaction === 1 ? 'Remove your like' : 'Like this comment'}
                      accessibilityState={{ selected: c.myReaction === 1 }}
                      onPress={() => void api.forum.react(post.id, c.id, c.myReaction === 1 ? 0 : 1)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: c.myReaction === 1 ? colors.moss : colors.lichen }}
                    >
                      <Icon name="thumbup" size={16} color={c.myReaction === 1 ? colors.white : colors.mossDeep} />
                      <Text variant="caption" bold color={c.myReaction === 1 ? colors.white : colors.mossDeep}>
                        {c.likes ?? 0}
                      </Text>
                    </Pressable>
                    <Pressable
                      testID={`comment-dislike-${c.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={c.myReaction === -1 ? 'Remove your dislike' : 'Dislike this comment'}
                      accessibilityState={{ selected: c.myReaction === -1 }}
                      onPress={() => void api.forum.react(post.id, c.id, c.myReaction === -1 ? 0 : -1)}
                      style={{ minHeight: 36, minWidth: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: c.myReaction === -1 ? colors.clay : colors.lichen }}
                    >
                      <Icon name="thumbdown" size={16} color={c.myReaction === -1 ? colors.white : colors.mossDeep} />
                    </Pressable>
                  </>
                ) : (c.likes ?? 0) > 0 ? (
                  <View testID={`comment-likes-${c.id}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name="thumbup" size={16} color={colors.mossDeep} />
                    <Text variant="caption" muted>
                      {c.likes} {c.likes === 1 ? 'like' : 'likes'}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </Card>
          </View>
        )
      })}

      <Sheet visible={!!commentMenu} onClose={() => setCommentMenu(null)} title="Comment options">
        <View>
          <Row
            testID="comment-report"
            icon="flag"
            title="Report"
            sub="A person on our team reviews it. They are not told who reported."
            onPress={() => {
              const c = commentMenu
              setCommentMenu(null)
              if (c) setReporting({ target: 'comment', id: c.id })
            }}
          />
          <Row
            icon="mute"
            title={`Mute ${commentMenu?.authorName ?? ''}`}
            sub="You won’t see their posts."
            last
            onPress={() => {
              const k = commentMenu?.authorKey
              setCommentMenu(null)
              if (k) api.forum.muteAuthor(k)
            }}
          />
        </View>
      </Sheet>

      <Sheet visible={menu} onClose={() => setMenu(false)} title="Post options">
        <View>
          {post.mine ? (
            <>
              {canEdit ? (
                <Row testID="post-edit-open" icon="pencil" title="Edit" sub="You can edit for 15 minutes after posting." onPress={() => { setMenu(false); setETitle(post.title); setEBody(post.body); setEError(null); setEditing(true) }} />
              ) : null}
              <Row
                testID="post-delete"
                icon="trash"
                title="Delete"
                danger
                last
                onPress={() => {
                  setMenu(false)
                  api.forum.remove(post.id)
                  goBack('/forum')
                }}
              />
            </>
          ) : (
            <>
              <Row testID="post-report" icon="flag" title="Report" onPress={() => { setMenu(false); setReporting({ target: 'post', id: post.id }) }} />
              <Row icon="eye" title="Hide this post" onPress={() => { api.forum.hide(post.id); setMenu(false); goBack('/forum') }} />
              <Row icon="mute" title={`Mute ${post.authorName}`} sub="You won’t see their posts." last onPress={() => { api.forum.muteAuthor(post.authorKey); setMenu(false); goBack('/forum') }} />
            </>
          )}
        </View>
      </Sheet>

      <Sheet visible={!!reporting} onClose={() => setReporting(null)} title={reporting?.target === 'comment' ? 'Report this comment' : 'Report this post'}>
        <Text variant="small" muted>
          A person on our team reviews every report. They are not told who reported.
        </Text>
        {REASONS.map((r) => (
          <Check key={r.value} checked={reason === r.value} label={r.label} onPress={() => setReason(r.value)} />
        ))}
        <Button
          testID="report-submit"
          label="Send report"
          onPress={() => {
            if (reporting) api.report.submit({ target: reporting.target, targetId: reporting.id, reason, note: '', postId: post.id })
            setReporting(null)
          }}
        />
      </Sheet>

      <Sheet visible={editing} onClose={() => setEditing(false)} title="Edit your post">
        <Field label="Title" value={eTitle} onChangeText={setETitle} />
        <Field label="Post" value={eBody} onChangeText={setEBody} multiline minHeight={140} />
        {eError ? <Banner tone="clay">{eError}</Banner> : null}
        <Button
          label="Save changes"
          onPress={async () => {
            const r = await api.forum.edit(post.id, { title: eTitle, body: eBody })
            if (!r.ok) return setEError(r.error)
            setEditing(false)
          }}
        />
      </Sheet>
    </Screen>
  )
}

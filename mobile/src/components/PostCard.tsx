import { View } from 'react-native'
import { Avatar } from './Art'
import { Badge } from './Controls'
import { Icon } from './Icon'
import { Photo } from './Photo'
import { PersonTap } from './PersonCard'
import { PostPoll } from './PollCard'
import { Card } from './Surfaces'
import { Text } from './Text'
import { now } from '@/lib/clock'
import { relative } from '@/lib/time'
import { go } from '@/lib/nav'
import { isGossip, topicLabel } from '@/lib/gossip'
import { sceneForTopic } from '@/lib/photos'
import type { ForumPost } from '@/api'
import { colors } from '@/theme'

/** One post in a list: author (pen name and avatar only), topic, a short preview, and counts. */
export function PostCard({ post, showTopic = true }: { post: ForumPost; showTopic?: boolean }) {
  const therapistReplied = post.comments.some((c) => c.therapistId)
  return (
    <Card testID={`post-${post.id}`} onPress={() => go(`/forum/${post.id}`)} accessibilityLabel={`${post.title}, by ${post.authorName}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <PersonTap name={post.authorName} avatar={post.authorAvatar} authorKey={post.authorKey} disabled={isGossip(post)}>
          <Avatar kind={post.authorAvatar} size={30} ring={false} />
          <Text variant="small" bold style={{ flexShrink: 1 }} numberOfLines={1}>
            {post.authorName}
          </Text>
        </PersonTap>
        <Text variant="caption" muted>
          {relative(post.createdAt, now())}
        </Text>
        <View style={{ flex: 1 }} />
        {showTopic ? <Badge label={topicLabel(post)} tone="plain" /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
        <View style={{ flex: 1 }}>
          <Text variant="h3">{post.title}</Text>
          <Text variant="small" muted numberOfLines={3} style={{ marginTop: 4 }}>
            {post.body}
          </Text>
        </View>
        <Photo scene={sceneForTopic(topicLabel(post))} style={{ width: 76, height: 76, borderRadius: 18 }} />
      </View>
      <PostPoll post={post} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Icon name="heart" size={16} color={post.supportedByMe ? colors.moss : colors.muted} />
          <Text variant="caption" muted>
            {post.supports}
          </Text>
        </View>
        {isGossip(post) ? null : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="chats" size={16} color={colors.muted} />
            <Text variant="caption" muted>
              {post.comments.length}
            </Text>
          </View>
        )}
        {therapistReplied ? <Badge icon="check" label="Therapist replied" /> : null}
        {post.status === 'pending' ? <Badge tone="sun" label="In review" /> : null}
      </View>
    </Card>
  )
}

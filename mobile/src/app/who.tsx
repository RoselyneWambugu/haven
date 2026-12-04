import { Pressable, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { Screen, TopBar } from '@/components/Layout'
import { Photo } from '@/components/Photo'
import { Sketch } from '@/components/Sketch'
import { Text } from '@/components/Text'
import type { Scene } from '@/lib/photos'
import { go } from '@/lib/nav'
import { colors } from '@/theme'

/** After Get started: are you here for support, or to offer it as a therapist? People who already have an account skip this, because Echo knows which they are. */
export default function Who() {
  return (
    <Screen testID="who" header={<TopBar back />} gap={16}>
      <Sketch text="Take your time" deco="smile" tilt={-3} size={24} />
      <Text variant="title">Who are you joining as?</Text>
      <Text variant="body" muted>
        Choose the one that fits. You can’t be both on the same account.
      </Text>
      <Choice testID="who-member" scene="forest-mist" icon="heart" title="I’m looking for support" body="Talk anonymously with people who understand, join group chats, or book a therapist." onPress={() => go('/register')} />
      <Choice testID="who-therapist" scene="room-warm" icon="person" title="I’m a therapist" body="Apply to join Echo as a licensed therapist. We check your licence before you meet anyone." onPress={() => go('/portal/apply')} />
    </Screen>
  )
}

function Choice({ testID, icon, title, body, scene, onPress }: { testID: string; icon: 'heart' | 'person'; title: string; body: string; scene: Scene; onPress: () => void }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={{ borderRadius: 28, overflow: 'hidden', backgroundColor: colors.milk, borderWidth: 1, borderColor: colors.line }}>
      <Photo scene={scene} style={{ height: 110 }} />
      <View style={{ padding: 18, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.moss, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={icon} size={20} color={colors.paper} />
          </View>
          <Text variant="h2" style={{ flex: 1 }}>{title}</Text>
        </View>
        <Text variant="small" muted>{body}</Text>
      </View>
    </Pressable>
  )
}

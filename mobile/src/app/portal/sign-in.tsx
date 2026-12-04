import { ScrollView, useWindowDimensions, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { api } from '@/api'
import { Button } from '@/components/Button'
import { SignInForm } from '@/components/SignInForm'
import { PageHero } from '@/components/PageHero'
import { Panel } from '@/components/Portal'
import { Text } from '@/components/Text'
import { REMOTE } from '@/backend/client'
import { THERAPISTS } from '@/data/seed'
import { useDb } from '@/store/db'

/** Therapists sign in separately from members: with Google, or an email and password. The demo signs in as one seeded therapist. */
export default function PortalSignIn() {
  const signedIn = useDb((s) => s.portal?.signedIn ?? false)
  const demo = THERAPISTS.find((t) => t.id === 't-amina') ?? THERAPISTS[0]

  // On a short window the picture goes, so the whole form is in view.
  const tall = useWindowDimensions().height >= 820
  if (signedIn) return <Redirect href={'/portal/today' as never} />
  return (
    <ScrollView testID="portal-sign-in" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }} showsVerticalScrollIndicator={false}>
      <View style={{ width: '100%', maxWidth: 440, gap: 14 }}>
        {tall ? <PageHero scene="hills-dawn" note="Welcome back" height={84} /> : null}
        <View style={{ gap: 4 }}>
          <Text variant="title">Welcome back</Text>
          <Text variant="small" muted>
            Echo is for licensed therapists. Clients are anonymous: you see a pen name and avatar only.
          </Text>
        </View>
        {REMOTE ? (
          <Panel>
            <SignInForm purpose="portal" onNext={() => router.replace('/portal/today' as never)} />
          </Panel>
        ) : (
          <Panel tone="lichen">
            <Text variant="label">Demo</Text>
            <Text variant="small">Real sign-in uses Google, or an email and password. For this demo, continue as a seeded therapist.</Text>
            <Button
              testID="portal-demo-sign-in"
              label={`Continue as ${demo.name}`}
              onPress={() => {
                api.portal.signIn()
                router.replace('/portal/today' as never)
              }}
            />
          </Panel>
        )}
      </View>
    </ScrollView>
  )
}

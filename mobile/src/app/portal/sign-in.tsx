import { Platform, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { api } from '@/api'
import { Button } from '@/components/Button'
import { GoogleButton } from '@/components/GoogleButton'
import { PageHero } from '@/components/PageHero'
import { Panel } from '@/components/Portal'
import { Banner } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { REMOTE } from '@/backend/client'
import { THERAPISTS } from '@/data/seed'
import { go } from '@/lib/nav'
import { useDb } from '@/store/db'

/** Therapists sign in separately from members: with Google, or an email and password. The demo signs in as one seeded therapist. */
export default function PortalSignIn() {
  const app = useDb((s) => s.portal?.application ?? 'none')
  const signedIn = useDb((s) => s.portal?.signedIn ?? false)
  const demo = THERAPISTS.find((t) => t.id === 't-amina') ?? THERAPISTS[0]

  if (signedIn) return <Redirect href={'/portal/today' as never} />
  return (
    <View testID="portal-sign-in" style={{ flex: 1, alignItems: 'center', padding: 24, paddingTop: 48 }}>
      <View style={{ width: '100%', maxWidth: 460, gap: 18 }}>
        <PageHero scene="hills-dawn" note="Welcome back" height={120} />
        <Text variant="display">Welcome back</Text>
        <Text variant="body" muted>
          Echo is for licensed therapists. Clients are anonymous: you see a pen name and avatar only.
        </Text>
        {REMOTE ? (
          <Panel tone="lichen">
            <Text variant="label">Sign in</Text>
            <Text variant="small">Use the email address Echo has linked to your therapist account.</Text>
            <GoogleButton testID="portal-google" purpose="portal" label="Sign in with Google" onNext={() => router.replace('/portal/today' as never)} />
            <Button testID="portal-email-signin" variant="quiet" label="Sign in with email and password" onPress={() => go('/login-email?for=portal')} />
            <Banner tone="green" icon="lock">
              Only an email Echo has linked to a therapist account can open the portal.
            </Banner>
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
        <Panel>
          <Text variant="label">{app === 'none' ? 'New to Echo?' : 'Your application'}</Text>
          <Text variant="small">{app === 'none' ? 'Therapists join by applying. You can start with Google, or with an email and password.' : 'Pick up where you left off.'}</Text>
          <Button testID="portal-apply" variant="quiet" label={app === 'none' ? 'Apply to join Echo' : 'See my application'} onPress={() => go('/portal/apply')} />
        </Panel>
        <Button testID="portal-home" variant="ghost" label="Back to the home page" onPress={() => router.replace((Platform.OS === 'web' ? '/landing' : '/welcome') as never)} />
        <Button testID="portal-staff" variant="ghost" label="Echo staff sign-in" onPress={() => go('/staff/sign-in')} />
      </View>
    </View>
  )
}

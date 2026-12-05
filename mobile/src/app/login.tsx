import { getDb } from '@/store/db'
import { registrationRoute } from '@/lib/registration'
import { Pressable, View } from 'react-native'
import { Button } from '@/components/Button'
import { REMOTE } from '@/backend/client'
import { GoogleButton } from '@/components/GoogleButton'
import { Screen, TopBar } from '@/components/Layout'
import { SignInForm } from '@/components/SignInForm'
import type { SignInNext } from '@/api/types'
import { Banner } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { Sketch } from '@/components/Sketch'
import { Photo } from '@/components/Photo'
import { go, replace } from '@/lib/nav'
import { colors } from '@/theme'

/**
 * Log in with Google, or with an email and a password. There is no phone-number sign-in. The wording never says whether an email has an account,
 * so this screen can't be used to find out who is on Echo (PRD ACC-15).
 */
export default function Login() {
  return REMOTE ? <RealLogin /> : <DemoLogin />
}

/** Where a signed-in person goes next: therapists and staff to their own pages, everyone else on with sign-up or into the app. */
const whereNext = (next: Exclude<SignInNext, 'redirecting'>): string =>
  next === 'portal' ? '/portal/today' : next === 'admin' ? '/staff/overview' : next === 'trust-device' ? '/trust-device' : registrationRoute(getDb().reg)

/** The live app: one simple form. Email, password, Sign in, then "or" and Sign in with Google, and a link to create an account. */
function RealLogin() {
  return (
    <Screen testID="login" keyboard header={<TopBar back />}>
      <View style={{ height: 120, borderRadius: 28, overflow: 'hidden', justifyContent: 'flex-end', padding: 14 }}>
        <Photo scene="sea-day" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <Sketch text="Welcome back" deco="smile" tilt={-3} size={30} color={colors.milk} />
      </View>
      <Text variant="title">Sign in to Echo</Text>
      <SignInForm purpose="login" onNext={(next) => replace(whereNext(next))} />
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, alignItems: 'center' }}>
        <Text variant="small" muted>
          New here?
        </Text>
        <Pressable testID="login-create-account" accessibilityRole="button" onPress={() => go('/register')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text variant="small" color={colors.mossDeep} style={{ textDecorationLine: 'underline' }}>
            Create an account
          </Text>
        </Pressable>
      </View>
    </Screen>
  )
}

/** The demo has no Google and no inboxes: it logs in with a code that the next screen shows. */
function DemoLogin() {
  return (
    <Screen testID="login" keyboard header={<TopBar back />} footer={<Button testID="login-with-email" label={REMOTE ? 'Log in with email and password' : 'Log in with email'} onPress={() => go('/login-email')} />}>
      <View style={{ height: 120, borderRadius: 28, overflow: 'hidden', justifyContent: 'flex-end', padding: 14 }}>
        <Photo scene="sea-day" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <Sketch text="Welcome back" deco="smile" tilt={-3} size={30} color={colors.milk} />
      </View>
      <Text variant="title">Log in to Echo</Text>
      <Text variant="body" muted>
        Use Google, or the email and password you signed up with.
      </Text>
      <GoogleButton
        purpose="login"
        label="Log in with Google"
        onNext={(next) => replace(next === 'trust-device' ? '/trust-device' : registrationRoute(getDb().reg))}
      />
      <Banner tone="green" icon="shield">
        We don’t say whether an email has an account, so nobody can use this screen to check who is on Echo.
      </Banner>
      <Pressable testID="login-forgot" accessibilityRole="button" onPress={() => go('/forgot-password')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'center' }}>
        <Text variant="small" color={colors.mossDeep} style={{ textDecorationLine: 'underline' }}>
          Forgot your password?
        </Text>
      </Pressable>
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, alignItems: 'center' }}>
        <Text variant="small" muted>
          New here?
        </Text>
        <Pressable accessibilityRole="button" onPress={() => go('/register')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text variant="small" color={colors.mossDeep} style={{ textDecorationLine: 'underline' }}>
            Create an account
          </Text>
        </Pressable>
      </View>
    </Screen>
  )
}

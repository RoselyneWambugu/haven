import { useState } from 'react'
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { go } from '@/lib/nav'
import { api } from '@/api'
import { REMOTE, supabase } from '@/backend/client'
import { claimFirstAdmin } from '@/backend/remoteAdmin'
import { DEMO_MFA, STAFF } from '@/api/admin'
import { useDb } from '@/store/db'
import { Button } from '@/components/Button'
import { Chip } from '@/components/Controls'
import { Field } from '@/components/Field'
import { SignInForm } from '@/components/SignInForm'
import { StaffMfa } from '@/components/StaffMfa'
import { PageHero } from '@/components/PageHero'
import { Panel } from '@/components/Portal'
import { Banner } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { ROLE_LABEL } from '@/lib/admin'
import { colors } from '@/theme'

/** Staff sign in with a second factor. For the demo, pick a staff member and use the code shown. */
export default function StaffSignIn() {
  const [name, setName] = useState('T. Njeri')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Coming back from an email or Google sign-in with no Admin yet opens the setup form straight away.
  const { setup: setupParam } = useLocalSearchParams<{ setup?: string }>()
  const [setup, setSetup] = useState(setupParam === '1')
  const { mfa: mfaParam } = useLocalSearchParams<{ mfa?: string }>()
  const [mfa, setMfa] = useState(mfaParam === '1')
  const [setupName, setSetupName] = useState('')
  const [setupCode, setSetupCode] = useState('')
  const roster = useDb((s) => s.admin?.staff) ?? STAFF.map((s, i) => ({ id: `st${i}`, ...s, active: true, lastSignInAt: null }))
  const tall = useWindowDimensions().height >= 820
  const role = roster.find((s) => s.name === name)?.role ?? 'moderator'

  function submit() {
    const r = api.admin.signIn(name, code)
    if (!r.ok) return setError(r.error)
    router.replace('/staff/overview' as never)
  }

  async function claim() {
    setBusy(true)
    const r = await claimFirstAdmin(setupName, setupCode)
    setBusy(false)
    if (!r.ok) {
      if (r.code === 'mfa') { setError(null); setSetup(false); return setMfa(true) }
      if (r.code === 'closed' || r.code === 'locked') { setSetup(false); setCode('') }
      return setError(r.error)
    }
    router.replace('/staff/overview' as never)
  }

  if (REMOTE && mfa) {
    return (
      <ScrollView testID="admin-sign-in" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }} showsVerticalScrollIndicator={false}>
        <View style={{ width: '100%', maxWidth: 440, gap: 14 }}>
          {tall ? <PageHero scene="forest-dusk" height={84} /> : null}
          <View style={{ gap: 4 }}>
            <Text variant="title">One more step</Text>
            <Text variant="small" muted>
              A password isn’t enough for the staff dashboard. It also needs the code from your authenticator app.
            </Text>
          </View>
          <StaffMfa onDone={() => router.replace('/staff/overview' as never)} onCancel={() => { setMfa(false); setCode(''); void supabase().auth.signOut() }} />
        </View>
      </ScrollView>
    )
  }

  if (REMOTE && setup) {
    return (
      <ScrollView testID="admin-sign-in" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }} showsVerticalScrollIndicator={false}>
        <View style={{ width: '100%', maxWidth: 440, gap: 14 }}>
          {tall ? <PageHero scene="forest-dusk" height={84} /> : null}
          <View style={{ gap: 4 }}>
            <Text variant="title">Set up Echo</Text>
            <Text variant="small" muted>
              There are no Admins yet. Enter your name and the one-time setup code to become the first Admin.
            </Text>
          </View>
          <Panel title="First Admin">
            <Field testID="setup-name" label="Your name" value={setupName} onChangeText={(v) => { setSetupName(v); setError(null) }} />
            <Field testID="setup-code" label="Setup code" placeholder="XXXX-XXXX-XXXX-XXXX" value={setupCode} onChangeText={(v) => { setSetupCode(v); setError(null) }} autoCapitalize="characters" error={error} />
            <Button testID="setup-go" label="Become the first Admin" disabled={busy} onPress={claim} />
          </Panel>
          <Banner tone="green" icon="lock">
            The code works once. After this, Admins add everyone else from the Roles module.
          </Banner>
        </View>
      </ScrollView>
    )
  }

  if (REMOTE) {
    return (
      <ScrollView testID="admin-sign-in" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }} showsVerticalScrollIndicator={false}>
        <View style={{ width: '100%', maxWidth: 440, gap: 14 }}>
          {tall ? <PageHero scene="forest-dusk" height={84} /> : null}
          <View style={{ gap: 4 }}>
            <Text variant="title">Staff sign-in</Text>
            <Text variant="small" muted>
              Internal use only. Everything you do here is logged.
            </Text>
          </View>
          <Panel>
            <SignInForm
              purpose="admin"
              onFail={(code) => { if (code === 'mfa') { setError(null); setMfa(true); return true } if (code === 'setup') { setError(null); setSetup(true); return true } }}
              onNext={() => router.replace('/staff/overview' as never)}
            />
          </Panel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 6 }}>
            <Text variant="small" muted>
              First time here?
            </Text>
            <Pressable testID="admin-email-signup" accessibilityRole="button" onPress={() => go('/signup-email?for=admin')} style={{ minHeight: 40, justifyContent: 'center' }}>
              <Text variant="small" bold color={colors.mossDeep} style={{ textDecorationLine: 'underline' }}>
                Create your sign-in
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    )
  }

  return (
    <View testID="admin-sign-in" style={{ flex: 1, alignItems: 'center', padding: 24, paddingTop: 40 }}>
      <View style={{ width: '100%', maxWidth: 480, gap: 16 }}>
        <PageHero scene="forest-dusk" height={96} />
        <Text variant="display">Staff sign-in</Text>
        <Text variant="body" muted>
          Internal use only. Everything you do here is logged.
        </Text>
        <Panel title="Who are you? (demo)">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {roster.map((s) => (
              <Chip key={s.name} testID={`staff-${s.name}`} label={s.name} selected={name === s.name} onPress={() => setName(s.name)} />
            ))}
          </View>
          <Text variant="small" muted>
            You’ll sign in as {ROLE_LABEL[role]}.
          </Text>
        </Panel>
        <Banner tone="sun" icon="lock" title="Demo code">
          {DEMO_MFA}
        </Banner>
        <Field testID="mfa-code" label="Second-factor code" value={code} onChangeText={(v) => { setCode(v); setError(null) }} keyboardType="number-pad" maxLength={6} error={error} />
        <Button testID="admin-sign-in-go" label="Sign in" onPress={submit} />
        <Button variant="ghost" label="Back to the member app" onPress={() => router.replace('/welcome' as never)} />
      </View>
    </View>
  )
}

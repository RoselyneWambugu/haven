import { useState } from 'react'
import { View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { go } from '@/lib/nav'
import { MEMBERS_ON_WEB } from '@/lib/webMembers'
import { api } from '@/api'
import { REMOTE, supabase } from '@/backend/client'
import { adminRequestOtp, adminVerifyOtp, claimFirstAdmin } from '@/backend/remoteAdmin'
import { normaliseKenyanPhone } from '@/lib/identity'
import { DEMO_MFA, STAFF } from '@/api/admin'
import { useDb } from '@/store/db'
import { Button } from '@/components/Button'
import { Chip } from '@/components/Controls'
import { Field } from '@/components/Field'
import { GoogleButton } from '@/components/GoogleButton'
import { StaffMfa } from '@/components/StaffMfa'
import { PageHero } from '@/components/PageHero'
import { Panel } from '@/components/Portal'
import { Banner } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { ROLE_LABEL } from '@/lib/admin'

/** Staff sign in with a second factor. For the demo, pick a staff member and use the code shown. */
export default function StaffSignIn() {
  const [name, setName] = useState('T. Njeri')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [phone, setPhone] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  // Coming back from an email or Google sign-in with no Admin yet opens the setup form straight away.
  const { setup: setupParam } = useLocalSearchParams<{ setup?: string }>()
  const [setup, setSetup] = useState(setupParam === '1')
  const { mfa: mfaParam } = useLocalSearchParams<{ mfa?: string }>()
  const [mfa, setMfa] = useState(mfaParam === '1')
  const [setupName, setSetupName] = useState('')
  const [setupCode, setSetupCode] = useState('')
  const roster = useDb((s) => s.admin?.staff) ?? STAFF.map((s, i) => ({ id: `st${i}`, ...s, active: true, lastSignInAt: null }))
  const role = roster.find((s) => s.name === name)?.role ?? 'moderator'

  function submit() {
    const r = api.admin.signIn(name, code)
    if (!r.ok) return setError(r.error)
    router.replace('/staff/overview' as never)
  }

  async function send() {
    const n = normaliseKenyanPhone(phone)
    if (!n) return setError('Enter a Kenyan mobile number, like 0712 345 678.')
    setBusy(true)
    const r = await adminRequestOtp(n)
    setBusy(false)
    if (!r.ok) return setError(r.error)
    setError(null)
    setSent(true)
  }

  async function verify() {
    setBusy(true)
    const r = await adminVerifyOtp(code)
    setBusy(false)
    if (!r.ok && r.code === 'setup') { setError(null); return setSetup(true) }
    if (!r.ok && r.code === 'mfa') { setError(null); return setMfa(true) }
    if (!r.ok) return setError(r.error)
    router.replace('/staff/overview' as never)
  }

  async function claim() {
    setBusy(true)
    const r = await claimFirstAdmin(setupName, setupCode)
    setBusy(false)
    if (!r.ok) {
      if (r.code === 'mfa') { setError(null); setSetup(false); return setMfa(true) }
      if (r.code === 'closed' || r.code === 'locked') { setSetup(false); setSent(false); setCode('') }
      return setError(r.error)
    }
    router.replace('/staff/overview' as never)
  }

  if (REMOTE && mfa) {
    return (
      <View testID="admin-sign-in" style={{ flex: 1, alignItems: 'center', padding: 24, paddingTop: 40 }}>
        <View style={{ width: '100%', maxWidth: 480, gap: 16 }}>
          <PageHero scene="forest-dusk" height={96} />
          <Text variant="display">One more step</Text>
          <Text variant="body" muted>
            A password or phone code isn’t enough for the staff dashboard. It also needs the code from your authenticator app.
          </Text>
          <StaffMfa onDone={() => router.replace('/staff/overview' as never)} onCancel={() => { setMfa(false); setSent(false); setCode(''); void supabase().auth.signOut() }} />
        </View>
      </View>
    )
  }

  if (REMOTE && setup) {
    return (
      <View testID="admin-sign-in" style={{ flex: 1, alignItems: 'center', padding: 24, paddingTop: 40 }}>
        <View style={{ width: '100%', maxWidth: 480, gap: 16 }}>
          <PageHero scene="forest-dusk" height={96} />
          <Text variant="display">Set up Echo</Text>
          <Text variant="body" muted>
            There are no Admins yet. Enter your name and the one-time setup code to become the first Admin.
          </Text>
          <Panel title="First Admin">
            <Field testID="setup-name" label="Your name" value={setupName} onChangeText={(v) => { setSetupName(v); setError(null) }} />
            <Field testID="setup-code" label="Setup code" placeholder="XXXX-XXXX-XXXX-XXXX" value={setupCode} onChangeText={(v) => { setSetupCode(v); setError(null) }} autoCapitalize="characters" error={error} />
            <Button testID="setup-go" label="Become the first Admin" disabled={busy} onPress={claim} />
          </Panel>
          <Banner tone="green" icon="lock">
            The code works once. After this, Admins add everyone else from the Roles module.
          </Banner>
        </View>
      </View>
    )
  }

  if (REMOTE) {
    return (
      <View testID="admin-sign-in" style={{ flex: 1, alignItems: 'center', padding: 24, paddingTop: 40 }}>
        <View style={{ width: '100%', maxWidth: 480, gap: 16 }}>
          <PageHero scene="forest-dusk" height={96} />
          <Text variant="display">Staff sign-in</Text>
          <Text variant="body" muted>
            Internal use only. Everything you do here is logged.
          </Text>
          <Panel title="Sign in with your phone">
            {sent ? (
              <>
                <Field testID="admin-code" label="Code" value={code} onChangeText={(v) => { setCode(v.replace(/\D/g, '').slice(0, 6)); setError(null) }} keyboardType="number-pad" maxLength={6} error={error} />
                <Button testID="admin-verify" label="Sign in" disabled={busy || code.length < 6} onPress={verify} />
                <Button variant="ghost" label="Use a different number" onPress={() => { setSent(false); setCode(''); setError(null) }} />
              </>
            ) : (
              <>
                <Field testID="admin-phone" label="Phone number" prefix="+254" placeholder="712 345 678" value={phone} onChangeText={(v) => { setPhone(v); setError(null) }} keyboardType="phone-pad" error={error} />
                <Button testID="admin-send-code" label="Send code" disabled={busy} onPress={send} />
              </>
            )}
          </Panel>
          <Panel title="Or sign in with your email">
            <GoogleButton testID="admin-google" purpose="admin" label="Sign in with Google" onFail={(code) => { if (code === 'mfa') { setError(null); setMfa(true); return true } if (code === 'setup') { setError(null); setSetup(true); return true } }} onNext={() => router.replace('/staff/overview' as never)} />
            <Button testID="admin-email-signin" variant="quiet" label="Sign in with email and password" onPress={() => go('/login-email?for=admin')} />
          </Panel>
          <Banner tone="green" icon="lock">
            Only a number or an email an Admin has linked to a staff account can open the dashboard.
          </Banner>
          <Button variant="ghost" label={MEMBERS_ON_WEB ? 'Back to the member app' : 'Back to the home page'} onPress={() => router.replace((MEMBERS_ON_WEB ? '/welcome' : '/landing') as never)} />
        </View>
      </View>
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

import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { api } from '@/api'
import type { SignInNext } from '@/api/types'
import { Button } from '@/components/Button'
import { Field } from '@/components/Field'
import { GoogleButton } from '@/components/GoogleButton'
import { Text } from '@/components/Text'
import { go } from '@/lib/nav'
import { colors } from '@/theme'

/**
 * A sign-in form: an email, a password, a Sign in button, then "or" and a Google button. It serves members (`login`), therapists (`portal`) and staff (`admin`).
 * `onFail` hears the code of a refusal first, such as 'mfa' or 'setup' for staff; return true to say it was handled.
 */
export function SignInForm({ purpose, onNext, onFail }: {
  purpose: 'login' | 'portal' | 'admin'
  onNext: (next: Exclude<SignInNext, 'redirecting'>) => void
  onFail?: (code: string | undefined) => boolean | void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!email.trim() || !password) return setError('Enter your email and password.')
    setBusy(true)
    const r = await api.auth.signInWithEmail(email, password, purpose)
    setBusy(false)
    if (!r.ok) {
      if (onFail?.(r.code) === true) return
      return setError(r.error)
    }
    if (r.value.next !== 'redirecting') onNext(r.value.next)
  }

  return (
    <View testID={`${purpose}-sign-in-form`} style={{ gap: 10 }}>
      <Field testID={`${purpose}-email`} label="Email" placeholder="you@example.com" value={email} onChangeText={(v) => { setEmail(v); setError(null) }} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <Field testID={`${purpose}-password`} label="Password" value={password} onChangeText={(v) => { setPassword(v); setError(null) }} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" error={error} />
      <Pressable testID={`${purpose}-forgot`} accessibilityRole="link" accessibilityLabel="Forgot password?" onPress={() => go(purpose === 'login' ? '/forgot-password' : `/forgot-password?for=${purpose}`)} style={{ minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' }}>
        <Text variant="small" color={colors.mossDeep} style={{ textDecorationLine: 'underline' }}>
          Forgot password?
        </Text>
      </Pressable>
      <Button testID={`${purpose}-submit`} label={busy ? 'Signing in…' : 'Sign in'} disabled={busy} onPress={submit} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
        <Text variant="caption" muted>
          or
        </Text>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
      </View>
      <GoogleButton testID={`${purpose}-google`} purpose={purpose} label={purpose === 'login' ? 'Sign in with Google' : 'Continue with Google'} onFail={onFail} onNext={onNext} />
    </View>
  )
}

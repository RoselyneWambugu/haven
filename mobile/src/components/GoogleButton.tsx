import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { api } from '@/api'
import type { SignInNext } from '@/api/types'
import { REMOTE } from '@/backend/client'
import { Banner } from '@/components/Surfaces'
import { Text } from '@/components/Text'
import { colors } from '@/theme'

/**
 * "Continue with Google". Only on the live service: the demo has no Google. `onNext` hears where to go next
 * ('redirecting' needs nothing from the screen: on the web the page is already leaving for Google).
 */
export function GoogleButton({ purpose, label = 'Continue with Google', onNext, onFail, before, testID = 'google-continue' }: {
  purpose: 'login' | 'register' | 'reauth' | 'portal' | 'admin'
  label?: string
  onNext: (next: Exclude<SignInNext, 'redirecting'>) => void
  /** Hears the code of a refusal, such as 'setup' when the first Admin still has to be made. The message is shown either way unless this returns true. */
  onFail?: (code: string | undefined) => boolean | void
  /** Runs just before Google opens, to note what the person is doing (for example, applying as a therapist). */
  before?: () => void
  testID?: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!REMOTE) return null

  async function press() {
    setBusy(true)
    setError(null)
    before?.()
    const r = await api.auth.signInWithGoogle(purpose)
    setBusy(false)
    if (!r.ok) {
      if (onFail?.(r.code) === true) return
      if (r.code !== 'cancelled') setError(r.error)
      return
    }
    if (r.value.next !== 'redirecting') onNext(r.value.next)
  }

  return (
    <View style={{ gap: 8 }}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={busy ? 'Opening Google…' : label}
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={press}
        style={({ pressed }) => ({ minHeight: 50, borderRadius: 999, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, opacity: busy ? 0.6 : pressed ? 0.85 : 1 })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <GoogleG size={20} />
          <Text variant="body" bold color={colors.ink} numberOfLines={1}>
            {busy ? 'Opening Google…' : label}
          </Text>
        </View>
      </Pressable>
      {error ? <Banner tone="clay">{error}</Banner> : null}
    </View>
  )
}

/** The Google "G", in Google's four colours. */
export function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  )
}

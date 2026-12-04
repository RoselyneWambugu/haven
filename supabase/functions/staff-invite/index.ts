// Emails the staff invitations an Admin has just made. Called from the staff dashboard with the Admin's own sign-in.
// Supabase sends the message (its "Invite user" email), so Resend or any other SMTP set up for Supabase Auth carries it.
// The link in that email is set in Authentication > Emails > Invite user (see docs/BACKEND.md).
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ ok: false, error: 'Not found.' }, 404)
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: who } = await admin.auth.getUser(jwt)
  if (!who?.user) return json({ ok: false, error: 'Sign in again.' }, 401)
  let name: string | null = null
  try {
    const b = await req.json()
    if (typeof b?.name === 'string' && b.name.trim()) name = b.name.trim()
  } catch { /* no body: send whatever is waiting */ }

  const claimed = (await admin.rpc('staff_invite_claim', { p_account: who.user.id, p_name: name })).data as
    | { ok: boolean; error?: string; invites?: { email: string; name: string; role: string }[] }
    | null
  if (!claimed?.ok) return json({ ok: false, error: claimed?.error ?? 'Not allowed.' }, 403)

  let sent = 0
  const problems: string[] = []
  for (const i of claimed.invites ?? []) {
    const { error } = await admin.auth.admin.inviteUserByEmail(i.email, { data: { staff_name: i.name, staff_role: i.role } })
    if (error) {
      // An address that already has an account just signs in at the staff page: there is nothing to email.
      if (/already|registered|exists/i.test(error.message)) continue
      await admin.rpc('staff_invite_failed', { p_email: i.email })
      problems.push(i.name)
    } else sent += 1
  }
  if (problems.length) return json({ ok: false, sent, error: `The email to ${problems.join(', ')} could not be sent. Try Send again in a moment.` })
  return json({ ok: true, sent })
})

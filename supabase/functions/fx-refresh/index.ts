// Keeps the dollar-to-shilling rate up to date. The database calls this every hour (pg_cron + pg_net) and it only fetches again when the
// stored rate is older than six hours. The address is public on purpose: it takes no input and can only write a rate that passes the
// database's own sanity checks (fx_set refuses anything implausible or more than 30% away from the last real rate).
import { createClient } from 'npm:@supabase/supabase-js@2'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

async function fetchRate(): Promise<{ rate: number; source: string } | null> {
  // Two free sources, tried in turn. Neither needs a key.
  const tries: { url: string; pick: (j: Record<string, unknown>) => unknown; source: string }[] = [
    { url: 'https://open.er-api.com/v6/latest/USD', pick: (j) => (j.rates as Record<string, number> | undefined)?.KES, source: 'open.er-api.com' },
    { url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', pick: (j) => (j.usd as Record<string, number> | undefined)?.kes, source: 'currency-api' },
  ]
  for (const t of tries) {
    try {
      const r = await fetch(t.url, { signal: AbortSignal.timeout(8000) })
      if (!r.ok) continue
      const n = Number(t.pick((await r.json()) as Record<string, unknown>))
      if (Number.isFinite(n) && n > 0) return { rate: Math.round(n * 100) / 100, source: t.source }
    } catch { /* try the next one */ }
  }
  return null
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' && req.method !== 'GET') return json({ ok: false }, 405)
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const due = (await admin.rpc('fx_due', { p_hours: 6 })).data
  if (due === false) return json({ ok: true, skipped: 'fresh' })
  const got = await fetchRate()
  if (!got) return json({ ok: false, error: 'No source answered.' })
  const set = (await admin.rpc('fx_set', { p_per_usd: got.rate, p_source: got.source })).data as { ok?: boolean; error?: string } | null
  return json({ ok: !!set?.ok, kes_per_usd: got.rate, source: got.source, error: set?.error })
})

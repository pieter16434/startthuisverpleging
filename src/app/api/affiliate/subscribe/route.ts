import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { resend } from '@/lib/resend/client'
import { renderConfirmationEmail } from '@/lib/affiliate/email'
import { AFFILIATE_FROM } from '@/lib/affiliate/sender'

export const dynamic = 'force-dynamic'

const rateLimitMap = new Map<string, { count: number; resetAt: number }>()
const RATE_LIMIT_MAX = 5
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RESEND_COOLDOWN_MS = 2 * 60 * 1000

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(ip)
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return false
  }
  entry.count++
  return entry.count > RATE_LIMIT_MAX
}

const Schema = z.object({
  first_name: z.string().trim().min(1, 'Vul je voornaam in.').max(60),
  email: z.string().email('Ongeldig e-mailadres').transform(s => s.toLowerCase().trim()),
  website: z.string().optional(), // honeypot
})

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (isRateLimited(ip)) return NextResponse.json({ ok: true })

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Ongeldig verzoek.' }, { status: 400 })
  }

  const parsed = Schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Ongeldige invoer.' }, { status: 400 })
  }
  const data = parsed.data
  if (data.website) return NextResponse.json({ ok: true })

  const supabase = createServiceClient()

  const { data: existing, error: lookupError } = await supabase
    .from('affiliate_subscribers')
    .select('id, confirmed_at, last_confirmation_sent_at')
    .eq('email', data.email)
    .maybeSingle()

  if (lookupError) {
    console.error('[affiliate/subscribe] lookup', lookupError)
    return NextResponse.json({ error: 'Inschrijving mislukt. Probeer opnieuw.' }, { status: 500 })
  }

  // Al bevestigd: stil antwoorden zodat niemand kan nagaan wie er op de lijst staat
  if (existing?.confirmed_at) return NextResponse.json({ ok: true })

  // Nog niet bevestigd: bevestigingsmail opnieuw sturen, maar niet te snel na elkaar
  if (existing) {
    const last = existing.last_confirmation_sent_at ? new Date(existing.last_confirmation_sent_at).getTime() : 0
    if (Date.now() - last < RESEND_COOLDOWN_MS) return NextResponse.json({ ok: true })
    await supabase
      .from('affiliate_subscribers')
      .update({ first_name: data.first_name, last_confirmation_sent_at: new Date().toISOString() })
      .eq('id', existing.id)
  } else {
    const { error: insertError } = await supabase.from('affiliate_subscribers').insert({
      email: data.email,
      first_name: data.first_name,
      last_confirmation_sent_at: new Date().toISOString(),
    })
    if (insertError && insertError.code !== '23505') {
      console.error('[affiliate/subscribe] insert', insertError)
      return NextResponse.json({ error: 'Inschrijving mislukt. Probeer opnieuw.' }, { status: 500 })
    }
  }

  const result = await resend.emails.send({
    from: AFFILIATE_FROM,
    to: data.email,
    subject: 'Bevestig je inschrijving voor de Voordeellijst',
    html: renderConfirmationEmail({ email: data.email, firstName: data.first_name }),
  })
  if (result.error) {
    console.error('[affiliate/subscribe] mail', result.error)
    return NextResponse.json({ error: 'We konden de bevestigingsmail niet versturen. Probeer opnieuw.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

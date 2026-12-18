export const dynamic = 'force-dynamic'
export const maxDuration = 60
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { getAdminSession } from '@/lib/admin/auth'
import { resend } from '@/lib/resend/client'
import { renderCampaignEmail } from '@/lib/affiliate/email'
import { buildUnsubscribeUrl } from '@/lib/affiliate/tokens'
import { AFFILIATE_FROM } from '@/lib/affiliate/sender'

const Schema = z.object({
  action: z.enum(['preview', 'test', 'send']),
  subject: z.string().trim().min(1, 'Vul een onderwerp in.').max(150),
  preheader: z.string().trim().max(150).optional(),
  body: z.string().trim().min(1, 'Schrijf eerst je bericht.').max(20000),
  buttonText: z.string().trim().max(60).optional(),
  buttonUrl: z.string().trim().max(500).optional(),
  testEmail: z.string().email().optional(),
  expectedRecipients: z.number().int().optional(),
})

const BATCH_SIZE = 100
const BATCH_PAUSE_MS = 600
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

function unsubscribeHeaders(email: string) {
  return {
    'List-Unsubscribe': `<${buildUnsubscribeUrl(email)}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Niet ingelogd' }, { status: 401 })

  const parsed = Schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Ongeldige invoer.' }, { status: 400 })
  }
  const input = parsed.data
  const from = AFFILIATE_FROM

  if (input.action === 'preview') {
    const html = renderCampaignEmail(input, { email: 'voorbeeld@example.com', firstName: 'Sarah' })
    return NextResponse.json({ html })
  }

  if (input.action === 'test') {
    const to = input.testEmail ?? process.env.ADMIN_NOTIFICATION_EMAIL!
    const result = await resend.emails.send({
      from,
      to,
      subject: `[TEST] ${input.subject}`,
      html: renderCampaignEmail(input, { email: to, firstName: 'Pieter' }),
      headers: unsubscribeHeaders(to),
    })
    if (result.error) return NextResponse.json({ error: 'Testmail versturen mislukt.' }, { status: 500 })
    return NextResponse.json({ ok: true, sentTo: to })
  }

  // action === 'send': enkel naar bevestigde inschrijvers
  const supabase = createServiceClient()
  const { data: subs, error } = await supabase
    .from('affiliate_subscribers')
    .select('email, first_name')
    .not('confirmed_at', 'is', null)

  if (error) return NextResponse.json({ error: 'Lijst ophalen mislukt.' }, { status: 500 })
  const recipients = subs ?? []
  if (recipients.length === 0) return NextResponse.json({ error: 'Er zijn nog geen bevestigde inschrijvers.' }, { status: 400 })

  // Beveiliging: de admin bevestigde een specifiek aantal ontvangers
  if (input.expectedRecipients !== recipients.length) {
    return NextResponse.json({ error: 'De lijst is intussen gewijzigd. Vernieuw de pagina en probeer opnieuw.' }, { status: 409 })
  }

  let sent = 0
  let failed = 0

  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const chunk = recipients.slice(i, i + BATCH_SIZE)
    const result = await resend.batch.send(
      chunk.map(r => ({
        from,
        to: r.email,
        subject: input.subject,
        html: renderCampaignEmail(input, { email: r.email, firstName: r.first_name }),
        headers: unsubscribeHeaders(r.email),
      }))
    )
    if (result.error) failed += chunk.length
    else sent += chunk.length
    if (i + BATCH_SIZE < recipients.length) await sleep(BATCH_PAUSE_MS)
  }

  await supabase.from('affiliate_campaigns').insert({
    subject: input.subject,
    body: input.body,
    recipients: recipients.length,
    sent_count: sent,
    failed_count: failed,
  })

  return NextResponse.json({ ok: true, sent, failed })
}

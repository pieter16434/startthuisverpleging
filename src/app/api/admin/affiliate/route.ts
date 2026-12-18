export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getAdminSession } from '@/lib/admin/auth'

export async function GET() {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Niet ingelogd' }, { status: 401 })

  const supabase = createServiceClient()

  const [subs, campaigns] = await Promise.all([
    supabase
      .from('affiliate_subscribers')
      .select('id, email, first_name, confirmed_at, created_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('affiliate_campaigns')
      .select('id, subject, recipients, sent_count, failed_count, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  if (subs.error || campaigns.error) {
    const msg = (subs.error ?? campaigns.error)!.message
    const missing = /relation .* does not exist|schema cache/i.test(msg)
    return NextResponse.json(
      { error: missing ? 'tables_missing' : 'Ophalen mislukt' },
      { status: missing ? 409 : 500 }
    )
  }

  const subscribers = subs.data ?? []
  const confirmed = subscribers.filter(s => s.confirmed_at).length
  const now = Date.now()
  const week = 7 * 24 * 60 * 60 * 1000

  return NextResponse.json({
    subscribers,
    campaigns: campaigns.data ?? [],
    stats: {
      confirmed,
      pending: subscribers.length - confirmed,
      last7: subscribers.filter(s => s.confirmed_at && now - new Date(s.confirmed_at).getTime() < week).length,
    },
  })
}

export async function DELETE(req: NextRequest) {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Niet ingelogd' }, { status: 401 })

  const id = new URL(req.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Geen id' }, { status: 400 })

  const supabase = createServiceClient()
  const { error } = await supabase.from('affiliate_subscribers').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Verwijderen mislukt' }, { status: 500 })
  return NextResponse.json({ ok: true })
}

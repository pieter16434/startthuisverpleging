export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getPromoPct } from '@/lib/discounts/promo'

const REFERRAL_CODE = (process.env.REFERRAL_CODE ?? 'VRIEND20').toUpperCase()
const ONE_TIME_FIXED_CODES: Record<string, number> = { BRAM: 200 }

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')?.trim().toUpperCase()
  if (!code) return NextResponse.json({ valid: false })

  if (code === REFERRAL_CODE) {
    return NextResponse.json({ valid: true, type: 'referral', discount_pct: 20 })
  }

  const promoPct = getPromoPct(code)
  if (promoPct !== null) {
    return NextResponse.json({ valid: true, type: 'promo', discount_pct: promoPct })
  }

  if (ONE_TIME_FIXED_CODES[code] !== undefined) {
    const supabase = createServiceClient()
    const { data: usedOrder } = await supabase
      .from('orders')
      .select('id')
      .eq('discount_code', code)
      .eq('status', 'paid')
      .maybeSingle()
    if (usedOrder) return NextResponse.json({ valid: false })
    return NextResponse.json({ valid: true, type: 'one_time_fixed', fixed_price_cents: ONE_TIME_FIXED_CODES[code] })
  }

  const supabase = createServiceClient()
  const { data: influencer } = await supabase
    .from('influencers')
    .select('id, is_active, deactivated_at')
    .eq('discount_code', code)
    .maybeSingle()

  if (!influencer) return NextResponse.json({ valid: false })

  if (!influencer.is_active) {
    if (!influencer.deactivated_at) return NextResponse.json({ valid: false })
    const graceEnd = new Date(influencer.deactivated_at)
    graceEnd.setMonth(graceEnd.getMonth() + 3)
    if (new Date() > graceEnd) return NextResponse.json({ valid: false })
  }

  return NextResponse.json({ valid: true, type: 'influencer', discount_pct: 20 })
}

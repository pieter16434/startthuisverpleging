import { NextRequest, NextResponse } from 'next/server'
import { mollieClient } from '@/lib/mollie/client'
import { createServiceClient } from '@/lib/supabase/server'
import { z } from 'zod'
import { trackInitiateCheckout } from '@/lib/tiktok/events'
import { sendMetaEvent } from '@/lib/meta/capi'

const REFERRAL_CODE = (process.env.REFERRAL_CODE ?? 'VRIEND20').toUpperCase()
const PROMO_DISCOUNTS: Record<string, number> = { START50: 50 }
const ONE_TIME_FIXED_CODES: Record<string, number> = { BRAM: 200 }

const CheckoutSchema = z.object({
  email: z.string().email(),
  first_name: z.string().min(1).max(50),
  last_name: z.string().min(1).max(50),
  province: z.enum(['ANT', 'LIM', 'OVL', 'VBR', 'WVL']).optional(),
  discount_code: z.string().max(30).optional().transform(s => s?.trim().toUpperCase()),
  marketing_consent: z.boolean().optional().default(false),
  digital_consent: z.literal(true, { error: 'Je moet instemmen met de onmiddellijke levering om door te gaan.' }),
  address_street: z.string().max(150).optional().transform(s => s?.trim() || undefined),
  address_postal_code: z.string().max(20).optional().transform(s => s?.trim() || undefined),
  address_city: z.string().max(100).optional().transform(s => s?.trim() || undefined),
  meta_event_id: z.string().max(100).optional(),
  meta_fbp:      z.string().max(300).optional(),
  meta_fbc:      z.string().max(300).optional(),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const data = CheckoutSchema.parse(body)

    const supabase = createServiceClient()
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL!

    // Introductieprijs t.e.m. 31 december 2026 — daarna automatisch €85
    const INTRO_PRICE_ENDS = new Date('2026-12-31T23:59:59+01:00')
    const isIntro = new Date() < INTRO_PRICE_ENDS
    const BASE_CENTS = isIntro ? 4500 : 8500
    const BASE_EUROS = isIntro ? '45.00' : '85.00'
    const DISC_CENTS = isIntro ? 3600 : 6800  // 20% korting
    const DISC_EUROS = isIntro ? '36.00' : '68.00'

    // Valideer kortingscode indien opgegeven
    let applyDiscount = false
    let amountCents = BASE_CENTS
    let amountEuros = BASE_EUROS
    let influencerId: string | null = null

    if (data.discount_code) {
      if (ONE_TIME_FIXED_CODES[data.discount_code] !== undefined) {
        // Eenmalige vaste-prijs code (bv. BRAM → €2)
        const { data: usedOrder } = await supabase
          .from('orders')
          .select('id')
          .eq('discount_code', data.discount_code)
          .eq('status', 'paid')
          .maybeSingle()
        if (usedOrder) {
          return NextResponse.json(
            { error: 'Deze kortingscode is al gebruikt en kan niet opnieuw worden gebruikt' },
            { status: 400 }
          )
        }
        applyDiscount = true
        amountCents = ONE_TIME_FIXED_CODES[data.discount_code]
        amountEuros = (amountCents / 100).toFixed(2)
      } else if (PROMO_DISCOUNTS[data.discount_code] !== undefined) {
        // Promotiecode (bv. START50) — geen per-e-mail restrictie
        const pct = PROMO_DISCOUNTS[data.discount_code]
        applyDiscount = true
        amountCents = Math.round(BASE_CENTS * (1 - pct / 100))
        amountEuros = (amountCents / 100).toFixed(2)
      } else if (data.discount_code === REFERRAL_CODE) {
        // Bestaande VRIEND20 referral logica
        const { data: existingCustomer } = await supabase
          .from('customers')
          .select('id')
          .eq('email', data.email.toLowerCase())
          .maybeSingle()

        if (existingCustomer) {
          const { data: usedOrder } = await supabase
            .from('orders')
            .select('id')
            .eq('customer_id', existingCustomer.id)
            .eq('discount_code', REFERRAL_CODE)
            .eq('status', 'paid')
            .maybeSingle()

          if (usedOrder) {
            return NextResponse.json(
              { error: 'Deze kortingscode is al gebruikt voor dit e-mailadres' },
              { status: 400 }
            )
          }
        }

        applyDiscount = true
        amountCents = DISC_CENTS
        amountEuros = DISC_EUROS
      } else {
        // Controleer of het een influencer code is (actief of binnen 3 maanden grace period)
        const { data: influencer } = await supabase
          .from('influencers')
          .select('id, is_active, deactivated_at')
          .eq('discount_code', data.discount_code)
          .maybeSingle()

        if (!influencer) {
          return NextResponse.json({ error: 'Ongeldige kortingscode' }, { status: 400 })
        }

        // Controleer geldigheid: actief OF binnen 3-maanden grace period
        if (!influencer.is_active) {
          if (!influencer.deactivated_at) {
            return NextResponse.json({ error: 'Ongeldige kortingscode' }, { status: 400 })
          }
          const graceEnd = new Date(influencer.deactivated_at)
          graceEnd.setMonth(graceEnd.getMonth() + 3)
          if (new Date() > graceEnd) {
            return NextResponse.json({ error: 'Ongeldige kortingscode' }, { status: 400 })
          }
        }

        influencerId = influencer.id
        applyDiscount = true
        amountCents = DISC_CENTS
        amountEuros = DISC_EUROS
      }
    }

    // Koper aanmaken of updaten
    // marketing_consent wordt alleen op true gezet (nooit terug naar false via checkout)
    const { data: customer, error: customerError } = await supabase
      .from('customers')
      .upsert(
        {
          email: data.email,
          first_name: data.first_name,
          last_name: data.last_name,
          province: data.province ?? null,
          ...(data.marketing_consent ? { marketing_consent: true } : {}),
          ...(data.address_street ? { address_street: data.address_street } : {}),
          ...(data.address_postal_code ? { address_postal_code: data.address_postal_code } : {}),
          ...(data.address_city ? { address_city: data.address_city } : {}),
        },
        { onConflict: 'email', ignoreDuplicates: false }
      )
      .select('id')
      .single()

    if (customerError) throw customerError

    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined
    const userAgent = req.headers.get('user-agent') ?? undefined

    // Order aanmaken (pending)
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        customer_id: customer.id,
        amount_cents: amountCents,
        status: 'pending',
        ...(applyDiscount ? { discount_code: data.discount_code } : {}),
        ...(influencerId ? { influencer_id: influencerId } : {}),
        ...(data.meta_fbp ? { tracking_fbp: data.meta_fbp } : {}),
        ...(data.meta_fbc ? { tracking_fbc: data.meta_fbc } : {}),
        ...(clientIp ? { tracking_ip: clientIp } : {}),
        ...(userAgent ? { tracking_ua: userAgent } : {}),
      })
      .select('id')
      .single()

    if (orderError) throw orderError

    // Mollie betaling aanmaken
    const payment = await mollieClient.payments.create({
      amount: { currency: 'EUR', value: amountEuros },
      description: 'Gids — Zelfstandig thuisverpleegkundige worden in Vlaanderen',
      redirectUrl: `${baseUrl}/checkout/success?order_id=${order.id}&amount_cents=${amountCents}`,
      webhookUrl: `${baseUrl}/api/webhooks/mollie`,
      metadata: {
        order_id: order.id,
        customer_id: customer.id,
      },
    })

    // Sla Mollie payment ID op
    await supabase
      .from('orders')
      .update({ mollie_payment_id: payment.id })
      .eq('id', order.id)

    // TikTok Events API — InitiateCheckout
    trackInitiateCheckout(order.id, {
      email: data.email,
      ip: clientIp,
      user_agent: userAgent,
    }, {
      value: amountCents / 100,
      currency: 'EUR',
      content_id: 'gids-zelfstandig-thuisverpleegkundige',
      content_name: 'Gids: Zelfstandig thuisverpleegkundige worden in Vlaanderen',
    }).catch(() => {})

    // Meta CAPI — InitiateCheckout
    if (data.meta_event_id) {
      sendMetaEvent({
        eventName: 'InitiateCheckout',
        eventId:   data.meta_event_id,
        email:     data.email,
        firstName: data.first_name,
        value:     amountCents / 100,
        currency:  'EUR',
        fbp:       data.meta_fbp,
        fbc:       data.meta_fbc,
        clientIp,
        userAgent,
        sourceUrl: 'https://www.startthuisverpleging.be',
      }).catch(() => {})
    }

    return NextResponse.json({ payment_url: payment.getCheckoutUrl() })
  } catch (err) {
    console.error('[checkout]', err)
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: 'Ongeldige gegevens', details: err.issues }, { status: 400 })
    }
    return NextResponse.json({ error: 'Betaling kon niet aangemaakt worden' }, { status: 500 })
  }
}

import { NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { decodeEmail, verifyToken } from '@/lib/affiliate/tokens'
import { affiliatePage } from '@/lib/affiliate/page'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const email = decodeEmail(searchParams.get('e'))
  const token = searchParams.get('t')

  if (!email || !token || !verifyToken('confirm', email, token)) {
    return affiliatePage('Ongeldige link', `<h1>Deze link werkt niet</h1><p>De bevestigingslink is ongeldig. Schrijf je opnieuw in via de website, dan sturen we je een nieuwe mail.</p><a class="btn" href="https://startthuisverpleging.be/#voordeellijst">Naar de inschrijving</a>`, 400)
  }

  const supabase = createServiceClient()
  const { data: row } = await supabase
    .from('affiliate_subscribers')
    .select('id, confirmed_at')
    .eq('email', email)
    .maybeSingle()

  if (!row) {
    return affiliatePage('Inschrijving niet gevonden', `<h1>Inschrijving niet gevonden</h1><p>Deze inschrijving bestaat niet meer, bijvoorbeeld omdat je je al uitschreef. Je kan je altijd opnieuw inschrijven.</p><a class="btn" href="https://startthuisverpleging.be/#voordeellijst">Opnieuw inschrijven</a>`, 404)
  }

  if (!row.confirmed_at) {
    await supabase
      .from('affiliate_subscribers')
      .update({ confirmed_at: new Date().toISOString() })
      .eq('id', row.id)
  }

  return affiliatePage('Ingeschreven', `<h1>Je staat op de lijst</h1><p>Bedankt, je inschrijving is bevestigd. Zodra we een interessante korting of deal hebben, laten we het je weten. In elke mail staat een link om je met één klik uit te schrijven.</p><a class="btn" href="https://startthuisverpleging.be">Naar de website</a>`)
}

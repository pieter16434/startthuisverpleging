import { NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { decodeEmail, verifyToken } from '@/lib/affiliate/tokens'
import { affiliatePage } from '@/lib/affiliate/page'

export const dynamic = 'force-dynamic'

function readParams(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const rawE = searchParams.get('e') ?? ''
  const rawT = searchParams.get('t') ?? ''
  const email = decodeEmail(rawE)
  const valid = !!email && !!rawT && verifyToken('unsubscribe', email, rawT)
  return { email, valid, rawE, rawT }
}

const invalid = () =>
  affiliatePage('Ongeldige link', `<h1>Deze link werkt niet</h1><p>De uitschrijflink is ongeldig. Stuur een mail naar <a href="mailto:hallo@startthuisverpleging.be">hallo@startthuisverpleging.be</a> en we verwijderen je gegevens.</p>`, 400)

// GET toont enkel een bevestigingsknop, zodat mailscanners die links vooraf openen niemand per ongeluk uitschrijven.
export async function GET(req: NextRequest) {
  const { valid, rawE, rawT } = readParams(req)
  if (!valid) return invalid()

  return affiliatePage('Uitschrijven', `
    <h1>Uitschrijven van de Voordeellijst?</h1>
    <p>Als je bevestigt, verwijderen we je e-mailadres en voornaam uit onze lijst en ontvang je geen mails meer.</p>
    <form method="POST" action="/api/affiliate/unsubscribe?e=${encodeURIComponent(rawE)}&t=${encodeURIComponent(rawT)}">
      <button class="btn" type="submit">Ja, schrijf me uit</button>
      <a class="btn ghost" href="https://startthuisverpleging.be" style="margin-left:8px;">Annuleren</a>
    </form>`)
}

// POST verwijdert de rij volledig. Werkt ook voor de one-click List-Unsubscribe van mailprogramma's.
export async function POST(req: NextRequest) {
  const { email, valid } = readParams(req)
  if (!valid || !email) return invalid()

  const supabase = createServiceClient()
  const { error } = await supabase.from('affiliate_subscribers').delete().eq('email', email)

  if (error) {
    console.error('[affiliate/unsubscribe]', error)
    return affiliatePage('Er ging iets mis', `<h1>Uitschrijven mislukt</h1><p>Probeer het later opnieuw of mail naar <a href="mailto:hallo@startthuisverpleging.be">hallo@startthuisverpleging.be</a>.</p>`, 500)
  }

  return affiliatePage('Uitgeschreven', `<h1>Je bent uitgeschreven</h1><p>We hebben je gegevens verwijderd en sturen je geen mails meer van de Voordeellijst.</p><a class="btn" href="https://startthuisverpleging.be">Naar de website</a>`)
}

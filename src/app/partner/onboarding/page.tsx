'use client'
import { Suspense, useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'

const PROVINCES: Record<string, string> = {
  ANT: 'Antwerpen', LIM: 'Limburg', OVL: 'Oost-Vlaanderen',
  VBR: 'Vlaams-Brabant', WVL: 'West-Vlaanderen',
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '10px 14px', border: '1.5px solid #D8D0C0', borderRadius: 8,
  fontSize: 15, background: '#fff', color: '#1A1A17', outline: 'none',
  boxSizing: 'border-box', fontFamily: 'inherit',
}
const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: 12, fontWeight: 600, color: '#6E6B62',
  textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 5,
}
const fieldWrap: React.CSSProperties = { marginBottom: 16 }

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      minHeight: '100vh', background: '#F1ECE0', display: 'flex', alignItems: 'flex-start',
      justifyContent: 'center', fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
      padding: '40px 24px',
    }}>
      <div style={{ width: '100%', maxWidth: 560 }}>
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <a href="/" style={{ textDecoration: 'none' }}>
            <span style={{ fontFamily: 'Georgia, serif', fontSize: 20, color: '#2A3D2E', fontWeight: 700 }}>
              start<span style={{ color: '#B65436' }}>thuisverpleging</span>
            </span>
          </a>
          <p style={{ color: '#6E6B62', fontSize: 13, marginTop: 6 }}>Partner onboarding</p>
        </div>
        <div style={{
          background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 16,
          padding: '40px 40px', boxShadow: '0 4px 24px rgba(26,26,23,0.06)',
        }}>
          {children}
        </div>
      </div>
    </div>
  )
}

function OnboardingContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get('token') ?? ''

  const [tokenOk, setTokenOk] = useState(false)
  const [tokenError, setTokenError] = useState('')
  const [validating, setValidating] = useState(true)
  const [loading, setLoading] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [done, setDone] = useState(false)

  const [form, setForm] = useState({
    name: '', business_name: '', email: '', province: '',
    service_type: '', discount_description: '',
    vat_number: '', billing_address: '',
    fee_per_customer: '',
    website: '', phone: '', office_address: '',
    password: '', confirm: '',
    show_name: true,
    // Dual deal
    has_deal2: false,
    deal1_name: '', deal2_name: '', deal2_description: '', deal2_fee: '',
  })

  function setField(k: string, v: string) { setForm(f => ({ ...f, [k]: v })) }

  useEffect(() => {
    if (!token) { setTokenError('Geen geldige link gevonden.'); setValidating(false); return }
    fetch(`/api/partner/onboarding?token=${token}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) setTokenError(d.error)
        else setTokenOk(true)
        setValidating(false)
      })
      .catch(() => { setTokenError('Verbindingsfout. Probeer de pagina te herladen.'); setValidating(false) })
  }, [token])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (form.password !== form.confirm) { setSubmitError('Wachtwoorden komen niet overeen.'); return }
    setSubmitError(''); setLoading(true)
    try {
      const res = await fetch('/api/partner/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token, ...form,
          fee_per_customer: parseFloat(form.fee_per_customer),
          deal2_fee: form.has_deal2 && form.deal2_fee ? parseFloat(form.deal2_fee) : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setSubmitError(data.error); return }
      setDone(true)
      setTimeout(() => router.push('/partner'), 4000)
    } catch {
      setSubmitError('Verbindingsfout. Probeer opnieuw.')
    } finally {
      setLoading(false)
    }
  }

  if (validating) return <p style={{ color: '#6E6B62', textAlign: 'center', margin: 0 }}>Link controleren…</p>

  if (tokenError) return (
    <>
      <h1 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#B65436', marginBottom: 12 }}>Link niet geldig</h1>
      <p style={{ color: '#6E6B62', fontSize: 15, lineHeight: 1.6, marginBottom: 16 }}>{tokenError}</p>
      <p style={{ color: '#6E6B62', fontSize: 14 }}>
        Neem contact op via{' '}
        <a href="mailto:info@startthuisverpleging.be" style={{ color: '#B65436' }}>info@startthuisverpleging.be</a>
      </p>
    </>
  )

  if (done) return (
    <>
      <h1 style={{ fontFamily: 'Georgia, serif', fontSize: 24, color: '#2A3D2E', marginBottom: 12 }}>Profiel aangemaakt ✓</h1>
      <p style={{ color: '#6E6B62', fontSize: 15, lineHeight: 1.6 }}>
        Welkom! Je profiel is aangemaakt. Je wordt automatisch doorgestuurd naar de inlogpagina…
      </p>
    </>
  )

  if (!tokenOk) return null

  return (
    <>
      <h1 style={{ fontFamily: 'Georgia, serif', fontSize: 24, color: '#1A1A17', marginBottom: 6 }}>
        Welkom als partner
      </h1>
      <p style={{ color: '#6E6B62', fontSize: 14, marginBottom: 28, lineHeight: 1.6 }}>
        Vul onderstaande gegevens in om je partnerprofiel aan te maken. De link is 7 dagen geldig.
      </p>

      <form onSubmit={handleSubmit}>

        {/* Sectie: Contactgegevens */}
        <div style={{ borderBottom: '1px solid #D8D0C0', marginBottom: 20, paddingBottom: 4 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 16px' }}>
            Contactgegevens
          </p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
          <div style={fieldWrap}>
            <label style={labelStyle}>Naam contactpersoon</label>
            <input type="text" required value={form.name} onChange={e => setField('name', e.target.value)} placeholder="Jan Janssen" style={inputStyle} />
          </div>
          <div style={fieldWrap}>
            <label style={labelStyle}>E-mailadres (wordt je login)</label>
            <input type="email" required value={form.email} onChange={e => setField('email', e.target.value)} placeholder="jan@bedrijf.be" style={inputStyle} />
          </div>
        </div>
        <div style={{ ...fieldWrap, background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 8, padding: '12px 14px' }}>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.show_name}
              onChange={e => setForm(f => ({ ...f, show_name: e.target.checked }))}
              style={{ width: 16, height: 16, marginTop: 2, accentColor: '#2A3D2E', cursor: 'pointer', flexShrink: 0 }}
            />
            <div>
              <span style={{ fontSize: 14, color: '#1A1A17', fontWeight: 600 }}>Vermeld mijn naam in het codeboek</span>
              <p style={{ fontSize: 12, color: '#6E6B62', margin: '3px 0 0', lineHeight: 1.5 }}>
                Jouw naam (<strong>{form.name || 'Naam contactpersoon'}</strong>) verschijnt in het persoonlijk codeboekje van de klant naast jouw bedrijfsnaam.
                Vink dit uit als je enkel je bedrijfsnaam wil tonen.
              </p>
            </div>
          </label>
        </div>

        {/* Sectie: Bedrijfsgegevens */}
        <div style={{ borderBottom: '1px solid #D8D0C0', marginBottom: 20, paddingBottom: 4 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 16px' }}>
            Bedrijfsgegevens
          </p>
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>Bedrijfsnaam</label>
          <input type="text" required value={form.business_name} onChange={e => setField('business_name', e.target.value)} placeholder="Janssen Boekhouding BV" style={inputStyle} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
          <div style={fieldWrap}>
            <label style={labelStyle}>BTW-nummer</label>
            <input type="text" required value={form.vat_number} onChange={e => setField('vat_number', e.target.value)} placeholder="BE0123.456.789" style={inputStyle} />
          </div>
          <div style={fieldWrap}>
            <label style={labelStyle}>Provincie</label>
            <select required value={form.province} onChange={e => setField('province', e.target.value)} style={{ ...inputStyle }}>
              <option value="">— Kies provincie —</option>
              {Object.entries(PROVINCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              <option value="VLA">Vlaanderen — alle provincies</option>
            </select>
          </div>
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>Facturatieadres</label>
          <input type="text" required value={form.billing_address} onChange={e => setField('billing_address', e.target.value)} placeholder="Kerkstraat 1, 3500 Hasselt" style={inputStyle} />
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>Vergoeding per doorverwezen klant (€)</label>
          <input
            type="number" required min={40} step="0.01"
            value={form.fee_per_customer}
            onChange={e => setField('fee_per_customer', e.target.value)}
            placeholder="40"
            style={inputStyle}
          />
          <p style={{ fontSize: 12, color: '#8A9588', marginTop: 5, marginBottom: 0, lineHeight: 1.5 }}>
            Dit is het bedrag dat jij betaalt aan startthuisverpleging voor elke klant die jouw code gebruikt — zoals onderling afgesproken. Minimum €40.
          </p>
        </div>

        {/* Sectie: Aanbod in codeboek */}
        <div style={{ borderBottom: '1px solid #D8D0C0', marginBottom: 20, paddingBottom: 4 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 16px' }}>
            Jouw aanbod in het codeboek
          </p>
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>Type dienst</label>
          <input type="text" required value={form.service_type} onChange={e => setField('service_type', e.target.value)} placeholder="Boekhouder / Verzekeringsmakelaar / …" style={inputStyle} />
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>Wat krijgen klanten van jou?</label>
          <textarea
            required rows={3}
            value={form.discount_description}
            onChange={e => setField('discount_description', e.target.value)}
            placeholder="Bv. Gratis eerste gesprek van 30 min + 10% korting op boekhouding voor starters"
            style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties}
          />
          <p style={{ fontSize: 12, color: '#8A9588', marginTop: 4, marginBottom: 0 }}>
            Dit is de tekst die klanten zien in hun persoonlijk codeboek.
          </p>
        </div>

        {/* Sectie: Tweede deal (optioneel) */}
        <div style={{ borderBottom: '1px solid #D8D0C0', marginBottom: 20, paddingBottom: 4 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 12px' }}>
            Tweede deal (optioneel)
          </p>
        </div>
        <div style={{ ...fieldWrap, marginBottom: 20 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.has_deal2}
              onChange={e => setForm(f => ({ ...f, has_deal2: e.target.checked }))}
              style={{ width: 18, height: 18, accentColor: '#2A3D2E', cursor: 'pointer' }}
            />
            <span style={{ fontSize: 14, color: '#1A1A17', fontWeight: 600 }}>
              Ik bied twee aparte deals aan (bv. eenmanszaak vs. vennootschap)
            </span>
          </label>
          <p style={{ fontSize: 12, color: '#8A9588', marginTop: 6, marginBottom: 0, lineHeight: 1.5 }}>
            Elke deal krijgt een eigen kortingscode en een eigen vergoeding. Handig als de prijs verschilt per klanttype.
          </p>
        </div>
        {form.has_deal2 && (
          <div style={{ background: '#F1ECE0', border: '1px solid #D8D0C0', borderRadius: 10, padding: '20px', marginBottom: 20 }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 0.5, margin: '0 0 14px' }}>
              Benoem beide deals
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
              <div style={fieldWrap}>
                <label style={labelStyle}>Naam deal 1 <span style={{ color: '#8A9588', fontWeight: 400, textTransform: 'none', fontSize: 11 }}>(bv. &quot;Eenmanszaak&quot;)</span></label>
                <input type="text" required value={form.deal1_name} onChange={e => setField('deal1_name', e.target.value)} placeholder="Eenmanszaak" style={inputStyle} />
              </div>
              <div style={fieldWrap}>
                <label style={labelStyle}>Naam deal 2 <span style={{ color: '#8A9588', fontWeight: 400, textTransform: 'none', fontSize: 11 }}>(bv. &quot;Vennootschap&quot;)</span></label>
                <input type="text" required value={form.deal2_name} onChange={e => setField('deal2_name', e.target.value)} placeholder="Vennootschap" style={inputStyle} />
              </div>
            </div>
            <div style={fieldWrap}>
              <label style={labelStyle}>Wat krijgen klanten bij deal 2? (voor het codeboek)</label>
              <textarea
                required rows={2}
                value={form.deal2_description}
                onChange={e => setField('deal2_description', e.target.value)}
                placeholder="Bv. Gratis eerste gesprek + 10% korting op boekhouding voor vennootschappen"
                style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties}
              />
            </div>
            <div style={fieldWrap}>
              <label style={labelStyle}>Vergoeding per klant deal 2 (€)</label>
              <input
                type="number" required min={0} step="0.01"
                value={form.deal2_fee}
                onChange={e => setField('deal2_fee', e.target.value)}
                placeholder="0"
                style={inputStyle}
              />
              <p style={{ fontSize: 12, color: '#8A9588', marginTop: 5, marginBottom: 0, lineHeight: 1.5 }}>
                Dit is wat jij betaalt per geverifieerde klant van deal 2. Mag lager zijn dan deal 1.
              </p>
            </div>
            <p style={{ fontSize: 12, color: '#6E6B62', margin: 0, lineHeight: 1.5 }}>
              <strong>Opmerking:</strong> De omschrijving van deal 1 is wat je hierboven invulde bij &ldquo;Wat krijgen klanten?&rdquo;. Deal 1 heeft de vergoeding die je bij de vergoedingsrubriek invulde.
            </p>
          </div>
        )}

        {/* Sectie: Info voor kopers */}
        <div style={{ borderBottom: '1px solid #D8D0C0', marginBottom: 20, paddingBottom: 4 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 8px' }}>
            Info voor kopers van het document
          </p>
          <p style={{ fontSize: 12, color: '#8A9588', margin: '0 0 16px', lineHeight: 1.5 }}>
            Optioneel maar aanbevolen — kopers zien deze gegevens in hun codeboek om jou te kunnen bereiken.
          </p>
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>Website <span style={{ color: '#8A9588', fontWeight: 400, textTransform: 'none', fontSize: 11 }}>(optioneel)</span></label>
          <input type="url" value={form.website} onChange={e => setField('website', e.target.value)} placeholder="https://www.jouwbedrijf.be" style={inputStyle} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
          <div style={fieldWrap}>
            <label style={labelStyle}>Telefoon kantoor <span style={{ color: '#8A9588', fontWeight: 400, textTransform: 'none', fontSize: 11 }}>(optioneel)</span></label>
            <input type="tel" value={form.phone} onChange={e => setField('phone', e.target.value)} placeholder="+32 11 00 00 00" style={inputStyle} />
          </div>
          <div style={fieldWrap}>
            <label style={labelStyle}>Adres kantoor <span style={{ color: '#8A9588', fontWeight: 400, textTransform: 'none', fontSize: 11 }}>(optioneel)</span></label>
            <input type="text" value={form.office_address} onChange={e => setField('office_address', e.target.value)} placeholder="Kerkstraat 1, 3500 Hasselt" style={inputStyle} />
          </div>
        </div>

        {/* Sectie: Wachtwoord */}
        <div style={{ borderBottom: '1px solid #D8D0C0', marginBottom: 20, paddingBottom: 4 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#2A3D2E', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 16px' }}>
            Wachtwoord instellen
          </p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
          <div style={fieldWrap}>
            <label style={labelStyle}>Wachtwoord</label>
            <input type="password" required minLength={8} value={form.password} onChange={e => setField('password', e.target.value)} placeholder="Minimaal 8 tekens" style={inputStyle} />
          </div>
          <div style={fieldWrap}>
            <label style={labelStyle}>Bevestig wachtwoord</label>
            <input type="password" required value={form.confirm} onChange={e => setField('confirm', e.target.value)} placeholder="Herhaal je wachtwoord" style={inputStyle} />
          </div>
        </div>

        {submitError && (
          <div style={{ background: '#FEE9E7', border: '1px solid #F5C6C0', borderRadius: 8, padding: '10px 14px', color: '#B65436', fontSize: 14, marginBottom: 16 }}>
            {submitError}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%', padding: '13px',
            background: loading ? '#8A9588' : '#2A3D2E',
            color: '#fff', border: 'none', borderRadius: 8,
            fontSize: 15, fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            fontFamily: 'inherit', marginTop: 8,
          }}
        >
          {loading ? 'Profiel aanmaken…' : 'Profiel aanmaken →'}
        </button>
      </form>
    </>
  )
}

export default function OnboardingPage() {
  return (
    <Shell>
      <Suspense fallback={<p style={{ color: '#6E6B62', textAlign: 'center', margin: 0 }}>Laden…</p>}>
        <OnboardingContent />
      </Suspense>
    </Shell>
  )
}

'use client'
import React, { useCallback, useEffect, useRef, useState } from 'react'

type Subscriber = { id: string; email: string; first_name: string; confirmed_at: string | null; created_at: string }
type Campaign = { id: string; subject: string; recipients: number; sent_count: number; failed_count: number; created_at: string }
type Data = {
  subscribers: Subscriber[]
  campaigns: Campaign[]
  stats: { confirmed: number; pending: number; last7: number }
}

const card: React.CSSProperties = { background: '#FBF8F2', border: '1px solid #D8D0C0', borderRadius: 12, padding: 20 }
const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 700, color: '#6E6B62', marginBottom: 6 }
const input: React.CSSProperties = {
  width: '100%', padding: '10px 12px', borderRadius: 8, border: '1.5px solid #D8D0C0', background: '#fff',
  color: '#1A1A17', fontSize: 14, boxSizing: 'border-box', fontFamily: 'inherit',
}
const btn = (primary: boolean, disabled = false): React.CSSProperties => ({
  background: primary ? '#2A3D2E' : 'transparent', color: primary ? '#fff' : '#2A3D2E',
  border: primary ? 'none' : '1.5px solid #2A3D2E', borderRadius: 8, padding: '10px 18px',
  fontSize: 13, fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1, fontFamily: 'inherit',
})

const PLACEHOLDER = `Schrijf hier je bericht. Een lege regel start een nieuwe alinea.

Gebruik {voornaam} om de voornaam van de lezer in te voegen.

# Een tussenkopje
**Vetgedrukt** werkt ook, en een opsomming maak je zo:

- Eerste voordeel
- Tweede voordeel

Een link zoals https://voorbeeld.be wordt automatisch klikbaar.`

export default function AffiliateTab() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [tablesMissing, setTablesMissing] = useState(false)

  const [subject, setSubject] = useState('')
  const [preheader, setPreheader] = useState('')
  const [body, setBody] = useState('')
  const [buttonText, setButtonText] = useState('')
  const [buttonUrl, setButtonUrl] = useState('')
  const [testEmail, setTestEmail] = useState('')

  const [previewHtml, setPreviewHtml] = useState('')
  const [busy, setBusy] = useState<'' | 'test' | 'send'>('')
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/affiliate')
    const json = await res.json()
    if (!res.ok) {
      if (json.error === 'tables_missing') setTablesMissing(true)
      else setError(json.error ?? 'Laden mislukt')
      return
    }
    setTablesMissing(false)
    setError('')
    setData(json)
  }, [])

  useEffect(() => { load() }, [load])

  // Live voorbeeld in de vaste mail-layout
  useEffect(() => {
    if (previewTimer.current) clearTimeout(previewTimer.current)
    previewTimer.current = setTimeout(async () => {
      const res = await fetch('/api/admin/affiliate/campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'preview',
          subject: subject || 'Onderwerp',
          preheader: preheader || undefined,
          body: body || 'Hier komt je bericht.',
          buttonText: buttonText || undefined,
          buttonUrl: buttonUrl || undefined,
        }),
      })
      if (res.ok) setPreviewHtml((await res.json()).html)
    }, 350)
    return () => { if (previewTimer.current) clearTimeout(previewTimer.current) }
  }, [subject, preheader, body, buttonText, buttonUrl])

  const payload = (action: 'test' | 'send') => ({
    action,
    subject,
    preheader: preheader || undefined,
    body,
    buttonText: buttonText || undefined,
    buttonUrl: buttonUrl || undefined,
    testEmail: action === 'test' && testEmail ? testEmail : undefined,
    expectedRecipients: action === 'send' ? data?.stats.confirmed : undefined,
  })

  async function run(action: 'test' | 'send') {
    setBusy(action)
    setNotice(null)
    try {
      const res = await fetch('/api/admin/affiliate/campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload(action)),
      })
      const json = await res.json()
      if (!res.ok) {
        setNotice({ kind: 'err', text: json.error ?? 'Versturen mislukt.' })
      } else if (action === 'test') {
        setNotice({ kind: 'ok', text: `Testmail verstuurd naar ${json.sentTo}.` })
      } else {
        setNotice({
          kind: json.failed ? 'err' : 'ok',
          text: `Verstuurd naar ${json.sent} ${json.sent === 1 ? 'persoon' : 'personen'}${json.failed ? `, ${json.failed} mislukt` : ''}.`,
        })
        setConfirming(false)
        load()
      }
    } catch {
      setNotice({ kind: 'err', text: 'Verbindingsfout. Probeer opnieuw.' })
    } finally {
      setBusy('')
    }
  }

  async function removeSubscriber(s: Subscriber) {
    if (!window.confirm(`${s.email} definitief verwijderen uit de lijst?`)) return
    const res = await fetch(`/api/admin/affiliate?id=${s.id}`, { method: 'DELETE' })
    if (res.ok) load()
  }

  const canSend = !!subject.trim() && !!body.trim()
  const confirmed = data?.stats.confirmed ?? 0

  if (tablesMissing) {
    return (
      <div style={{ ...card, borderColor: '#B65436' }}>
        <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 20, margin: '0 0 8px', color: '#1A1A17' }}>Database nog niet klaar</h2>
        <p style={{ fontSize: 14, color: '#3A3A33', lineHeight: 1.6, margin: 0 }}>
          De tabellen voor de Voordeellijst bestaan nog niet. Voer het bestand <code>supabase/migrations/20261218_affiliate_subscribers.sql</code> één keer uit in de Supabase SQL-editor, en vernieuw daarna deze pagina.
        </p>
      </div>
    )
  }

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, color: '#1A1A17', margin: 0 }}>Voordeellijst</h2>
        <p style={{ color: '#6E6B62', fontSize: 13, marginTop: 4 }}>
          Mensen die zich gratis inschreven voor kortingen en deals. Alleen bevestigde adressen krijgen je mails. Uitschrijven wist hun gegevens meteen.
        </p>
      </div>

      {error && <p style={{ color: '#B65436', fontSize: 13 }}>{error}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 28 }}>
        {[
          { n: data?.stats.confirmed, l: 'Bevestigd', sub: data && data.stats.last7 > 0 ? `+${data.stats.last7} deze week` : '' },
          { n: data?.stats.pending, l: 'Wacht op bevestiging', sub: '' },
          { n: data?.campaigns.length, l: 'Mails verstuurd', sub: '' },
        ].map(s => (
          <div key={s.l} style={{ ...card, padding: '16px 18px' }}>
            <div style={{ fontSize: 34, fontWeight: 700, color: '#2A3D2E', fontFamily: 'Georgia, serif', lineHeight: 1 }}>{s.n ?? '…'}</div>
            <div style={{ fontSize: 12, color: '#6E6B62', marginTop: 4 }}>{s.l}</div>
            {s.sub && <div style={{ fontSize: 11, color: '#B65436', marginTop: 2 }}>{s.sub}</div>}
          </div>
        ))}
      </div>

      {/* Composer + voorbeeld */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginBottom: 32, alignItems: 'start' }}>
        <div style={card}>
          <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 17, margin: '0 0 16px', color: '#1A1A17' }}>Nieuwe mail</h3>

          <label style={label} htmlFor="aff-subject">Onderwerp</label>
          <input id="aff-subject" style={{ ...input, marginBottom: 14 }} value={subject} onChange={e => setSubject(e.target.value)} maxLength={150} placeholder="Bv. 20% korting op werkschoenen" />

          <label style={label} htmlFor="aff-pre">Voorbeeldtekst in de inbox <span style={{ fontWeight: 400 }}>(optioneel)</span></label>
          <input id="aff-pre" style={{ ...input, marginBottom: 14 }} value={preheader} onChange={e => setPreheader(e.target.value)} maxLength={150} placeholder="Korte tekst die naast het onderwerp verschijnt" />

          <label style={label} htmlFor="aff-body">Bericht</label>
          <textarea id="aff-body" style={{ ...input, minHeight: 260, resize: 'vertical', lineHeight: 1.55, marginBottom: 14 }} value={body} onChange={e => setBody(e.target.value)} placeholder={PLACEHOLDER} />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10, marginBottom: 6 }}>
            <div>
              <label style={label} htmlFor="aff-btn">Knoptekst <span style={{ fontWeight: 400 }}>(optioneel)</span></label>
              <input id="aff-btn" style={input} value={buttonText} onChange={e => setButtonText(e.target.value)} maxLength={60} placeholder="Bekijk de deal" />
            </div>
            <div>
              <label style={label} htmlFor="aff-url">Knoplink</label>
              <input id="aff-url" style={input} value={buttonUrl} onChange={e => setButtonUrl(e.target.value)} placeholder="https://…" />
            </div>
          </div>
          <p style={{ fontSize: 12, color: '#8A9588', margin: '0 0 18px' }}>
            De vaste layout, de aanhef (&ldquo;Hoi voornaam&rdquo;), de afsluiting en de uitschrijflink worden automatisch toegevoegd.
          </p>

          <div style={{ borderTop: '1px solid #EDE9E0', paddingTop: 16 }}>
            <label style={label} htmlFor="aff-test">Testmail naar</label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              <input id="aff-test" style={{ ...input, flex: 1, minWidth: 180 }} value={testEmail} onChange={e => setTestEmail(e.target.value)} placeholder="Leeg = je admin-mailadres" type="email" />
              <button style={btn(false, !canSend || !!busy)} disabled={!canSend || !!busy} onClick={() => run('test')}>
                {busy === 'test' ? 'Versturen…' : 'Stuur testmail'}
              </button>
            </div>

            {!confirming ? (
              <button style={btn(true, !canSend || confirmed === 0 || !!busy)} disabled={!canSend || confirmed === 0 || !!busy} onClick={() => { setNotice(null); setConfirming(true) }}>
                Verstuur naar {confirmed} {confirmed === 1 ? 'inschrijver' : 'inschrijvers'}
              </button>
            ) : (
              <div style={{ background: '#FEF3E2', border: '1px solid #E8D08A', borderRadius: 10, padding: 14 }}>
                <p style={{ margin: '0 0 12px', fontSize: 14, color: '#1A1A17', lineHeight: 1.5 }}>
                  Dit versturen naar <strong>{confirmed}</strong> {confirmed === 1 ? 'persoon' : 'personen'}? Dit kan niet ongedaan gemaakt worden. Heb je eerst een testmail gecontroleerd?
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button style={btn(true, !!busy)} disabled={!!busy} onClick={() => run('send')}>{busy === 'send' ? 'Bezig met versturen…' : 'Ja, verstuur nu'}</button>
                  <button style={btn(false, !!busy)} disabled={!!busy} onClick={() => setConfirming(false)}>Annuleren</button>
                </div>
              </div>
            )}

            {notice && (
              <p role="status" style={{ margin: '14px 0 0', fontSize: 13, fontWeight: 600, color: notice.kind === 'ok' ? '#2A3D2E' : '#B65436' }}>{notice.text}</p>
            )}
          </div>
        </div>

        <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #EDE9E0', fontSize: 12, fontWeight: 700, color: '#6E6B62' }}>Voorbeeld in de mail-layout</div>
          <iframe title="Voorbeeld van de mail" srcDoc={previewHtml} style={{ width: '100%', height: 640, border: 'none', background: '#F1ECE0', display: 'block' }} />
        </div>
      </div>

      {/* Geschiedenis */}
      <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 17, margin: '0 0 12px', color: '#1A1A17' }}>Verstuurde mails</h3>
      {!data || data.campaigns.length === 0 ? (
        <div style={{ ...card, textAlign: 'center', color: '#6E6B62', fontSize: 14, marginBottom: 32 }}>Nog geen mails verstuurd.</div>
      ) : (
        <div style={{ overflowX: 'auto', marginBottom: 32 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#F1ECE0' }}>
                {['Datum', 'Onderwerp', 'Ontvangers', 'Mislukt'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '9px 14px', color: '#6E6B62', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.campaigns.map(c => (
                <tr key={c.id} style={{ borderTop: '1px solid #EDE9E0' }}>
                  <td style={{ padding: '9px 14px', color: '#6E6B62', whiteSpace: 'nowrap' }}>{new Date(c.created_at).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td style={{ padding: '9px 14px', color: '#1A1A17' }}>{c.subject}</td>
                  <td style={{ padding: '9px 14px', color: '#3A3A33' }}>{c.sent_count} / {c.recipients}</td>
                  <td style={{ padding: '9px 14px', color: c.failed_count ? '#B65436' : '#8A9588' }}>{c.failed_count || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inschrijvers */}
      <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 17, margin: '0 0 12px', color: '#1A1A17' }}>Inschrijvers</h3>
      {!data || data.subscribers.length === 0 ? (
        <div style={{ ...card, textAlign: 'center', color: '#6E6B62', fontSize: 14 }}>Nog geen inschrijvers.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#F1ECE0' }}>
                {['Voornaam', 'E-mail', 'Status', 'Ingeschreven', ''].map((h, i) => (
                  <th key={i} style={{ textAlign: 'left', padding: '9px 14px', color: '#6E6B62', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.subscribers.map((s, i) => (
                <tr key={s.id} style={{ borderTop: '1px solid #EDE9E0', background: i % 2 === 0 ? 'transparent' : '#FAFAF7' }}>
                  <td style={{ padding: '9px 14px', color: '#1A1A17' }}>{s.first_name}</td>
                  <td style={{ padding: '9px 14px' }}><a href={`mailto:${s.email}`} style={{ color: '#B65436', textDecoration: 'none' }}>{s.email}</a></td>
                  <td style={{ padding: '9px 14px' }}>
                    {s.confirmed_at
                      ? <span style={{ color: '#2A3D2E', fontWeight: 700 }}>Bevestigd</span>
                      : <span style={{ color: '#8A9588' }}>Wacht op bevestiging</span>}
                  </td>
                  <td style={{ padding: '9px 14px', color: '#6E6B62', whiteSpace: 'nowrap' }}>{new Date(s.created_at).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td style={{ padding: '9px 14px', textAlign: 'right' }}>
                    <button onClick={() => removeSubscriber(s)} style={{ background: 'none', border: '1px solid #D8D0C0', borderRadius: 6, padding: '3px 9px', fontSize: 12, color: '#6E6B62', cursor: 'pointer', fontFamily: 'inherit' }}>Verwijderen</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default function CancelledPage() {
  return (
    <main style={{
      minHeight: '100vh',
      background: '#F1ECE0',
      fontFamily: '"DM Sans", system-ui, sans-serif',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 24px',
    }}>
      <div style={{ width: '100%', maxWidth: 480, textAlign: 'center' }}>

        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: '#F7F3EA', border: '1.5px solid #D8D0C0',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 28px',
        }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#6E6B62" strokeWidth="1.5">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </div>

        <h1 style={{
          fontFamily: '"Fraunces", Georgia, serif', fontSize: 28, color: '#1A1A17',
          fontWeight: 400, marginBottom: 12, letterSpacing: '-0.02em',
        }}>
          Geen probleem
        </h1>
        <p style={{ color: '#3A3A33', fontSize: 16, lineHeight: 1.65, marginBottom: 32, maxWidth: 380, margin: '0 auto 32px' }}>
          Er is niets afgerekend. Twijfel je nog? Mail Pieter rechtstreeks via{' '}
          <a href="mailto:info@startthuisverpleging.be" style={{ color: '#B65436' }}>
            info@startthuisverpleging.be
          </a>
          . Of begin met de gratis Opstartcheck.
        </p>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <a href="/" style={{
            display: 'inline-block', padding: '13px 24px',
            background: '#B65436', color: '#F7F3EA', borderRadius: 100,
            textDecoration: 'none', fontSize: 15, fontWeight: 600,
          }}>
            Toch bestellen →
          </a>

          <a href="/#opstartcheck" style={{
            display: 'inline-block', padding: '13px 24px',
            background: 'transparent', color: '#3A3A33',
            border: '1.5px solid #D8D0C0', borderRadius: 100,
            textDecoration: 'none', fontSize: 15, fontWeight: 500,
          }}>
            Gratis Opstartcheck
          </a>
        </div>
      </div>
    </main>
  )
}

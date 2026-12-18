import { buildConfirmUrl, buildUnsubscribeUrl } from './tokens'

export type CampaignInput = {
  subject: string
  preheader?: string
  body: string
  buttonText?: string
  buttonUrl?: string
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(text: string): string {
  let out = escapeHtml(text)
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong style="color:#1A1A17;">$1</strong>')
  out = out.replace(
    /(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g,
    '<a href="$1" style="color:#B65436;text-decoration:underline;">$1</a>'
  )
  return out
}

// Vrije tekst → mailvriendelijke HTML. Lege regel = nieuwe alinea, "- " = opsomming, **vet**.
export function bodyToHtml(body: string, firstName: string): string {
  const personal = body.replace(/\{voornaam\}/gi, firstName)
  const blocks = personal.replace(/\r\n/g, '\n').split(/\n{2,}/).map(b => b.trim()).filter(Boolean)

  return blocks.map(block => {
    const lines = block.split('\n')
    if (lines.every(l => /^\s*[-•]\s+/.test(l))) {
      const items = lines
        .map(l => `<li style="margin:0 0 8px;padding-left:2px;">${inline(l.replace(/^\s*[-•]\s+/, ''))}</li>`)
        .join('')
      return `<ul style="margin:0 0 20px;padding:0 0 0 22px;font-size:16px;line-height:1.65;color:#3A3A33;">${items}</ul>`
    }
    if (lines.length === 1 && /^#\s+/.test(lines[0])) {
      return `<h2 style="margin:8px 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:#2A3D2E;font-weight:700;">${inline(lines[0].replace(/^#\s+/, ''))}</h2>`
    }
    return `<p style="margin:0 0 20px;font-size:16px;line-height:1.65;color:#3A3A33;">${lines.map(inline).join('<br>')}</p>`
  }).join('')
}

function isSafeUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

function shell(opts: { preheader?: string; inner: string; footer: string }): string {
  const pre = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F1ECE0;font-size:1px;line-height:1px;">${escapeHtml(opts.preheader)}</div>`
    : ''
  return `<!DOCTYPE html>
<html lang="nl">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F1ECE0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
${pre}
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F1ECE0;padding:32px 16px;">
  <tr><td align="center">
    <table width="580" cellpadding="0" cellspacing="0" style="background:#FBF8F2;border-radius:14px;overflow:hidden;max-width:100%;">
      <tr>
        <td style="background:#2A3D2E;padding:26px 36px;">
          <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#ffffff;font-weight:700;">start<span style="color:#E8D08A;">thuisverpleging</span></p>
          <p style="margin:6px 0 0;font-size:12px;letter-spacing:0.08em;color:rgba(232,208,138,0.85);">De Voordeellijst</p>
        </td>
      </tr>
      <tr>
        <td style="padding:36px 36px 12px;">
          ${opts.inner}
        </td>
      </tr>
      <tr>
        <td style="padding:20px 36px 30px;border-top:1px solid #E8E3D8;">
          ${opts.footer}
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body>
</html>`
}

export function renderCampaignEmail(input: CampaignInput, recipient: { email: string; firstName: string }): string {
  const button =
    input.buttonText?.trim() && input.buttonUrl && isSafeUrl(input.buttonUrl.trim())
      ? `<table cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="background:#2A3D2E;border-radius:10px;">
           <a href="${escapeHtml(input.buttonUrl.trim())}" style="display:inline-block;padding:14px 28px;color:#E8D08A;font-size:15px;font-weight:700;text-decoration:none;">${escapeHtml(input.buttonText.trim())}</a>
         </td></tr></table>`
      : ''

  const inner = `
    <p style="margin:0 0 20px;font-size:16px;line-height:1.65;color:#3A3A33;">Hoi ${escapeHtml(recipient.firstName)},</p>
    ${bodyToHtml(input.body, recipient.firstName)}
    ${button}
    <p style="margin:8px 0 0;font-size:16px;line-height:1.65;color:#3A3A33;">Groet,<br>Pieter &amp; Jonas</p>`

  const footer = `
    <p style="margin:0;font-size:12px;line-height:1.7;color:#8A9588;">
      Je ontvangt deze mail omdat je je inschreef voor de Voordeellijst van startthuisverpleging.be.<br>
      <a href="${buildUnsubscribeUrl(recipient.email)}" style="color:#8A9588;text-decoration:underline;">Uitschrijven</a>
      &nbsp;·&nbsp; we wissen dan je gegevens.
      &nbsp;·&nbsp; <a href="mailto:hallo@startthuisverpleging.be" style="color:#8A9588;">hallo@startthuisverpleging.be</a>
    </p>
    <p style="margin:10px 0 0;font-size:11px;line-height:1.6;color:#A8AFA6;">Vitalion Ascent BV · Elfenbergstraat 31, 3511 Kuringen · BE 1023.728.595</p>`

  return shell({ preheader: input.preheader, inner, footer })
}

export function renderConfirmationEmail(recipient: { email: string; firstName: string }): string {
  const url = buildConfirmUrl(recipient.email)
  const inner = `
    <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;color:#1A1A17;font-weight:400;">Bevestig je inschrijving, ${escapeHtml(recipient.firstName)}</h1>
    <p style="margin:0 0 20px;font-size:16px;line-height:1.65;color:#3A3A33;">
      Je schreef je in voor de Voordeellijst. Daarin sturen we je kortingen en deals op producten en diensten die verpleegkundigen gebruiken. Klik op de knop hieronder om te bevestigen dat dit je e-mailadres is.
    </p>
    <table cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="background:#2A3D2E;border-radius:10px;">
      <a href="${url}" style="display:inline-block;padding:14px 28px;color:#E8D08A;font-size:15px;font-weight:700;text-decoration:none;">Ja, schrijf mij in</a>
    </td></tr></table>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#6E6B62;">Heb je je niet ingeschreven? Dan hoef je niets te doen. Zonder bevestiging sturen we je geen mails.</p>`

  const footer = `
    <p style="margin:0;font-size:12px;line-height:1.7;color:#8A9588;">
      startthuisverpleging.be &nbsp;·&nbsp; <a href="mailto:hallo@startthuisverpleging.be" style="color:#8A9588;">hallo@startthuisverpleging.be</a>
    </p>`

  return shell({ preheader: 'Eén klik om je inschrijving te bevestigen.', inner, footer })
}

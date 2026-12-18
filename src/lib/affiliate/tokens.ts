import { createHmac, timingSafeEqual } from 'crypto'

const SECRET = process.env.UNSUBSCRIBE_SECRET ?? 'fallback-change-in-production'
const BASE_URL = 'https://www.startthuisverpleging.be'

type Purpose = 'confirm' | 'unsubscribe'

function sign(purpose: Purpose, email: string): string {
  return createHmac('sha256', SECRET)
    .update(`affiliate:${purpose}:${email.toLowerCase().trim()}`)
    .digest('hex')
}

export function verifyToken(purpose: Purpose, email: string, token: string): boolean {
  try {
    const expected = Buffer.from(sign(purpose, email), 'hex')
    const received = Buffer.from(token, 'hex')
    if (expected.length !== received.length) return false
    return timingSafeEqual(expected, received)
  } catch {
    return false
  }
}

function buildUrl(path: string, purpose: Purpose, email: string): string {
  const clean = email.toLowerCase().trim()
  const e = Buffer.from(clean).toString('base64url')
  return `${BASE_URL}${path}?e=${e}&t=${sign(purpose, clean)}`
}

export const buildConfirmUrl = (email: string) => buildUrl('/api/affiliate/confirm', 'confirm', email)
export const buildUnsubscribeUrl = (email: string) => buildUrl('/api/affiliate/unsubscribe', 'unsubscribe', email)

export function decodeEmail(encoded: string | null): string | null {
  if (!encoded) return null
  try {
    const email = Buffer.from(encoded, 'base64url').toString('utf-8').toLowerCase().trim()
    return email.includes('@') ? email : null
  } catch {
    return null
  }
}

// Promotiecodes: onbeperkt bruikbaar, één code per bestelling. `until` is inclusief (Belgische tijd).
const PROMO_CODES: Record<string, { pct: number; until?: string }> = {
  START50: { pct: 50 },
  KERST26: { pct: 50, until: '2026-12-30T23:59:59+01:00' },
}

export function getPromoPct(code: string, now: Date = new Date()): number | null {
  const promo = Object.hasOwn(PROMO_CODES, code) ? PROMO_CODES[code] : undefined
  if (!promo) return null
  if (promo.until && now > new Date(promo.until)) return null
  return promo.pct
}

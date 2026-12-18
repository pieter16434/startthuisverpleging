-- Voordeellijst: aparte e-maillijst (los van de Opstartcheck-leads).
-- Uitschrijven = rij volledig verwijderen.

CREATE TABLE IF NOT EXISTS affiliate_subscribers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL,
  first_name    TEXT NOT NULL,
  confirmed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_confirmation_sent_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS affiliate_subscribers_email_key
  ON affiliate_subscribers (lower(email));

CREATE TABLE IF NOT EXISTS affiliate_campaigns (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject         TEXT NOT NULL,
  body            TEXT NOT NULL,
  recipients      INTEGER NOT NULL DEFAULT 0,
  sent_count      INTEGER NOT NULL DEFAULT 0,
  failed_count    INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Alleen toegankelijk via de service role (server-side API's).
ALTER TABLE affiliate_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE affiliate_campaigns   ENABLE ROW LEVEL SECURITY;

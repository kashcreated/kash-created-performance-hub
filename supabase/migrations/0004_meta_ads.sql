-- =============================================================================
-- Meta Ads connector — schema additions
-- =============================================================================
-- Additive only. Per the Phase 1 audit: ad_accounts, campaigns, ad_sets, ads,
-- integrations, and leads already support Meta cleanly (leads especially —
-- external_contact_id + lifecycle_source, built for GoHighLevel, work
-- identically for Meta Instant Form leads with zero changes). Only two
-- tables actually need new columns, plus one new table for credentials.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- ad_daily_metrics — Meta returns these directly; storing the source metric
-- rather than recomputing it ourselves, per spec. All nullable ("where
-- available" — not every ad/reporting level returns frequency, for instance).
-- -----------------------------------------------------------------------------
alter table ad_daily_metrics
  add column link_clicks bigint,
  add column frequency numeric(10, 4),
  add column ctr numeric(10, 6),
  add column cpc numeric(12, 4),
  add column cpm numeric(12, 4);

-- -----------------------------------------------------------------------------
-- creatives — external id for idempotent upsert on re-sync. Non-partial
-- index deliberately (see 0003_fix_upsert_indexes.sql for why a partial one
-- breaks PostgREST's upsert conflict target inference; NULLs are already
-- distinct from each other in a regular unique index under standard SQL, so
-- there was never a reason for the partial form).
-- -----------------------------------------------------------------------------
alter table creatives add column external_creative_id text;
create unique index idx_creatives_external_creative_id on creatives(client_id, external_creative_id);

-- -----------------------------------------------------------------------------
-- integration_credentials — the ONE place any integration's access
-- token/secret lives. Deliberately separate from integrations.metadata
-- (which is documented as non-secret) and has ZERO row level security
-- policies — not even an admin-select policy like webhook_events has.
-- Nobody reads this through the normal user-scoped Supabase client, ever;
-- only lib/supabase/server.ts's createAdminClient() (service role) touches
-- it, from Server Actions and the sync cron route. The browser never sees
-- a token, and neither does any admin-facing query.
-- -----------------------------------------------------------------------------
create table integration_credentials (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null unique references integrations(id) on delete cascade,
  access_token text not null,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at_integration_credentials before update on integration_credentials
  for each row execute procedure set_updated_at();

alter table integration_credentials enable row level security;
-- No policies. Row Level Security with zero policies = default deny to
-- every role except service_role (which bypasses RLS entirely by design).

-- =============================================================================
-- End of 0004_meta_ads.sql
-- =============================================================================

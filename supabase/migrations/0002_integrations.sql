-- =============================================================================
-- Generic integrations architecture
-- =============================================================================
-- Additive only — nothing from 0001_init.sql is changed or dropped. This
-- supersedes an earlier GoHighLevel-specific draft that was never applied
-- (there is no 0002_gohighlevel.sql in production to reconcile with).
--
-- Design principle: GoHighLevel is ONE connector among many possible ones
-- (HubSpot, Salesforce, Meta lead forms, website form webhooks, CSV import,
-- manual tracking). Nothing in this schema is GoHighLevel-specific —
-- `provider` and `category` are plain text, not enums, specifically so a
-- new connector never requires a schema migration to support.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- integrations — redesigned to be a real "connected data source" record,
-- not just a status flag. A client can have zero, one, or many of these
-- (one per connector instance — e.g. two separate GHL sub-accounts would be
-- two rows).
-- -----------------------------------------------------------------------------
alter table integrations
  add column category text not null default 'other',
  add column display_name text,
  add column external_account_id text,
  add column last_received_at timestamptz,
  add column last_synced_at timestamptz,
  add column last_error text;

-- A client shouldn't be able to connect the exact same external account
-- twice under the same provider. Partial index: only enforced once an
-- account id is actually set (a freshly-added, not-yet-configured
-- integration row has none yet).
create unique index idx_integrations_client_provider_account
  on integrations(client_id, provider, external_account_id)
  where external_account_id is not null;

create index idx_integrations_category on integrations(category);

comment on column integrations.provider is
  'Plain text, not an enum, e.g. gohighlevel | hubspot | salesforce | meta | google_ads | website_webhook | csv | manual | other. New providers never require a migration.';
comment on column integrations.category is
  'Plain text, e.g. crm | advertising | lead_source | analytics | lifecycle.';

-- -----------------------------------------------------------------------------
-- Provider-neutral external identifiers + lifecycle source tracking.
--
-- Two DIFFERENT concepts, kept deliberately separate (a lead can be
-- acquired via Meta ads but have its lifecycle driven by GoHighLevel):
--   - acquisition attribution: the EXISTING utm_*/campaign_id/ad_id columns
--     on `leads` — untouched by this migration, still what powers the ad
--     reporting pages.
--   - lifecycle_source: which system is currently driving this record's
--     status/appointment/revenue updates. "manual" is a first-class value
--     here, not a fallback — a client with no CRM at all is fully
--     supported by setting lifecycle_source = 'manual' and never touching
--     any external id columns.
-- -----------------------------------------------------------------------------
alter table leads
  add column external_contact_id text,
  add column external_opportunity_id text,
  add column lifecycle_source text,
  add column lifecycle_source_integration_id uuid references integrations(id) on delete set null;

create unique index idx_leads_external_contact_id
  on leads(client_id, external_contact_id)
  where external_contact_id is not null;
create index idx_leads_external_opportunity_id
  on leads(client_id, external_opportunity_id)
  where external_opportunity_id is not null;
create index idx_leads_lifecycle_source_integration on leads(lifecycle_source_integration_id);

alter table appointments
  add column external_appointment_id text,
  add column lifecycle_source text,
  add column lifecycle_source_integration_id uuid references integrations(id) on delete set null;

create unique index idx_appointments_external_id
  on appointments(client_id, external_appointment_id)
  where external_appointment_id is not null;

alter table sales
  add column external_sale_id text,
  add column external_opportunity_id text,
  add column lifecycle_source text,
  add column lifecycle_source_integration_id uuid references integrations(id) on delete set null;

create unique index idx_sales_external_sale_id
  on sales(client_id, external_sale_id)
  where external_sale_id is not null;
create unique index idx_sales_external_opportunity_id
  on sales(client_id, external_opportunity_id)
  where external_opportunity_id is not null;

-- -----------------------------------------------------------------------------
-- integration_stage_mappings — generic pipeline/status mapping, scoped to a
-- specific integration (not just a client), since a client could in theory
-- run two CRMs with different stage names simultaneously.
-- -----------------------------------------------------------------------------
create table integration_stage_mappings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  integration_id uuid not null references integrations(id) on delete cascade,
  external_stage_id text,
  external_stage_name text not null,
  internal_status lead_status not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (integration_id, external_stage_name)
);

create index idx_integration_stage_mappings_client_id on integration_stage_mappings(client_id);
create index idx_integration_stage_mappings_integration_id on integration_stage_mappings(integration_id);

create trigger set_updated_at_integration_stage_mappings before update on integration_stage_mappings
  for each row execute procedure set_updated_at();

alter table integration_stage_mappings enable row level security;

create policy "integration_stage_mappings_select" on integration_stage_mappings
  for select using (has_client_access(client_id));
create policy "integration_stage_mappings_admin_insert" on integration_stage_mappings
  for insert with check (is_admin());
create policy "integration_stage_mappings_admin_update" on integration_stage_mappings
  for update using (is_admin());
create policy "integration_stage_mappings_admin_delete" on integration_stage_mappings
  for delete using (is_admin());

-- -----------------------------------------------------------------------------
-- webhook_events admin read access (needed by the Settings UI's "recent
-- activity" view; the table itself was already provider-neutral, no schema
-- change needed there beyond this policy).
-- -----------------------------------------------------------------------------
create policy "webhook_events_admin_select" on webhook_events
  for select using (is_admin());

-- -----------------------------------------------------------------------------
-- clients.is_demo — separates seeded demo clients from real agency clients.
-- -----------------------------------------------------------------------------
alter table clients add column is_demo boolean not null default false;
create index idx_clients_is_demo on clients(is_demo);

-- =============================================================================
-- End of 0002_integrations.sql
-- =============================================================================

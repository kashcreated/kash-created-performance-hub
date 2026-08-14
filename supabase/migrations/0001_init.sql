-- =============================================================================
-- Kash Created Performance Hub — Initial Schema
-- =============================================================================
-- Run this once against your Supabase project (SQL Editor, or `supabase db push`
-- if using the CLI). It creates every table, enum, index, view, and Row Level
-- Security policy the app depends on. Safe to re-run only after a full reset —
-- it is not written to be idempotent against a partially-applied state.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Extensions
-- -----------------------------------------------------------------------------
create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type user_role as enum ('admin', 'client');
create type ad_platform as enum ('meta', 'google');
create type entity_status as enum ('active', 'paused', 'archived', 'removed');
create type creative_type as enum ('image', 'video', 'carousel', 'other');
create type lead_status as enum ('new', 'contacted', 'qualified', 'appointment', 'closed', 'lost');
create type appointment_status as enum ('scheduled', 'completed', 'no_show', 'canceled', 'rescheduled');
create type sale_status as enum ('pending', 'won', 'refunded', 'lost');
create type integration_status as enum ('not_connected', 'connected', 'error', 'disabled');

-- -----------------------------------------------------------------------------
-- profiles — one row per auth.users row (created automatically by trigger below)
-- -----------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role user_role not null default 'client',
  created_at timestamptz not null default now()
);

-- Auto-create a profile whenever a new auth user signs up.
create function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- -----------------------------------------------------------------------------
-- is_admin() — SECURITY DEFINER helper so RLS policies can check role without
-- causing infinite recursion on the profiles table (a plain policy referencing
-- profiles from within a profiles policy would recurse).
-- -----------------------------------------------------------------------------
create function is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- clients
-- -----------------------------------------------------------------------------
create table clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- client_users — membership join table (a user can belong to more than one
-- client account; admins don't need rows here, is_admin() grants them access)
-- -----------------------------------------------------------------------------
create table client_users (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (client_id, user_id)
);

create index idx_client_users_user_id on client_users(user_id);
create index idx_client_users_client_id on client_users(client_id);

-- has_client_access(client_id) — SECURITY DEFINER helper reused by every
-- client-owned table's RLS policy below.
create function has_client_access(target_client_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    is_admin()
    or exists (
      select 1 from client_users
      where client_id = target_client_id and user_id = auth.uid()
    );
$$;

-- Postgres grants EXECUTE on new functions to PUBLIC by default, which would
-- let even an unauthenticated (anon) caller invoke these directly as an RPC
-- (e.g. supabase.rpc('has_client_access', {...})) and get a true/false back —
-- not a data leak by itself, but there's no reason to allow it. Restrict to
-- signed-in users only; RLS policies that call these functions internally
-- are unaffected since they run as the querying user regardless of this grant.
revoke execute on function is_admin() from public;
revoke execute on function has_client_access(uuid) from public;
grant execute on function is_admin() to authenticated;
grant execute on function has_client_access(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- ad_accounts
-- -----------------------------------------------------------------------------
create table ad_accounts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  platform ad_platform not null,
  external_account_id text not null,
  account_name text not null,
  created_at timestamptz not null default now(),
  unique (client_id, platform, external_account_id)
);

create index idx_ad_accounts_client_id on ad_accounts(client_id);

-- -----------------------------------------------------------------------------
-- campaigns
-- -----------------------------------------------------------------------------
create table campaigns (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  ad_account_id uuid not null references ad_accounts(id) on delete cascade,
  external_campaign_id text not null,
  name text not null,
  status entity_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ad_account_id, external_campaign_id)
);

create index idx_campaigns_client_id on campaigns(client_id);
create index idx_campaigns_ad_account_id on campaigns(ad_account_id);

-- -----------------------------------------------------------------------------
-- ad_sets
-- -----------------------------------------------------------------------------
create table ad_sets (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  campaign_id uuid not null references campaigns(id) on delete cascade,
  external_ad_set_id text not null,
  name text not null,
  status entity_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, external_ad_set_id)
);

create index idx_ad_sets_client_id on ad_sets(client_id);
create index idx_ad_sets_campaign_id on ad_sets(campaign_id);

-- -----------------------------------------------------------------------------
-- creatives (created before `ads` since ads reference a creative)
-- -----------------------------------------------------------------------------
create table creatives (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  name text not null,
  type creative_type not null default 'other',
  thumbnail_url text,
  preview_url text,
  created_at timestamptz not null default now()
);

create index idx_creatives_client_id on creatives(client_id);

-- -----------------------------------------------------------------------------
-- ads
-- -----------------------------------------------------------------------------
create table ads (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  ad_set_id uuid not null references ad_sets(id) on delete cascade,
  external_ad_id text not null,
  creative_id uuid references creatives(id) on delete set null,
  name text not null,
  status entity_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ad_set_id, external_ad_id)
);

create index idx_ads_client_id on ads(client_id);
create index idx_ads_ad_set_id on ads(ad_set_id);
create index idx_ads_creative_id on ads(creative_id);

-- -----------------------------------------------------------------------------
-- leads — attribution fields are a point-in-time snapshot AND FKs, so
-- attribution survives even if a campaign/ad is later renamed or archived.
-- -----------------------------------------------------------------------------
create table leads (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  first_name text not null,
  last_name text,
  email text,
  phone text,
  source text,
  status lead_status not null default 'new',
  campaign_id uuid references campaigns(id) on delete set null,
  ad_set_id uuid references ad_sets(id) on delete set null,
  ad_id uuid references ads(id) on delete set null,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  fbclid text,
  gclid text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_leads_client_id on leads(client_id);
create index idx_leads_status on leads(client_id, status);
create index idx_leads_campaign_id on leads(campaign_id);
create index idx_leads_ad_set_id on leads(ad_set_id);
create index idx_leads_ad_id on leads(ad_id);
create index idx_leads_created_at on leads(client_id, created_at desc);
create index idx_leads_email on leads(client_id, email);
create index idx_leads_phone on leads(client_id, phone);

-- -----------------------------------------------------------------------------
-- lead_status_history — append-only audit trail, powers the lead timeline UI
-- -----------------------------------------------------------------------------
create table lead_status_history (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  previous_status lead_status,
  new_status lead_status not null,
  changed_at timestamptz not null default now()
);

create index idx_lead_status_history_lead_id on lead_status_history(lead_id, changed_at);
create index idx_lead_status_history_client_id on lead_status_history(client_id);

-- Automatically log a history row whenever a lead's status changes.
create function log_lead_status_change()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    insert into lead_status_history (client_id, lead_id, previous_status, new_status)
    values (new.client_id, new.id, old.status, new.status);
  end if;
  new.updated_at = now();
  return new;
end;
$$;

create trigger on_lead_status_change
  before update on leads
  for each row execute procedure log_lead_status_change();

-- Seed the initial "new" status into history when a lead is first created.
create function log_lead_created()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into lead_status_history (client_id, lead_id, previous_status, new_status)
  values (new.client_id, new.id, null, new.status);
  return new;
end;
$$;

create trigger on_lead_created
  after insert on leads
  for each row execute procedure log_lead_created();

-- -----------------------------------------------------------------------------
-- ad_daily_metrics — the grain reporting is built on: one row per platform,
-- campaign, ad set, ad, and day.
-- -----------------------------------------------------------------------------
create table ad_daily_metrics (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  date date not null,
  platform ad_platform not null,
  campaign_id uuid not null references campaigns(id) on delete cascade,
  ad_set_id uuid references ad_sets(id) on delete cascade,
  ad_id uuid references ads(id) on delete cascade,
  spend numeric(12, 2) not null default 0,
  impressions bigint not null default 0,
  reach bigint not null default 0,
  clicks bigint not null default 0,
  leads integer not null default 0,
  created_at timestamptz not null default now(),
  unique (date, ad_id),
  check (spend >= 0 and impressions >= 0 and reach >= 0 and clicks >= 0 and leads >= 0)
);

create index idx_ad_daily_metrics_client_date on ad_daily_metrics(client_id, date);
create index idx_ad_daily_metrics_campaign on ad_daily_metrics(campaign_id, date);
create index idx_ad_daily_metrics_ad_set on ad_daily_metrics(ad_set_id, date);
create index idx_ad_daily_metrics_ad on ad_daily_metrics(ad_id, date);

-- -----------------------------------------------------------------------------
-- appointments
-- -----------------------------------------------------------------------------
create table appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  scheduled_at timestamptz not null,
  status appointment_status not null default 'scheduled',
  created_at timestamptz not null default now()
);

create index idx_appointments_client_id on appointments(client_id);
create index idx_appointments_lead_id on appointments(lead_id);

-- -----------------------------------------------------------------------------
-- sales
-- -----------------------------------------------------------------------------
create table sales (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  revenue numeric(12, 2) not null default 0,
  closed_at timestamptz,
  status sale_status not null default 'pending',
  created_at timestamptz not null default now(),
  check (revenue >= 0)
);

create index idx_sales_client_id on sales(client_id);
create index idx_sales_lead_id on sales(lead_id);

-- -----------------------------------------------------------------------------
-- integrations — one row per client per provider connection
-- -----------------------------------------------------------------------------
create table integrations (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  provider text not null, -- 'meta' | 'google_ads' | 'gohighlevel' | 'ga4'
  status integration_status not null default 'not_connected',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, provider)
);

create index idx_integrations_client_id on integrations(client_id);

-- -----------------------------------------------------------------------------
-- webhook_events — idempotency + audit log for inbound webhooks
-- (used by /api/webhooks/gohighlevel; see that route for details)
-- -----------------------------------------------------------------------------
create table webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  external_event_id text not null,
  payload jsonb not null,
  status text not null default 'received', -- received | processed | failed | ignored
  error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, external_event_id)
);

create index idx_webhook_events_provider on webhook_events(provider, received_at desc);

-- =============================================================================
-- updated_at maintenance
-- =============================================================================
create function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at_clients before update on clients
  for each row execute procedure set_updated_at();
create trigger set_updated_at_campaigns before update on campaigns
  for each row execute procedure set_updated_at();
create trigger set_updated_at_ad_sets before update on ad_sets
  for each row execute procedure set_updated_at();
create trigger set_updated_at_ads before update on ads
  for each row execute procedure set_updated_at();
create trigger set_updated_at_integrations before update on integrations
  for each row execute procedure set_updated_at();

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table profiles enable row level security;
alter table clients enable row level security;
alter table client_users enable row level security;
alter table ad_accounts enable row level security;
alter table campaigns enable row level security;
alter table ad_sets enable row level security;
alter table creatives enable row level security;
alter table ads enable row level security;
alter table leads enable row level security;
alter table lead_status_history enable row level security;
alter table ad_daily_metrics enable row level security;
alter table appointments enable row level security;
alter table sales enable row level security;
alter table integrations enable row level security;
alter table webhook_events enable row level security;

-- ---- profiles ---------------------------------------------------------------
-- Everyone can read their own profile; admins can read all profiles (needed
-- to show client team members in Settings later). Nobody can read others'
-- profiles from the client side.
create policy "profiles_select_own_or_admin" on profiles
  for select using (id = auth.uid() or is_admin());

create policy "profiles_update_own" on profiles
  for update using (id = auth.uid());

-- ---- clients ------------------------------------------------------------
create policy "clients_select" on clients
  for select using (has_client_access(id));

create policy "clients_admin_write" on clients
  for insert with check (is_admin());
create policy "clients_admin_update" on clients
  for update using (is_admin());
create policy "clients_admin_delete" on clients
  for delete using (is_admin());

-- ---- client_users ---------------------------------------------------------
-- Members can see their own membership rows; admins can see/manage all.
create policy "client_users_select" on client_users
  for select using (user_id = auth.uid() or is_admin());
create policy "client_users_admin_write" on client_users
  for insert with check (is_admin());
create policy "client_users_admin_update" on client_users
  for update using (is_admin());
create policy "client_users_admin_delete" on client_users
  for delete using (is_admin());

-- ---- generic pattern for every client-owned table --------------------------
-- Read: any member of the client, or an admin.
-- Write: admin only for V1 (client-side data entry isn't part of this app;
-- data arrives via the seed script today and integration syncs later).

create policy "ad_accounts_select" on ad_accounts for select using (has_client_access(client_id));
create policy "ad_accounts_admin_write" on ad_accounts for insert with check (is_admin());
create policy "ad_accounts_admin_update" on ad_accounts for update using (is_admin());
create policy "ad_accounts_admin_delete" on ad_accounts for delete using (is_admin());

create policy "campaigns_select" on campaigns for select using (has_client_access(client_id));
create policy "campaigns_admin_write" on campaigns for insert with check (is_admin());
create policy "campaigns_admin_update" on campaigns for update using (is_admin());
create policy "campaigns_admin_delete" on campaigns for delete using (is_admin());

create policy "ad_sets_select" on ad_sets for select using (has_client_access(client_id));
create policy "ad_sets_admin_write" on ad_sets for insert with check (is_admin());
create policy "ad_sets_admin_update" on ad_sets for update using (is_admin());
create policy "ad_sets_admin_delete" on ad_sets for delete using (is_admin());

create policy "creatives_select" on creatives for select using (has_client_access(client_id));
create policy "creatives_admin_write" on creatives for insert with check (is_admin());
create policy "creatives_admin_update" on creatives for update using (is_admin());
create policy "creatives_admin_delete" on creatives for delete using (is_admin());

create policy "ads_select" on ads for select using (has_client_access(client_id));
create policy "ads_admin_write" on ads for insert with check (is_admin());
create policy "ads_admin_update" on ads for update using (is_admin());
create policy "ads_admin_delete" on ads for delete using (is_admin());

create policy "leads_select" on leads for select using (has_client_access(client_id));
create policy "leads_admin_write" on leads for insert with check (is_admin());
create policy "leads_admin_update" on leads for update using (is_admin());
create policy "leads_admin_delete" on leads for delete using (is_admin());

create policy "lead_status_history_select" on lead_status_history for select using (has_client_access(client_id));
-- insert happens only via the log_lead_status_change trigger (SECURITY DEFINER), no direct client insert policy needed.

create policy "ad_daily_metrics_select" on ad_daily_metrics for select using (has_client_access(client_id));
create policy "ad_daily_metrics_admin_write" on ad_daily_metrics for insert with check (is_admin());
create policy "ad_daily_metrics_admin_update" on ad_daily_metrics for update using (is_admin());
create policy "ad_daily_metrics_admin_delete" on ad_daily_metrics for delete using (is_admin());

create policy "appointments_select" on appointments for select using (has_client_access(client_id));
create policy "appointments_admin_write" on appointments for insert with check (is_admin());
create policy "appointments_admin_update" on appointments for update using (is_admin());
create policy "appointments_admin_delete" on appointments for delete using (is_admin());

create policy "sales_select" on sales for select using (has_client_access(client_id));
create policy "sales_admin_write" on sales for insert with check (is_admin());
create policy "sales_admin_update" on sales for update using (is_admin());
create policy "sales_admin_delete" on sales for delete using (is_admin());

create policy "integrations_select" on integrations for select using (has_client_access(client_id));
create policy "integrations_admin_write" on integrations for insert with check (is_admin());
create policy "integrations_admin_update" on integrations for update using (is_admin());
create policy "integrations_admin_delete" on integrations for delete using (is_admin());

-- webhook_events is never read from the browser; only the service-role
-- client (which bypasses RLS) touches this table. RLS is enabled with no
-- policies, which means the default-deny applies to any non-service-role caller.

-- =============================================================================
-- Reporting views
-- security_invoker = true is critical: without it, a view runs as its owner
-- (bypassing RLS on the underlying tables). With it, the view enforces the
-- same RLS as querying the tables directly.
-- =============================================================================

create view v_client_daily_metrics
with (security_invoker = true) as
select
  m.client_id,
  m.date,
  m.platform,
  sum(m.spend) as spend,
  sum(m.impressions) as impressions,
  sum(m.reach) as reach,
  sum(m.clicks) as clicks,
  sum(m.leads) as leads
from ad_daily_metrics m
group by m.client_id, m.date, m.platform;

-- Funnel + revenue summary per client, joining leads through to sales.
-- Cost metrics are left as raw numerator/denominator pairs; safe division
-- (NULLIF-guarded) happens in lib/metrics/calculations.ts on the read side,
-- so the formula lives in exactly one place conceptually and is easy to unit test.
create view v_client_funnel_summary
with (security_invoker = true) as
select
  l.client_id,
  count(*) as total_leads,
  count(*) filter (where l.status in ('contacted','qualified','appointment','closed')) as contacted_leads,
  count(*) filter (where l.status in ('qualified','appointment','closed')) as qualified_leads,
  count(*) filter (where l.status in ('appointment','closed')) as appointment_leads,
  count(*) filter (where l.status = 'closed') as customer_leads
from leads l
group by l.client_id;

create view v_client_spend_summary
with (security_invoker = true) as
select
  client_id,
  sum(spend) as total_spend
from ad_daily_metrics
group by client_id;

create view v_client_revenue_summary
with (security_invoker = true) as
select
  client_id,
  sum(revenue) filter (where status = 'won') as total_revenue
from sales
group by client_id;

-- =============================================================================
-- End of 0001_init.sql
-- =============================================================================

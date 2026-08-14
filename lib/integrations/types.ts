/**
 * Normalized shapes every ad-platform integration must produce. The
 * dashboard, reporting queries, and views (see supabase/migrations/0001_init.sql)
 * are all built against the `ad_daily_metrics` / `campaigns` / `ad_sets` /
 * `ads` table shapes — NOT against any single platform's API response shape.
 *
 * A real integration's job is: call the platform's API, map its response
 * into these normalized types, then upsert into the matching Supabase
 * tables. The frontend never needs to know which platform produced a row.
 */

export interface NormalizedAdAccount {
  externalAccountId: string;
  accountName: string;
}

export interface NormalizedCampaign {
  externalCampaignId: string;
  externalAccountId: string;
  name: string;
  status: "active" | "paused" | "archived" | "removed";
}

export interface NormalizedAdSet {
  externalAdSetId: string;
  externalCampaignId: string;
  name: string;
  status: "active" | "paused" | "archived" | "removed";
}

export interface NormalizedAd {
  externalAdId: string;
  externalAdSetId: string;
  name: string;
  status: "active" | "paused" | "archived" | "removed";
  creative?: {
    name: string;
    type: "image" | "video" | "carousel" | "other";
    thumbnailUrl?: string;
    previewUrl?: string;
  };
}

export interface NormalizedDailyMetric {
  date: string; // YYYY-MM-DD
  externalCampaignId: string;
  externalAdSetId?: string;
  externalAdId?: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  leads: number;
}

/** Common surface every platform reporting client implements. */
export interface AdPlatformClient {
  listAdAccounts(): Promise<NormalizedAdAccount[]>;
  listCampaigns(accountId: string): Promise<NormalizedCampaign[]>;
  listAdSets(campaignId: string): Promise<NormalizedAdSet[]>;
  listAds(adSetId: string): Promise<NormalizedAd[]>;
  getDailyMetrics(accountId: string, startDate: string, endDate: string): Promise<NormalizedDailyMetric[]>;
}

/**
 * ---------------------------------------------------------------------------
 * Lifecycle (CRM/lead-source) normalized events.
 *
 * ANY connector — GoHighLevel, HubSpot, Salesforce, a website-form webhook,
 * a CSV importer, or a manual edit made by a human in this app's own UI —
 * produces these same four event shapes. lib/integrations/normalize.ts is
 * the ONLY code that turns an event into a database write, and it has no
 * idea which provider produced the event it's holding.
 *
 * `sourceProvider` is intentionally a plain string, not a union of known
 * providers — see lib/types/database.types.ts's comment on
 * integrations.provider for why. "manual" is a first-class value here: a
 * client with no CRM at all is fully supported by emitting these same
 * events from the UI with sourceProvider: "manual".
 * ---------------------------------------------------------------------------
 */

interface BaseLifecycleEvent {
  clientId: string;
  /** Which integrations row produced this, if any. Null for manual edits. */
  sourceIntegrationId: string | null;
  sourceProvider: string;
}

export interface LeadUpsertEvent extends BaseLifecycleEvent {
  type: "lead.upsert";
  externalContactId: string;
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  source?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  fbclid?: string | null;
  gclid?: string | null;
}

export interface LeadStatusChangedEvent extends BaseLifecycleEvent {
  type: "lead.status_changed";
  /** Exactly one of these identifies the lead. */
  externalContactId?: string;
  leadId?: string;
  /**
   * Already resolved to an internal status by the connector (e.g. via
   * integration_stage_mappings) — this layer never sees a raw external
   * stage name. See lib/integrations/gohighlevel/parser.ts for where that
   * resolution happens for GHL specifically.
   */
  internalStatus: "new" | "contacted" | "qualified" | "appointment" | "closed" | "lost";
}

export interface AppointmentUpsertEvent extends BaseLifecycleEvent {
  type: "appointment.upsert";
  externalContactId?: string;
  leadId?: string;
  externalAppointmentId: string;
  scheduledAt: string;
  status?: "scheduled" | "completed" | "no_show" | "canceled" | "rescheduled";
}

export interface SaleUpsertEvent extends BaseLifecycleEvent {
  type: "sale.upsert";
  externalContactId?: string;
  leadId?: string;
  outcome: "won" | "lost";
  externalSaleId?: string;
  externalOpportunityId?: string;
  revenue?: number;
  closedAt?: string;
}

export type LifecycleEvent = LeadUpsertEvent | LeadStatusChangedEvent | AppointmentUpsertEvent | SaleUpsertEvent;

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

/** Normalized shape a CRM (GoHighLevel) integration produces for lead sync. */
export interface NormalizedCrmLeadEvent {
  externalContactId: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  status?: "new" | "contacted" | "qualified" | "appointment" | "closed" | "lost";
  utm?: {
    source?: string;
    medium?: string;
    campaign?: string;
    content?: string;
    term?: string;
    fbclid?: string;
    gclid?: string;
  };
}

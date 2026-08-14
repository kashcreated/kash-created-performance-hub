import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";
import { MetaAdsClient } from "./client";

export interface SyncOptions {
  clientId: string;
  integrationId: string;
  accessToken: string;
  externalAdAccountId: string;
  /** Inclusive date range, YYYY-MM-DD. Re-syncing an already-covered range is safe — everything here upserts. */
  startDate: string;
  endDate: string;
}

export interface SyncResult {
  ok: boolean;
  message: string;
  campaignsSynced: number;
  adSetsSynced: number;
  adsSynced: number;
  creativesSynced: number;
  metricRowsSynced: number;
}

/**
 * Full sync for one client's one Meta ad account: entity hierarchy
 * (campaigns → ad sets → ads → creatives) first, so every ad_daily_metrics
 * row about to be upserted has a resolved internal id to attach to, then
 * the metrics themselves for the given date range.
 *
 * Every write here is an upsert keyed on the entity's external id — running
 * this twice for the same range is always safe, which is what makes the
 * incremental sync's "re-cover the last 7 days on every run" strategy safe
 * (see the cron route for why: Meta revises attribution data after the
 * fact, so a same-day-only sync would miss those revisions).
 *
 * This file intentionally does NOT do anything Meta-specific beyond calling
 * MetaAdsClient — it upserts into the same tables/shapes a future Google
 * Ads (or any other advertising) connector would use identically.
 */
export async function syncMetaAccount(supabase: SupabaseClient<Database>, options: SyncOptions): Promise<SyncResult> {
  const { clientId, accessToken, externalAdAccountId, startDate, endDate } = options;
  const client = new MetaAdsClient(accessToken, externalAdAccountId);

  // ---- ad account ----
  const accounts = await client.listAdAccounts();
  const account = accounts[0];
  if (!account) throw new Error(`Could not read Meta ad account ${externalAdAccountId}`);
  const { data: adAccountRow, error: adAccountError } = await supabase
    .from("ad_accounts")
    .upsert(
      { client_id: clientId, platform: "meta", external_account_id: account.externalAccountId, account_name: account.accountName },
      { onConflict: "client_id,platform,external_account_id" }
    )
    .select("id")
    .single();
  if (adAccountError) throw adAccountError;
  const adAccountId = adAccountRow.id;

  // ---- campaigns ----
  const campaigns = await client.listCampaigns();
  const campaignIdByExternal = new Map<string, string>();
  for (const c of campaigns) {
    const { data, error } = await supabase
      .from("campaigns")
      .upsert(
        {
          client_id: clientId,
          ad_account_id: adAccountId,
          external_campaign_id: c.externalCampaignId,
          name: c.name,
          status: c.status,
        },
        { onConflict: "ad_account_id,external_campaign_id" }
      )
      .select("id")
      .single();
    if (error) throw error;
    campaignIdByExternal.set(c.externalCampaignId, data.id);
  }

  // ---- ad sets ----
  const adSetIdByExternal = new Map<string, string>();
  const adSetsByCampaign = new Map<string, string>(); // external ad set id -> external campaign id, for insights mapping
  for (const c of campaigns) {
    const campaignId = campaignIdByExternal.get(c.externalCampaignId)!;
    const adSets = await client.listAdSets(c.externalCampaignId);
    for (const as of adSets) {
      const { data, error } = await supabase
        .from("ad_sets")
        .upsert(
          { client_id: clientId, campaign_id: campaignId, external_ad_set_id: as.externalAdSetId, name: as.name, status: as.status },
          { onConflict: "campaign_id,external_ad_set_id" }
        )
        .select("id")
        .single();
      if (error) throw error;
      adSetIdByExternal.set(as.externalAdSetId, data.id);
      adSetsByCampaign.set(as.externalAdSetId, c.externalCampaignId);
    }
  }

  // ---- ads + creatives ----
  const adIdByExternal = new Map<string, string>();
  const creativeIdByExternal = new Map<string, string>();
  let creativesSynced = 0;

  for (const [externalAdSetId, adSetId] of adSetIdByExternal) {
    const ads = await client.listAds(externalAdSetId);
    for (const a of ads) {
      let creativeInternalId: string | null = null;

      if (a.externalCreativeId) {
        if (!creativeIdByExternal.has(a.externalCreativeId)) {
          const creative = await client.getCreative(a.externalCreativeId);
          const { data, error } = await supabase
            .from("creatives")
            .upsert(
              {
                client_id: clientId,
                external_creative_id: creative.externalCreativeId,
                name: creative.name,
                type: creative.type,
                thumbnail_url: creative.thumbnailUrl,
                preview_url: creative.previewUrl,
              },
              { onConflict: "client_id,external_creative_id" }
            )
            .select("id")
            .single();
          if (error) throw error;
          creativeIdByExternal.set(a.externalCreativeId, data.id);
          creativesSynced++;
        }
        creativeInternalId = creativeIdByExternal.get(a.externalCreativeId)!;
      }

      const { data, error } = await supabase
        .from("ads")
        .upsert(
          {
            client_id: clientId,
            ad_set_id: adSetId,
            external_ad_id: a.externalAdId,
            creative_id: creativeInternalId,
            name: a.name,
            status: a.status,
          },
          { onConflict: "ad_set_id,external_ad_id" }
        )
        .select("id")
        .single();
      if (error) throw error;
      adIdByExternal.set(a.externalAdId, data.id);
    }
  }

  // ---- daily metrics (ad level only — campaign/ad-set totals are rolled up by the reporting queries, not stored redundantly) ----
  const metrics = await client.getDailyMetrics(externalAdAccountId, startDate, endDate);
  const metricRows = metrics
    .filter((m) => m.externalAdId && adIdByExternal.has(m.externalAdId))
    .map((m) => ({
      client_id: clientId,
      date: m.date,
      platform: "meta" as const,
      campaign_id: campaignIdByExternal.get(m.externalCampaignId)!,
      ad_set_id: m.externalAdSetId ? (adSetIdByExternal.get(m.externalAdSetId) ?? null) : null,
      ad_id: adIdByExternal.get(m.externalAdId!)!,
      spend: m.spend,
      impressions: m.impressions,
      reach: m.reach,
      clicks: m.clicks,
      leads: m.leads,
      link_clicks: m.linkClicks,
      frequency: m.frequency,
      ctr: m.ctr,
      cpc: m.cpc,
      cpm: m.cpm,
    }));

  if (metricRows.length > 0) {
    const { error } = await supabase.from("ad_daily_metrics").upsert(metricRows, { onConflict: "date,ad_id" });
    if (error) throw error;
  }

  return {
    ok: true,
    message: `Synced ${campaigns.length} campaigns, ${adSetIdByExternal.size} ad sets, ${adIdByExternal.size} ads, ${creativesSynced} creatives, ${metricRows.length} metric rows`,
    campaignsSynced: campaigns.length,
    adSetsSynced: adSetIdByExternal.size,
    adsSynced: adIdByExternal.size,
    creativesSynced,
    metricRowsSynced: metricRows.length,
  };
}

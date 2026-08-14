import type { AdPlatformClient } from "@/lib/integrations/types";

/**
 * Meta Marketing API integration — NOT implemented yet.
 *
 * TODO (when ready to connect Meta):
 * 1. Register a Meta app, request `ads_read` permission, and store the
 *    long-lived access token in the `integrations.metadata` jsonb column
 *    for the relevant client (never in code or env vars — it's per-client).
 * 2. Implement each method below using the Marketing API
 *    (https://developers.facebook.com/docs/marketing-apis), mapping
 *    responses into the Normalized* types from lib/integrations/types.ts.
 * 3. Write a sync job (cron / scheduled function) that calls this client and
 *    upserts into campaigns / ad_sets / ads / ad_daily_metrics — the same
 *    tables the seed script writes to today.
 */
export class MetaAdsClient implements AdPlatformClient {
  constructor(private readonly accessToken: string, private readonly accountId: string) {}

  listAdAccounts(): ReturnType<AdPlatformClient["listAdAccounts"]> {
    throw new Error("MetaAdsClient not implemented yet — see TODO in lib/integrations/meta/index.ts");
  }
  listCampaigns(): ReturnType<AdPlatformClient["listCampaigns"]> {
    throw new Error("MetaAdsClient not implemented yet — see TODO in lib/integrations/meta/index.ts");
  }
  listAdSets(): ReturnType<AdPlatformClient["listAdSets"]> {
    throw new Error("MetaAdsClient not implemented yet — see TODO in lib/integrations/meta/index.ts");
  }
  listAds(): ReturnType<AdPlatformClient["listAds"]> {
    throw new Error("MetaAdsClient not implemented yet — see TODO in lib/integrations/meta/index.ts");
  }
  getDailyMetrics(): ReturnType<AdPlatformClient["getDailyMetrics"]> {
    throw new Error("MetaAdsClient not implemented yet — see TODO in lib/integrations/meta/index.ts");
  }
}

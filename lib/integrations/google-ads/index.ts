import type { AdPlatformClient } from "@/lib/integrations/types";

/**
 * Google Ads API integration — NOT implemented yet.
 *
 * TODO (when ready to connect Google Ads):
 * 1. Set up a Google Ads API developer token + OAuth client, and store the
 *    per-client refresh token in `integrations.metadata`.
 * 2. Implement each method using the Google Ads API / GAQL, mapping results
 *    into the Normalized* types from lib/integrations/types.ts.
 * 3. Write a sync job that upserts into campaigns / ad_sets / ads /
 *    ad_daily_metrics, same as the Meta integration.
 */
export class GoogleAdsClient implements AdPlatformClient {
  constructor(private readonly refreshToken: string, private readonly customerId: string) {}

  listAdAccounts(): ReturnType<AdPlatformClient["listAdAccounts"]> {
    throw new Error("GoogleAdsClient not implemented yet — see TODO in lib/integrations/google-ads/index.ts");
  }
  listCampaigns(): ReturnType<AdPlatformClient["listCampaigns"]> {
    throw new Error("GoogleAdsClient not implemented yet — see TODO in lib/integrations/google-ads/index.ts");
  }
  listAdSets(): ReturnType<AdPlatformClient["listAdSets"]> {
    throw new Error("GoogleAdsClient not implemented yet — see TODO in lib/integrations/google-ads/index.ts");
  }
  listAds(): ReturnType<AdPlatformClient["listAds"]> {
    throw new Error("GoogleAdsClient not implemented yet — see TODO in lib/integrations/google-ads/index.ts");
  }
  getDailyMetrics(): ReturnType<AdPlatformClient["getDailyMetrics"]> {
    throw new Error("GoogleAdsClient not implemented yet — see TODO in lib/integrations/google-ads/index.ts");
  }
}

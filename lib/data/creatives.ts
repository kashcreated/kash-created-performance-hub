import { createClient } from "@/lib/supabase/server";
import type { DateRange } from "@/lib/utils/date-range";
import type { AdPlatform, CreativeType, LeadStatus } from "@/lib/types/database.types";

export interface CreativePerformance {
  id: string;
  name: string;
  type: CreativeType;
  thumbnailUrl: string | null;
  platform: AdPlatform | null;
  campaignName: string | null;
  spend: number;
  totalLeads: number;
  qualifiedLeads: number;
  appointmentLeads: number;
  customerLeads: number;
  revenue: number;
}

const REACHED_QUALIFIED: LeadStatus[] = ["qualified", "appointment", "closed"];
const REACHED_APPOINTMENT: LeadStatus[] = ["appointment", "closed"];

/**
 * Rolls spend/leads/revenue up to the CREATIVE level (not the ad level) —
 * the same creative can run as multiple ads, and the point of this page is
 * "which actual creative asset is producing business results," so its
 * numbers need to be summed across every ad using it.
 */
export async function getCreativePerformance(clientId: string, range: DateRange): Promise<CreativePerformance[]> {
  const supabase = createClient();

  const { data: creatives, error: creativesError } = await supabase
    .from("creatives")
    .select("id, name, type, thumbnail_url")
    .eq("client_id", clientId);
  if (creativesError) throw creativesError;
  if (!creatives || creatives.length === 0) return [];

  const { data: ads, error: adsError } = await supabase
    .from("ads")
    .select("id, creative_id, ad_set_id")
    .eq("client_id", clientId)
    .not("creative_id", "is", null);
  if (adsError) throw adsError;

  const { data: adSets, error: adSetsError } = await supabase
    .from("ad_sets")
    .select("id, campaign_id")
    .eq("client_id", clientId);
  if (adSetsError) throw adSetsError;

  const { data: campaigns, error: campaignsError } = await supabase
    .from("campaigns")
    .select("id, name, ad_account_id")
    .eq("client_id", clientId);
  if (campaignsError) throw campaignsError;

  const { data: adAccounts, error: adAccountsError } = await supabase
    .from("ad_accounts")
    .select("id, platform")
    .eq("client_id", clientId);
  if (adAccountsError) throw adAccountsError;

  const platformByAccountId = new Map((adAccounts ?? []).map((a) => [a.id, a.platform]));
  const accountIdByCampaignId = new Map((campaigns ?? []).map((c) => [c.id, c.ad_account_id]));
  const campaignNameByCampaignId = new Map((campaigns ?? []).map((c) => [c.id, c.name]));
  const campaignIdByAdSetId = new Map((adSets ?? []).map((a) => [a.id, a.campaign_id]));

  function platformForAdSet(adSetId: string): AdPlatform | null {
    const campaignId = campaignIdByAdSetId.get(adSetId);
    if (!campaignId) return null;
    const accountId = accountIdByCampaignId.get(campaignId);
    if (!accountId) return null;
    return platformByAccountId.get(accountId) ?? null;
  }

  function campaignNameForAdSet(adSetId: string): string | null {
    const campaignId = campaignIdByAdSetId.get(adSetId);
    if (!campaignId) return null;
    return campaignNameByCampaignId.get(campaignId) ?? null;
  }

  const creativeIdByAdId = new Map<string, string>();
  const platformByCreativeId = new Map<string, AdPlatform>();
  const campaignNameByCreativeId = new Map<string, string>();
  for (const ad of ads ?? []) {
    if (!ad.creative_id) continue;
    creativeIdByAdId.set(ad.id, ad.creative_id);
    if (!platformByCreativeId.has(ad.creative_id)) {
      const platform = platformForAdSet(ad.ad_set_id);
      if (platform) platformByCreativeId.set(ad.creative_id, platform);
    }
    if (!campaignNameByCreativeId.has(ad.creative_id)) {
      const campaignName = campaignNameForAdSet(ad.ad_set_id);
      if (campaignName) campaignNameByCreativeId.set(ad.creative_id, campaignName);
    }
  }

  const adIds = [...creativeIdByAdId.keys()];

  const { data: dailyMetrics, error: metricsError } =
    adIds.length > 0
      ? await supabase
          .from("ad_daily_metrics")
          .select("ad_id, spend")
          .eq("client_id", clientId)
          .gte("date", range.startDate)
          .lte("date", range.endDate)
          .not("ad_id", "is", null)
      : { data: [] as { ad_id: string | null; spend: number }[], error: null };
  if (metricsError) throw metricsError;

  const { data: leadRows, error: leadsError } = await supabase
    .from("leads")
    .select("id, ad_id, status")
    .eq("client_id", clientId)
    .gte("created_at", `${range.startDate}T00:00:00.000Z`)
    .lte("created_at", `${range.endDate}T23:59:59.999Z`)
    .not("ad_id", "is", null);
  if (leadsError) throw leadsError;

  const leadIds = (leadRows ?? []).map((l) => l.id);
  let salesRows: { lead_id: string; revenue: number }[] = [];
  if (leadIds.length > 0) {
    const { data, error } = await supabase.from("sales").select("lead_id, revenue").eq("status", "won").in("lead_id", leadIds);
    if (error) throw error;
    salesRows = data ?? [];
  }
  const revenueByLeadId = new Map(salesRows.map((s) => [s.lead_id, Number(s.revenue)]));

  const spendByCreativeId = new Map<string, number>();
  for (const row of dailyMetrics ?? []) {
    if (!row.ad_id) continue;
    const creativeId = creativeIdByAdId.get(row.ad_id);
    if (!creativeId) continue;
    spendByCreativeId.set(creativeId, (spendByCreativeId.get(creativeId) ?? 0) + Number(row.spend));
  }

  const leadStatsByCreativeId = new Map<
    string,
    { totalLeads: number; qualifiedLeads: number; appointmentLeads: number; customerLeads: number; revenue: number }
  >();
  for (const lead of leadRows ?? []) {
    if (!lead.ad_id) continue;
    const creativeId = creativeIdByAdId.get(lead.ad_id);
    if (!creativeId) continue;
    const stats = leadStatsByCreativeId.get(creativeId) ?? {
      totalLeads: 0,
      qualifiedLeads: 0,
      appointmentLeads: 0,
      customerLeads: 0,
      revenue: 0,
    };
    stats.totalLeads += 1;
    if (REACHED_QUALIFIED.includes(lead.status)) stats.qualifiedLeads += 1;
    if (REACHED_APPOINTMENT.includes(lead.status)) stats.appointmentLeads += 1;
    if (lead.status === "closed") stats.customerLeads += 1;
    stats.revenue += revenueByLeadId.get(lead.id) ?? 0;
    leadStatsByCreativeId.set(creativeId, stats);
  }

  return creatives.map((creative) => {
    const stats = leadStatsByCreativeId.get(creative.id);
    return {
      id: creative.id,
      name: creative.name,
      type: creative.type,
      thumbnailUrl: creative.thumbnail_url,
      platform: platformByCreativeId.get(creative.id) ?? null,
      campaignName: campaignNameByCreativeId.get(creative.id) ?? null,
      spend: spendByCreativeId.get(creative.id) ?? 0,
      totalLeads: stats?.totalLeads ?? 0,
      qualifiedLeads: stats?.qualifiedLeads ?? 0,
      appointmentLeads: stats?.appointmentLeads ?? 0,
      customerLeads: stats?.customerLeads ?? 0,
      revenue: stats?.revenue ?? 0,
    };
  });
}

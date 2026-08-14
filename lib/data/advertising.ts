import { createClient } from "@/lib/supabase/server";
import type { DateRange } from "@/lib/utils/date-range";
import type { AdPlatform, EntityStatus, LeadStatus } from "@/lib/types/database.types";

export interface AdMetricsSummary {
  spend: number;
  impressions: number;
  clicks: number;
  totalLeads: number;
  qualifiedLeads: number;
  appointmentLeads: number;
  customerLeads: number;
  revenue: number;
}

function emptySummary(): AdMetricsSummary {
  return {
    spend: 0,
    impressions: 0,
    clicks: 0,
    totalLeads: 0,
    qualifiedLeads: 0,
    appointmentLeads: 0,
    customerLeads: 0,
    revenue: 0,
  };
}

export interface AdRow {
  id: string;
  name: string;
  status: EntityStatus;
  metrics: AdMetricsSummary;
}

export interface AdSetRow {
  id: string;
  name: string;
  status: EntityStatus;
  metrics: AdMetricsSummary;
  ads: AdRow[];
}

export interface CampaignRow {
  id: string;
  name: string;
  status: EntityStatus;
  platform: AdPlatform;
  metrics: AdMetricsSummary;
  adSets: AdSetRow[];
}

const REACHED_QUALIFIED: LeadStatus[] = ["qualified", "appointment", "closed"];
const REACHED_APPOINTMENT: LeadStatus[] = ["appointment", "closed"];

/**
 * Builds the full Campaign → Ad Set → Ad tree with metrics rolled up at
 * every level, for the given date range. Every level of ad_daily_metrics /
 * leads is aggregated independently by its own campaign_id/ad_set_id/ad_id
 * (rather than summed up from children) so rows recorded only at the
 * campaign level — no ad-set/ad breakdown available from the platform —
 * still show up correctly at the campaign row instead of being lost.
 */
export async function getCampaignTree(
  clientId: string,
  range: DateRange,
  platform?: AdPlatform
): Promise<CampaignRow[]> {
  const supabase = createClient();

  let accountsQuery = supabase.from("ad_accounts").select("id, platform").eq("client_id", clientId);
  if (platform) accountsQuery = accountsQuery.eq("platform", platform);
  const { data: adAccounts, error: accountsError } = await accountsQuery;
  if (accountsError) throw accountsError;
  if (!adAccounts || adAccounts.length === 0) return [];

  const platformByAccountId = new Map(adAccounts.map((a) => [a.id, a.platform]));
  const accountIds = adAccounts.map((a) => a.id);

  const { data: campaigns, error: campaignsError } = await supabase
    .from("campaigns")
    .select("id, name, status, ad_account_id")
    .in("ad_account_id", accountIds)
    .order("name");
  if (campaignsError) throw campaignsError;
  if (!campaigns || campaigns.length === 0) return [];

  const campaignIds = campaigns.map((c) => c.id);

  const { data: adSets, error: adSetsError } = await supabase
    .from("ad_sets")
    .select("id, name, status, campaign_id")
    .in("campaign_id", campaignIds)
    .order("name");
  if (adSetsError) throw adSetsError;

  const adSetIds = (adSets ?? []).map((a) => a.id);

  const { data: ads, error: adsError } =
    adSetIds.length > 0
      ? await supabase.from("ads").select("id, name, status, ad_set_id").in("ad_set_id", adSetIds).order("name")
      : { data: [] as { id: string; name: string; status: EntityStatus; ad_set_id: string }[], error: null };
  if (adsError) throw adsError;

  // ---- spend/impressions/clicks, aggregated independently at each level ----
  const { data: dailyMetrics, error: metricsError } = await supabase
    .from("ad_daily_metrics")
    .select("campaign_id, ad_set_id, ad_id, spend, impressions, clicks")
    .eq("client_id", clientId)
    .gte("date", range.startDate)
    .lte("date", range.endDate);
  if (metricsError) throw metricsError;

  const spendByCampaign = new Map<string, AdMetricsSummary>();
  const spendByAdSet = new Map<string, AdMetricsSummary>();
  const spendByAd = new Map<string, AdMetricsSummary>();
  const addSpend = (map: Map<string, AdMetricsSummary>, id: string, row: { spend: number; impressions: number; clicks: number }) => {
    const summary = map.get(id) ?? emptySummary();
    summary.spend += Number(row.spend);
    summary.impressions += row.impressions;
    summary.clicks += row.clicks;
    map.set(id, summary);
  };
  for (const row of dailyMetrics ?? []) {
    addSpend(spendByCampaign, row.campaign_id, row);
    if (row.ad_set_id) addSpend(spendByAdSet, row.ad_set_id, row);
    if (row.ad_id) addSpend(spendByAd, row.ad_id, row);
  }

  // ---- leads + attributed revenue, aggregated independently at each level ----
  const { data: leadRows, error: leadsError } = await supabase
    .from("leads")
    .select("id, campaign_id, ad_set_id, ad_id, status")
    .eq("client_id", clientId)
    .gte("created_at", `${range.startDate}T00:00:00.000Z`)
    .lte("created_at", `${range.endDate}T23:59:59.999Z`);
  if (leadsError) throw leadsError;

  const leadIds = (leadRows ?? []).map((l) => l.id);
  let salesRows: { lead_id: string; revenue: number }[] = [];
  if (leadIds.length > 0) {
    const { data, error } = await supabase.from("sales").select("lead_id, revenue").eq("status", "won").in("lead_id", leadIds);
    if (error) throw error;
    salesRows = data ?? [];
  }
  const revenueByLeadId = new Map(salesRows.map((s) => [s.lead_id, Number(s.revenue)]));

  const leadsByCampaign = new Map<string, AdMetricsSummary>();
  const leadsByAdSet = new Map<string, AdMetricsSummary>();
  const leadsByAd = new Map<string, AdMetricsSummary>();
  const addLead = (
    map: Map<string, AdMetricsSummary>,
    id: string,
    status: LeadStatus,
    revenue: number
  ) => {
    const summary = map.get(id) ?? emptySummary();
    summary.totalLeads += 1;
    if (REACHED_QUALIFIED.includes(status)) summary.qualifiedLeads += 1;
    if (REACHED_APPOINTMENT.includes(status)) summary.appointmentLeads += 1;
    if (status === "closed") summary.customerLeads += 1;
    summary.revenue += revenue;
    map.set(id, summary);
  };
  for (const lead of leadRows ?? []) {
    const revenue = revenueByLeadId.get(lead.id) ?? 0;
    if (lead.campaign_id) addLead(leadsByCampaign, lead.campaign_id, lead.status, revenue);
    if (lead.ad_set_id) addLead(leadsByAdSet, lead.ad_set_id, lead.status, revenue);
    if (lead.ad_id) addLead(leadsByAd, lead.ad_id, lead.status, revenue);
  }

  function mergeSummary(id: string, spendMap: Map<string, AdMetricsSummary>, leadMap: Map<string, AdMetricsSummary>): AdMetricsSummary {
    const spend = spendMap.get(id);
    const leads = leadMap.get(id);
    return {
      spend: spend?.spend ?? 0,
      impressions: spend?.impressions ?? 0,
      clicks: spend?.clicks ?? 0,
      totalLeads: leads?.totalLeads ?? 0,
      qualifiedLeads: leads?.qualifiedLeads ?? 0,
      appointmentLeads: leads?.appointmentLeads ?? 0,
      customerLeads: leads?.customerLeads ?? 0,
      revenue: leads?.revenue ?? 0,
    };
  }

  const adsByAdSetId = new Map<string, AdRow[]>();
  for (const ad of ads ?? []) {
    const row: AdRow = {
      id: ad.id,
      name: ad.name,
      status: ad.status,
      metrics: mergeSummary(ad.id, spendByAd, leadsByAd),
    };
    const list = adsByAdSetId.get(ad.ad_set_id) ?? [];
    list.push(row);
    adsByAdSetId.set(ad.ad_set_id, list);
  }

  const adSetsByCampaignId = new Map<string, AdSetRow[]>();
  for (const adSet of adSets ?? []) {
    const row: AdSetRow = {
      id: adSet.id,
      name: adSet.name,
      status: adSet.status,
      metrics: mergeSummary(adSet.id, spendByAdSet, leadsByAdSet),
      ads: adsByAdSetId.get(adSet.id) ?? [],
    };
    const list = adSetsByCampaignId.get(adSet.campaign_id) ?? [];
    list.push(row);
    adSetsByCampaignId.set(adSet.campaign_id, list);
  }

  return campaigns.map((campaign) => ({
    id: campaign.id,
    name: campaign.name,
    status: campaign.status,
    platform: platformByAccountId.get(campaign.ad_account_id) ?? "meta",
    metrics: mergeSummary(campaign.id, spendByCampaign, leadsByCampaign),
    adSets: adSetsByCampaignId.get(campaign.id) ?? [],
  }));
}

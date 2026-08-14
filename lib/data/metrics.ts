import { createClient } from "@/lib/supabase/server";
import type { DateRange } from "@/lib/utils/date-range";
import type { LeadStatus } from "@/lib/types/database.types";

export interface ClientMetrics {
  clientId: string;
  spend: number;
  impressions: number;
  clicks: number;
  totalLeads: number;
  contactedLeads: number;
  qualifiedLeads: number;
  appointmentLeads: number;
  customerLeads: number;
  revenue: number;
}

function emptyMetrics(clientId: string): ClientMetrics {
  return {
    clientId,
    spend: 0,
    impressions: 0,
    clicks: 0,
    totalLeads: 0,
    contactedLeads: 0,
    qualifiedLeads: 0,
    appointmentLeads: 0,
    customerLeads: 0,
    revenue: 0,
  };
}

const REACHED_CONTACTED: LeadStatus[] = ["contacted", "qualified", "appointment", "closed"];
const REACHED_QUALIFIED: LeadStatus[] = ["qualified", "appointment", "closed"];
const REACHED_APPOINTMENT: LeadStatus[] = ["appointment", "closed"];

/**
 * Core reporting query, grouped by client. Two different date semantics are
 * combined deliberately:
 *  - Spend/impressions/clicks are filtered by the calendar day the cost was
 *    incurred (ad_daily_metrics.date) — that's simply when the money was spent.
 *  - Leads, and the revenue attributed to them, are filtered by the lead's
 *    created_at — i.e. this is a COHORT view ("of the leads this advertising
 *    generated in this window, how far did they get, and how much revenue
 *    did they ultimately produce — even if a sale closed after the window
 *    ended"). That's what makes CPL/CPA/ROAS mean what the spec asks them to
 *    mean: the return on a specific period's ad spend, not just cash
 *    collected during the period.
 *
 * Pass `clientId` to scope to one client (used by the client overview page);
 * omit it to get every client the caller can see (used by the admin
 * overview) — RLS decides what "every client the caller can see" means.
 */
export async function getMetricsByClient(
  range: DateRange,
  clientId?: string
): Promise<Map<string, ClientMetrics>> {
  const supabase = createClient();
  const map = new Map<string, ClientMetrics>();
  const ensure = (id: string) => {
    if (!map.has(id)) map.set(id, emptyMetrics(id));
    return map.get(id)!;
  };

  let spendQuery = supabase
    .from("ad_daily_metrics")
    .select("client_id, spend, impressions, clicks")
    .gte("date", range.startDate)
    .lte("date", range.endDate);
  if (clientId) spendQuery = spendQuery.eq("client_id", clientId);
  const { data: spendRows, error: spendError } = await spendQuery;
  if (spendError) throw spendError;

  let leadsQuery = supabase
    .from("leads")
    .select("id, client_id, status")
    .gte("created_at", `${range.startDate}T00:00:00.000Z`)
    .lte("created_at", `${range.endDate}T23:59:59.999Z`);
  if (clientId) leadsQuery = leadsQuery.eq("client_id", clientId);
  const { data: leadRows, error: leadsError } = await leadsQuery;
  if (leadsError) throw leadsError;

  const leadIds = (leadRows ?? []).map((l) => l.id);
  let salesRows: { client_id: string; revenue: number }[] = [];
  if (leadIds.length > 0) {
    const { data, error } = await supabase
      .from("sales")
      .select("client_id, revenue, lead_id")
      .eq("status", "won")
      .in("lead_id", leadIds);
    if (error) throw error;
    salesRows = data ?? [];
  }

  for (const row of spendRows ?? []) {
    const m = ensure(row.client_id);
    m.spend += Number(row.spend);
    m.impressions += row.impressions;
    m.clicks += row.clicks;
  }

  for (const lead of leadRows ?? []) {
    const m = ensure(lead.client_id);
    m.totalLeads += 1;
    if (REACHED_CONTACTED.includes(lead.status)) m.contactedLeads += 1;
    if (REACHED_QUALIFIED.includes(lead.status)) m.qualifiedLeads += 1;
    if (REACHED_APPOINTMENT.includes(lead.status)) m.appointmentLeads += 1;
    if (lead.status === "closed") m.customerLeads += 1;
  }

  for (const sale of salesRows) {
    const m = ensure(sale.client_id);
    m.revenue += Number(sale.revenue);
  }

  return map;
}

export async function getClientMetrics(range: DateRange, clientId: string): Promise<ClientMetrics> {
  const map = await getMetricsByClient(range, clientId);
  return map.get(clientId) ?? emptyMetrics(clientId);
}

export function sumMetrics(metrics: ClientMetrics[]): ClientMetrics {
  return metrics.reduce(
    (acc, m) => ({
      clientId: "all",
      spend: acc.spend + m.spend,
      impressions: acc.impressions + m.impressions,
      clicks: acc.clicks + m.clicks,
      totalLeads: acc.totalLeads + m.totalLeads,
      contactedLeads: acc.contactedLeads + m.contactedLeads,
      qualifiedLeads: acc.qualifiedLeads + m.qualifiedLeads,
      appointmentLeads: acc.appointmentLeads + m.appointmentLeads,
      customerLeads: acc.customerLeads + m.customerLeads,
      revenue: acc.revenue + m.revenue,
    }),
    emptyMetrics("all")
  );
}

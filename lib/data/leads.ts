import { createClient } from "@/lib/supabase/server";
import type { AppointmentStatus, LeadStatus, SaleStatus } from "@/lib/types/database.types";

export interface LeadListItem {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  status: LeadStatus;
  createdAt: string;
  updatedAt: string;
  campaignName: string | null;
  adName: string | null;
  appointmentAt: string | null;
}

export interface LeadFilters {
  search?: string;
  status?: LeadStatus;
  source?: string;
  campaignId?: string;
  startDate?: string;
  endDate?: string;
}

/** Strips characters that would break PostgREST's `.or()` filter syntax out of free-text search input. */
function sanitizeSearchTerm(term: string) {
  return term.replace(/[,()]/g, "").trim();
}

export async function getLeads(clientId: string, filters: LeadFilters): Promise<LeadListItem[]> {
  const supabase = createClient();

  let query = supabase
    .from("leads")
    .select("id, first_name, last_name, email, phone, source, status, campaign_id, ad_id, created_at, updated_at")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.source) query = query.eq("source", filters.source);
  if (filters.campaignId) query = query.eq("campaign_id", filters.campaignId);
  if (filters.startDate) query = query.gte("created_at", `${filters.startDate}T00:00:00.000Z`);
  if (filters.endDate) query = query.lte("created_at", `${filters.endDate}T23:59:59.999Z`);

  const search = filters.search ? sanitizeSearchTerm(filters.search) : "";
  if (search) {
    query = query.or(
      `first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`
    );
  }

  const { data: leads, error } = await query;
  if (error) throw error;
  if (!leads || leads.length === 0) return [];

  const campaignIds = [...new Set(leads.map((l) => l.campaign_id).filter((id): id is string => !!id))];
  const adIds = [...new Set(leads.map((l) => l.ad_id).filter((id): id is string => !!id))];
  const leadIds = leads.map((l) => l.id);

  const [{ data: campaigns }, { data: ads }, { data: appointments }] = await Promise.all([
    campaignIds.length
      ? supabase.from("campaigns").select("id, name").in("id", campaignIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    adIds.length
      ? supabase.from("ads").select("id, name").in("id", adIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    supabase
      .from("appointments")
      .select("lead_id, scheduled_at")
      .eq("client_id", clientId)
      .in("lead_id", leadIds)
      .order("scheduled_at", { ascending: false }),
  ]);

  const campaignNameById = new Map((campaigns ?? []).map((c) => [c.id, c.name]));
  const adNameById = new Map((ads ?? []).map((a) => [a.id, a.name]));
  const latestAppointmentByLead = new Map<string, string>();
  for (const appt of appointments ?? []) {
    if (!latestAppointmentByLead.has(appt.lead_id)) {
      latestAppointmentByLead.set(appt.lead_id, appt.scheduled_at);
    }
  }

  return leads.map((lead) => ({
    id: lead.id,
    firstName: lead.first_name,
    lastName: lead.last_name,
    email: lead.email,
    phone: lead.phone,
    source: lead.source,
    status: lead.status,
    createdAt: lead.created_at,
    updatedAt: lead.updated_at,
    campaignName: lead.campaign_id ? campaignNameById.get(lead.campaign_id) ?? null : null,
    adName: lead.ad_id ? adNameById.get(lead.ad_id) ?? null : null,
    appointmentAt: latestAppointmentByLead.get(lead.id) ?? null,
  }));
}

export async function getLeadFilterOptions(clientId: string) {
  const supabase = createClient();

  const [{ data: sourceRows }, { data: campaigns }] = await Promise.all([
    supabase.from("leads").select("source").eq("client_id", clientId).not("source", "is", null),
    supabase.from("campaigns").select("id, name").eq("client_id", clientId).order("name"),
  ]);

  const sources = [...new Set((sourceRows ?? []).map((r) => r.source).filter((s): s is string => !!s))].sort();

  return { sources, campaigns: campaigns ?? [] };
}

export interface LeadDetail {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  status: LeadStatus;
  createdAt: string;
  updatedAt: string;
  utm: {
    source: string | null;
    medium: string | null;
    campaign: string | null;
    content: string | null;
    term: string | null;
  };
  fbclid: string | null;
  gclid: string | null;
  campaign: { id: string; name: string } | null;
  adSet: { id: string; name: string } | null;
  ad: { id: string; name: string } | null;
  creative: { id: string; name: string; type: string; thumbnailUrl: string | null } | null;
  statusHistory: { previousStatus: LeadStatus | null; newStatus: LeadStatus; changedAt: string }[];
  appointment: { scheduledAt: string; status: AppointmentStatus } | null;
  sale: { revenue: number; closedAt: string | null; status: SaleStatus } | null;
  lifecycleSource: string | null;
}

export async function getLeadById(clientId: string, leadId: string): Promise<LeadDetail | null> {
  const supabase = createClient();

  const { data: lead, error } = await supabase
    .from("leads")
    .select("*")
    .eq("client_id", clientId)
    .eq("id", leadId)
    .maybeSingle();

  if (error) throw error;
  if (!lead) return null;

  const [campaignRes, adSetRes, adRes, historyRes, appointmentRes, saleRes] = await Promise.all([
    lead.campaign_id
      ? supabase.from("campaigns").select("id, name").eq("id", lead.campaign_id).maybeSingle()
      : Promise.resolve({ data: null }),
    lead.ad_set_id
      ? supabase.from("ad_sets").select("id, name").eq("id", lead.ad_set_id).maybeSingle()
      : Promise.resolve({ data: null }),
    lead.ad_id
      ? supabase.from("ads").select("id, name, creative_id").eq("id", lead.ad_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("lead_status_history")
      .select("previous_status, new_status, changed_at")
      .eq("lead_id", leadId)
      .order("changed_at", { ascending: true }),
    supabase
      .from("appointments")
      .select("scheduled_at, status")
      .eq("lead_id", leadId)
      .order("scheduled_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("sales")
      .select("revenue, closed_at, status")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  let creative: LeadDetail["creative"] = null;
  const adRow = adRes.data as { id: string; name: string; creative_id: string | null } | null;
  if (adRow?.creative_id) {
    const { data: creativeRow } = await supabase
      .from("creatives")
      .select("id, name, type, thumbnail_url")
      .eq("id", adRow.creative_id)
      .maybeSingle();
    if (creativeRow) {
      creative = {
        id: creativeRow.id,
        name: creativeRow.name,
        type: creativeRow.type,
        thumbnailUrl: creativeRow.thumbnail_url,
      };
    }
  }

  return {
    id: lead.id,
    firstName: lead.first_name,
    lastName: lead.last_name,
    email: lead.email,
    phone: lead.phone,
    source: lead.source,
    status: lead.status,
    createdAt: lead.created_at,
    updatedAt: lead.updated_at,
    utm: {
      source: lead.utm_source,
      medium: lead.utm_medium,
      campaign: lead.utm_campaign,
      content: lead.utm_content,
      term: lead.utm_term,
    },
    fbclid: lead.fbclid,
    gclid: lead.gclid,
    lifecycleSource: lead.lifecycle_source,
    campaign: campaignRes.data,
    adSet: adSetRes.data,
    ad: adRow ? { id: adRow.id, name: adRow.name } : null,
    creative,
    statusHistory: (historyRes.data ?? []).map((h) => ({
      previousStatus: h.previous_status,
      newStatus: h.new_status,
      changedAt: h.changed_at,
    })),
    appointment: appointmentRes.data
      ? { scheduledAt: appointmentRes.data.scheduled_at, status: appointmentRes.data.status }
      : null,
    sale: saleRes.data
      ? { revenue: Number(saleRes.data.revenue), closedAt: saleRes.data.closed_at, status: saleRes.data.status }
      : null,
  };
}

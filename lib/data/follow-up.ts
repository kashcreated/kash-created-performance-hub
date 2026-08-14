import { differenceInHours, formatDistanceToNow } from "date-fns";
import { createClient } from "@/lib/supabase/server";

export interface FollowUpCounts {
  newCount: number;
  awaitingContact: number;
  contacted: number;
  qualified: number;
  appointments: number;
  lost: number;
}

export interface AttentionItem {
  id: string;
  name: string;
  detail: string;
}

export interface FollowUpData {
  counts: FollowUpCounts;
  notContactedWithin24h: AttentionItem[];
  qualifiedWithoutAppointment: AttentionItem[];
  appointmentsWithoutOutcome: AttentionItem[];
}

const CONTACT_SLA_HOURS = 24;

export async function getFollowUpData(clientId: string): Promise<FollowUpData> {
  const supabase = createClient();

  const { data: leads, error: leadsError } = await supabase
    .from("leads")
    .select("id, first_name, last_name, status, created_at, updated_at")
    .eq("client_id", clientId);
  if (leadsError) throw leadsError;

  const { data: appointments, error: appointmentsError } = await supabase
    .from("appointments")
    .select("id, lead_id, scheduled_at, status")
    .eq("client_id", clientId);
  if (appointmentsError) throw appointmentsError;

  const now = new Date();
  const leadName = (l: { first_name: string; last_name: string | null }) =>
    `${l.first_name} ${l.last_name ?? ""}`.trim();

  const counts: FollowUpCounts = {
    newCount: 0,
    awaitingContact: 0,
    contacted: 0,
    qualified: 0,
    appointments: 0,
    lost: 0,
  };

  const notContactedWithin24h: AttentionItem[] = [];
  const qualifiedWithoutAppointment: AttentionItem[] = [];

  for (const lead of leads ?? []) {
    if (lead.status === "new") {
      counts.newCount += 1;
      const hoursOld = differenceInHours(now, new Date(lead.created_at));
      if (hoursOld >= CONTACT_SLA_HOURS) {
        counts.awaitingContact += 1;
        notContactedWithin24h.push({
          id: lead.id,
          name: leadName(lead),
          detail: `Waiting ${formatDistanceToNow(new Date(lead.created_at))} — no contact yet`,
        });
      }
    }
    if (lead.status === "contacted") counts.contacted += 1;
    if (lead.status === "qualified") {
      counts.qualified += 1;
      qualifiedWithoutAppointment.push({
        id: lead.id,
        name: leadName(lead),
        detail: `Qualified ${formatDistanceToNow(new Date(lead.updated_at))} ago — no appointment booked`,
      });
    }
    if (lead.status === "appointment") counts.appointments += 1;
    if (lead.status === "lost") counts.lost += 1;
  }

  const leadNameById = new Map((leads ?? []).map((l) => [l.id, leadName(l)]));
  const appointmentsWithoutOutcome: AttentionItem[] = (appointments ?? [])
    .filter((a) => a.status === "scheduled" && new Date(a.scheduled_at) < now)
    .map((a) => ({
      id: a.id,
      name: leadNameById.get(a.lead_id) ?? "Unknown lead",
      detail: `Appointment was ${formatDistanceToNow(new Date(a.scheduled_at))} ago — no outcome recorded`,
    }));

  return {
    counts,
    notContactedWithin24h,
    qualifiedWithoutAppointment,
    appointmentsWithoutOutcome,
  };
}

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";
import type { LeadUpsertEvent, LeadStatusChangedEvent, AppointmentUpsertEvent, SaleUpsertEvent } from "./types";

/**
 * The ONLY code in this app that writes lifecycle data (leads, their status,
 * appointments, sales) to the database. Every connector — GoHighLevel,
 * HubSpot, a future website-form webhook, or a manual edit in the UI —
 * funnels through these four functions. No provider-specific business logic
 * belongs here, and no provider-specific business logic should exist
 * anywhere ELSE that touches these tables.
 */

export interface ApplyResult {
  ok: boolean;
  message: string;
}

/** Resolves an `integrations` row (and its client) from a provider + the external account id it reported. */
export async function findIntegrationByExternalAccount(
  supabase: SupabaseClient<Database>,
  provider: string,
  externalAccountId: string
): Promise<{ integrationId: string; clientId: string } | null> {
  const { data, error } = await supabase
    .from("integrations")
    .select("id, client_id")
    .eq("provider", provider)
    .eq("external_account_id", externalAccountId)
    .maybeSingle();
  if (error) throw error;
  return data ? { integrationId: data.id, clientId: data.client_id } : null;
}

async function findLeadId(
  supabase: SupabaseClient<Database>,
  clientId: string,
  identifiers: { externalContactId?: string; leadId?: string }
): Promise<string | null> {
  if (identifiers.leadId) return identifiers.leadId;
  if (!identifiers.externalContactId) return null;

  const { data, error } = await supabase
    .from("leads")
    .select("id")
    .eq("client_id", clientId)
    .eq("external_contact_id", identifiers.externalContactId)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/**
 * Creates or updates a lead by external_contact_id. Does NOT touch status —
 * that's LeadStatusChangedEvent's job, kept separate so a contact-detail
 * sync (name/email corrected) never accidentally resets lifecycle progress.
 * lifecycle_source is set only on CREATE, matching the "don't overwrite
 * attribution unnecessarily" principle — updates to contact info shouldn't
 * silently reassign who's driving the lead's lifecycle.
 */
export async function applyLeadUpsert(
  supabase: SupabaseClient<Database>,
  event: LeadUpsertEvent
): Promise<ApplyResult & { leadId?: string }> {
  const existingId = await findLeadId(supabase, event.clientId, { externalContactId: event.externalContactId });

  const fields = {
    first_name: event.firstName,
    last_name: event.lastName ?? null,
    email: event.email ?? null,
    phone: event.phone ?? null,
    source: event.source ?? event.sourceProvider,
    utm_source: event.utmSource ?? null,
    utm_medium: event.utmMedium ?? null,
    utm_campaign: event.utmCampaign ?? null,
    utm_content: event.utmContent ?? null,
    utm_term: event.utmTerm ?? null,
    fbclid: event.fbclid ?? null,
    gclid: event.gclid ?? null,
  };

  if (existingId) {
    const { error } = await supabase.from("leads").update(fields).eq("id", existingId);
    if (error) throw error;
    return { ok: true, message: `Updated lead ${existingId}`, leadId: existingId };
  }

  const { data, error } = await supabase
    .from("leads")
    .insert({
      client_id: event.clientId,
      external_contact_id: event.externalContactId,
      lifecycle_source: event.sourceProvider,
      lifecycle_source_integration_id: event.sourceIntegrationId,
      status: "new",
      ...fields,
    })
    .select("id")
    .single();
  if (error) throw error;
  return { ok: true, message: `Created lead ${data.id}`, leadId: data.id };
}

export async function applyStatusChanged(
  supabase: SupabaseClient<Database>,
  event: LeadStatusChangedEvent
): Promise<ApplyResult> {
  const leadId = await findLeadId(supabase, event.clientId, {
    externalContactId: event.externalContactId,
    leadId: event.leadId,
  });
  if (!leadId) return { ok: true, message: "No matching lead — skipped (out of order?)" };

  const { error } = await supabase
    .from("leads")
    .update({
      status: event.internalStatus,
      lifecycle_source: event.sourceProvider,
      lifecycle_source_integration_id: event.sourceIntegrationId,
    })
    .eq("id", leadId);
  if (error) throw error;
  return { ok: true, message: `Lead ${leadId} → ${event.internalStatus}` };
}

export async function applyAppointmentUpsert(
  supabase: SupabaseClient<Database>,
  event: AppointmentUpsertEvent
): Promise<ApplyResult> {
  const leadId = await findLeadId(supabase, event.clientId, {
    externalContactId: event.externalContactId,
    leadId: event.leadId,
  });
  if (!leadId) return { ok: true, message: "No matching lead — skipped" };

  const { error } = await supabase.from("appointments").upsert(
    {
      client_id: event.clientId,
      lead_id: leadId,
      external_appointment_id: event.externalAppointmentId,
      scheduled_at: event.scheduledAt,
      status: event.status ?? "scheduled",
      lifecycle_source: event.sourceProvider,
      lifecycle_source_integration_id: event.sourceIntegrationId,
    },
    { onConflict: "client_id,external_appointment_id" }
  );
  if (error) throw error;
  return { ok: true, message: `Appointment upserted for lead ${leadId}` };
}

export async function applySaleUpsert(
  supabase: SupabaseClient<Database>,
  event: SaleUpsertEvent
): Promise<ApplyResult> {
  const leadId = await findLeadId(supabase, event.clientId, {
    externalContactId: event.externalContactId,
    leadId: event.leadId,
  });
  if (!leadId) return { ok: true, message: "No matching lead — skipped" };

  const { error: leadError } = await supabase
    .from("leads")
    .update({
      status: event.outcome === "won" ? "closed" : "lost",
      lifecycle_source: event.sourceProvider,
      lifecycle_source_integration_id: event.sourceIntegrationId,
    })
    .eq("id", leadId);
  if (leadError) throw leadError;

  if (event.outcome === "lost") {
    return { ok: true, message: `Lead ${leadId} marked lost` };
  }

  const revenue = event.revenue ?? 0;
  const { error: saleError } = await supabase.from("sales").upsert(
    {
      client_id: event.clientId,
      lead_id: leadId,
      external_sale_id: event.externalSaleId ?? null,
      external_opportunity_id: event.externalOpportunityId ?? null,
      revenue: Number.isFinite(revenue) ? revenue : 0,
      status: "won",
      closed_at: event.closedAt ?? new Date().toISOString(),
      lifecycle_source: event.sourceProvider,
      lifecycle_source_integration_id: event.sourceIntegrationId,
    },
    { onConflict: event.externalOpportunityId ? "client_id,external_opportunity_id" : "client_id,external_sale_id" }
  );
  if (saleError) throw saleError;

  return { ok: true, message: `Lead ${leadId} closed, sale recorded ($${revenue})` };
}

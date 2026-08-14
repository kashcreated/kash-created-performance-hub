"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { ghlWebhookSchema, processGhlWebhook } from "@/lib/integrations/gohighlevel";
import type { GhlEventType } from "@/lib/integrations/gohighlevel/parser";
import { applyStatusChanged, applySaleUpsert, applyAppointmentUpsert } from "@/lib/integrations/normalize";
import { CONNECTOR_REGISTRY } from "@/lib/data/integrations";
import type { LeadStatus } from "@/lib/types/database.types";

export async function connectIntegration(clientId: string, provider: string, externalAccountId: string) {
  await requireAdmin();
  const supabase = createClient();

  const trimmed = externalAccountId.trim();
  if (!trimmed) throw new Error("Account/Location ID is required");

  const registryEntry = CONNECTOR_REGISTRY.find((c) => c.provider === provider);

  const { error } = await supabase.from("integrations").upsert(
    {
      client_id: clientId,
      provider,
      category: registryEntry?.category ?? "other",
      display_name: registryEntry?.displayName ?? provider,
      status: "connected",
      external_account_id: trimmed,
    },
    { onConflict: "client_id,provider,external_account_id" }
  );
  if (error) throw error;

  revalidatePath(`/settings/${clientId}`);
  revalidatePath(`/settings/${clientId}/${provider}`);
}

export async function disconnectIntegration(clientId: string, provider: string) {
  await requireAdmin();
  const supabase = createClient();

  const { error } = await supabase
    .from("integrations")
    .update({ status: "disabled" })
    .eq("client_id", clientId)
    .eq("provider", provider);
  if (error) throw error;

  revalidatePath(`/settings/${clientId}`);
  revalidatePath(`/settings/${clientId}/${provider}`);
}

export async function saveStageMapping(
  clientId: string,
  integrationId: string,
  externalStageName: string,
  internalStatus: LeadStatus
) {
  await requireAdmin();
  const supabase = createClient();

  const trimmed = externalStageName.trim();
  if (!trimmed) throw new Error("Stage name is required");

  const { error } = await supabase.from("integration_stage_mappings").upsert(
    { client_id: clientId, integration_id: integrationId, external_stage_name: trimmed, internal_status: internalStatus },
    { onConflict: "integration_id,external_stage_name" }
  );
  if (error) throw error;

  revalidatePath(`/settings/${clientId}`);
}

export async function deleteStageMapping(clientId: string, mappingId: string) {
  await requireAdmin();
  const supabase = createClient();

  const { error } = await supabase.from("integration_stage_mappings").delete().eq("id", mappingId);
  if (error) throw error;

  revalidatePath(`/settings/${clientId}`);
}

/** Reconciliation (Phase 8 equivalent): replays `failed` webhook_events for this GoHighLevel location. */
export async function reprocessFailedGhlEvents(clientId: string, locationId: string) {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: failedEvents, error } = await admin
    .from("webhook_events")
    .select("id, payload")
    .eq("provider", "gohighlevel")
    .eq("status", "failed")
    .contains("payload", { location_id: locationId })
    .order("received_at", { ascending: true })
    .limit(50);
  if (error) throw error;

  let succeeded = 0;
  let stillFailing = 0;

  for (const event of failedEvents ?? []) {
    const parsed = ghlWebhookSchema.safeParse(event.payload);
    if (!parsed.success) {
      stillFailing++;
      continue;
    }
    const result = await processGhlWebhook(admin, parsed.data);
    await admin
      .from("webhook_events")
      .update({ status: result.ok ? "processed" : "failed", error: result.ok ? null : result.message, processed_at: new Date().toISOString() })
      .eq("id", event.id);
    if (result.ok) succeeded++;
    else stillFailing++;
  }

  await admin.from("integrations").update({ last_synced_at: new Date().toISOString() }).eq("client_id", clientId).eq("provider", "gohighlevel");

  revalidatePath(`/settings/${clientId}/gohighlevel`);
  return { succeeded, stillFailing, total: (failedEvents ?? []).length };
}

/** Test Mode: sends a sample payload through the REAL public webhook endpoint. */
export async function sendGhlTestEvent(clientId: string, locationId: string, eventType: GhlEventType) {
  await requireAdmin();

  const secret = process.env.GOHIGHLEVEL_WEBHOOK_SECRET;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!secret || !appUrl) throw new Error("GOHIGHLEVEL_WEBHOOK_SECRET or NEXT_PUBLIC_APP_URL is not configured");

  const contactId = `test-contact-${clientId.slice(0, 8)}`;
  const opportunityId = `test-opportunity-${clientId.slice(0, 8)}`;

  const payloadsByType: Record<GhlEventType, unknown> = {
    "contact.upsert": {
      event_type: "contact.upsert",
      location_id: locationId,
      contact: { id: contactId, first_name: "Test", last_name: "Lead", email: "test-lead@example.com", phone: "555-0100", source: "GoHighLevel Test" },
    },
    "opportunity.stage_changed": {
      event_type: "opportunity.stage_changed",
      location_id: locationId,
      opportunity: { id: opportunityId, contact_id: contactId, pipeline_stage: "Qualified" },
    },
    "appointment.upsert": {
      event_type: "appointment.upsert",
      location_id: locationId,
      appointment: { id: `test-appt-${clientId.slice(0, 8)}`, contact_id: contactId, start_time: new Date(Date.now() + 86400000).toISOString(), status: "confirmed" },
    },
    "opportunity.won": {
      event_type: "opportunity.won",
      location_id: locationId,
      opportunity: { id: opportunityId, contact_id: contactId, monetary_value: 1000 },
    },
    "opportunity.lost": {
      event_type: "opportunity.lost",
      location_id: locationId,
      opportunity: { id: opportunityId, contact_id: contactId },
    },
  };

  const res = await fetch(`${appUrl}/api/webhooks/gohighlevel`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Webhook-Secret": secret },
    body: JSON.stringify(payloadsByType[eventType]),
  });
  const body = await res.json().catch(() => ({}));
  revalidatePath(`/settings/${clientId}/gohighlevel`);
  return { httpStatus: res.status, body };
}

/**
 * Manual lifecycle tracking (Step 6): lets an admin update a lead's status,
 * appointment, or revenue directly for clients with no CRM connected — or
 * to correct/override any client's data regardless of source. Goes through
 * the exact same shared service (lib/integrations/normalize.ts) any CRM
 * webhook uses, with sourceProvider: "manual" — proving the two paths
 * genuinely converge rather than being separate logic.
 */
export async function updateLeadStatusManually(clientId: string, leadId: string, status: LeadStatus) {
  await requireAdmin();
  const supabase = createClient();

  const result = await applyStatusChanged(supabase, {
    type: "lead.status_changed",
    clientId,
    sourceIntegrationId: null,
    sourceProvider: "manual",
    leadId,
    internalStatus: status,
  });
  if (!result.ok) throw new Error(result.message);

  revalidatePath(`/clients/${clientId}/leads/${leadId}`);
  revalidatePath(`/clients/${clientId}/leads`);
}

export async function scheduleAppointmentManually(clientId: string, leadId: string, scheduledAt: string) {
  await requireAdmin();
  const supabase = createClient();

  const result = await applyAppointmentUpsert(supabase, {
    type: "appointment.upsert",
    clientId,
    sourceIntegrationId: null,
    sourceProvider: "manual",
    leadId,
    externalAppointmentId: `manual-${leadId}-${Date.now()}`,
    scheduledAt,
    status: "scheduled",
  });
  if (!result.ok) throw new Error(result.message);

  await applyStatusChanged(supabase, {
    type: "lead.status_changed",
    clientId,
    sourceIntegrationId: null,
    sourceProvider: "manual",
    leadId,
    internalStatus: "appointment",
  });

  revalidatePath(`/clients/${clientId}/leads/${leadId}`);
}

export async function recordSaleManually(
  clientId: string,
  leadId: string,
  outcome: "won" | "lost",
  revenue?: number
) {
  await requireAdmin();
  const supabase = createClient();

  const result = await applySaleUpsert(supabase, {
    type: "sale.upsert",
    clientId,
    sourceIntegrationId: null,
    sourceProvider: "manual",
    leadId,
    outcome,
    revenue,
    closedAt: new Date().toISOString(),
  });
  if (!result.ok) throw new Error(result.message);

  revalidatePath(`/clients/${clientId}/leads/${leadId}`);
  revalidatePath(`/clients/${clientId}/leads`);
}

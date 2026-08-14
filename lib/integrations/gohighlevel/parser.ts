import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";
import type { LifecycleEvent } from "@/lib/integrations/types";
import { findIntegrationByExternalAccount } from "@/lib/integrations/normalize";

/**
 * GoHighLevel connector — the only file in this app that knows what a GHL
 * webhook payload looks like. Its one job: turn that payload into the
 * provider-agnostic LifecycleEvent shapes from lib/integrations/types.ts.
 * Nothing downstream of this file knows GoHighLevel exists.
 *
 * This is a CONTRACT this app defines, not GoHighLevel's native format —
 * see the comment on GHL_EVENT_TYPES below for why there isn't one to
 * reverse-engineer for this connection method (Workflow → Webhook action).
 */

export const GHL_EVENT_TYPES = [
  "contact.upsert",
  "opportunity.stage_changed",
  "opportunity.won",
  "opportunity.lost",
  "appointment.upsert",
] as const;

export type GhlEventType = (typeof GHL_EVENT_TYPES)[number];

const contactSchema = z.object({
  id: z.string().min(1),
  first_name: z.string().min(1),
  last_name: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  source: z.string().optional().nullable(),
  utm_source: z.string().optional().nullable(),
  utm_medium: z.string().optional().nullable(),
  utm_campaign: z.string().optional().nullable(),
  utm_content: z.string().optional().nullable(),
  utm_term: z.string().optional().nullable(),
  fbclid: z.string().optional().nullable(),
  gclid: z.string().optional().nullable(),
});

const opportunitySchema = z.object({
  id: z.string().min(1),
  contact_id: z.string().min(1),
  pipeline_stage: z.string().optional().nullable(),
  monetary_value: z.union([z.number(), z.string()]).optional().nullable(),
  closed_at: z.string().optional().nullable(),
});

const appointmentSchema = z.object({
  id: z.string().min(1),
  contact_id: z.string().min(1),
  start_time: z.string().min(1),
  status: z.string().optional().nullable(),
});

export const ghlWebhookSchema = z.object({
  event_type: z.enum(GHL_EVENT_TYPES),
  location_id: z.string().min(1),
  contact: contactSchema.optional(),
  opportunity: opportunitySchema.optional(),
  appointment: appointmentSchema.optional(),
});

export type GhlWebhookPayload = z.infer<typeof ghlWebhookSchema>;

export interface ParseResult {
  ok: boolean;
  message: string;
  events: LifecycleEvent[];
}

function mapAppointmentStatus(
  external: string | null | undefined
): "scheduled" | "completed" | "no_show" | "canceled" | "rescheduled" {
  const s = (external ?? "").toLowerCase();
  if (s.includes("no") && s.includes("show")) return "no_show";
  if (s.includes("cancel")) return "canceled";
  if (s.includes("reschedul")) return "rescheduled";
  if (s.includes("complet") || s.includes("showed") || s.includes("arrived")) return "completed";
  return "scheduled";
}

/**
 * Resolves location_id -> client + integration, then builds the
 * LifecycleEvent(s) for this payload. Stage-name -> internal-status
 * resolution (integration_stage_mappings) happens here, not in the shared
 * service — by the time an event leaves this file, it's fully normalized.
 */
export async function parseGhlWebhook(
  supabase: SupabaseClient<Database>,
  payload: GhlWebhookPayload
): Promise<ParseResult> {
  const integration = await findIntegrationByExternalAccount(supabase, "gohighlevel", payload.location_id);
  if (!integration) {
    return {
      ok: false,
      message: `No client is connected to GoHighLevel location "${payload.location_id}" — connect it in Settings first`,
      events: [],
    };
  }
  const { integrationId, clientId } = integration;
  const base = { clientId, sourceIntegrationId: integrationId, sourceProvider: "gohighlevel" as const };

  switch (payload.event_type) {
    case "contact.upsert": {
      if (!payload.contact) return { ok: false, message: "contact.upsert missing 'contact'", events: [] };
      const c = payload.contact;
      return {
        ok: true,
        message: "Parsed contact.upsert",
        events: [
          {
            type: "lead.upsert",
            ...base,
            externalContactId: c.id,
            firstName: c.first_name,
            lastName: c.last_name,
            email: c.email,
            phone: c.phone,
            source: c.source ?? "GoHighLevel",
            utmSource: c.utm_source,
            utmMedium: c.utm_medium,
            utmCampaign: c.utm_campaign,
            utmContent: c.utm_content,
            utmTerm: c.utm_term,
            fbclid: c.fbclid,
            gclid: c.gclid,
          },
        ],
      };
    }

    case "opportunity.stage_changed": {
      if (!payload.opportunity) return { ok: false, message: "opportunity.stage_changed missing 'opportunity'", events: [] };
      const o = payload.opportunity;
      if (!o.pipeline_stage) return { ok: true, message: "No pipeline_stage on payload", events: [] };

      const { data: mapping, error } = await supabase
        .from("integration_stage_mappings")
        .select("internal_status")
        .eq("integration_id", integrationId)
        .eq("external_stage_name", o.pipeline_stage)
        .maybeSingle();
      if (error) throw error;

      if (!mapping) {
        return {
          ok: false,
          message: `Unmapped GoHighLevel stage "${o.pipeline_stage}" — add it in Settings → this connector → Pipeline/Status Mapping`,
          events: [],
        };
      }

      return {
        ok: true,
        message: "Parsed opportunity.stage_changed",
        events: [
          { type: "lead.status_changed", ...base, externalContactId: o.contact_id, internalStatus: mapping.internal_status },
        ],
      };
    }

    case "opportunity.won": {
      if (!payload.opportunity) return { ok: false, message: "opportunity.won missing 'opportunity'", events: [] };
      const o = payload.opportunity;
      const revenue = o.monetary_value != null ? Number(o.monetary_value) : 0;
      return {
        ok: true,
        message: "Parsed opportunity.won",
        events: [
          {
            type: "sale.upsert",
            ...base,
            externalContactId: o.contact_id,
            outcome: "won",
            externalOpportunityId: o.id,
            revenue: Number.isFinite(revenue) ? revenue : 0,
            closedAt: o.closed_at ?? undefined,
          },
        ],
      };
    }

    case "opportunity.lost": {
      if (!payload.opportunity) return { ok: false, message: "opportunity.lost missing 'opportunity'", events: [] };
      const o = payload.opportunity;
      return {
        ok: true,
        message: "Parsed opportunity.lost",
        events: [{ type: "sale.upsert", ...base, externalContactId: o.contact_id, outcome: "lost", externalOpportunityId: o.id }],
      };
    }

    case "appointment.upsert": {
      if (!payload.appointment) return { ok: false, message: "appointment.upsert missing 'appointment'", events: [] };
      const a = payload.appointment;
      return {
        ok: true,
        message: "Parsed appointment.upsert",
        events: [
          {
            type: "appointment.upsert",
            ...base,
            externalContactId: a.contact_id,
            externalAppointmentId: a.id,
            scheduledAt: a.start_time,
            status: mapAppointmentStatus(a.status),
          },
        ],
      };
    }

    default: {
      const _exhaustive: never = payload.event_type;
      return { ok: false, message: `Unknown event_type: ${_exhaustive}`, events: [] };
    }
  }
}

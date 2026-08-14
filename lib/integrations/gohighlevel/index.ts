import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";
import { parseGhlWebhook, type GhlWebhookPayload } from "./parser";
import { applyLeadUpsert, applyStatusChanged, applyAppointmentUpsert, applySaleUpsert } from "@/lib/integrations/normalize";

export * from "./parser";

export interface ProcessResult {
  ok: boolean;
  message: string;
}

/**
 * Entry point the webhook route (and reconciliation replays) call. Parses
 * the GHL-specific payload into normalized events, then applies each one
 * through the shared, provider-agnostic service — this file is the only
 * place those two steps are wired together for GoHighLevel specifically.
 */
export async function processGhlWebhook(
  supabase: SupabaseClient<Database>,
  payload: GhlWebhookPayload
): Promise<ProcessResult> {
  const parsed = await parseGhlWebhook(supabase, payload);
  if (!parsed.ok || parsed.events.length === 0) {
    return { ok: parsed.ok, message: parsed.message };
  }

  const results = [];
  for (const event of parsed.events) {
    switch (event.type) {
      case "lead.upsert":
        results.push(await applyLeadUpsert(supabase, event));
        break;
      case "lead.status_changed":
        results.push(await applyStatusChanged(supabase, event));
        break;
      case "appointment.upsert":
        results.push(await applyAppointmentUpsert(supabase, event));
        break;
      case "sale.upsert":
        results.push(await applySaleUpsert(supabase, event));
        break;
    }
  }

  const failed = results.find((r) => !r.ok);
  if (failed) return { ok: false, message: failed.message };
  return { ok: true, message: results.map((r) => r.message).join("; ") };
}

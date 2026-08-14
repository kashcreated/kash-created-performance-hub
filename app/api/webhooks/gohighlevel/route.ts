import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual, createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { ghlWebhookSchema, processGhlWebhook } from "@/lib/integrations/gohighlevel";
import { findIntegrationByExternalAccount } from "@/lib/integrations/normalize";

/**
 * GoHighLevel webhook receiver — the ONE provider-specific route in the
 * app's webhook architecture (a future HubSpot connector would live at its
 * own /api/webhooks/hubspot, a website-form connector at /api/webhooks/forms,
 * etc.). All this route does is authenticate the request, log it, and hand
 * the raw payload to the GoHighLevel connector (lib/integrations/gohighlevel) —
 * it contains no lead/appointment/sale business logic itself.
 *
 * Auth: a static shared secret header — see lib/integrations/gohighlevel/parser.ts
 * for why (this targets GHL's Workflow → Webhook action, which can't compute
 * an HMAC signature itself).
 */

const HEADER_NAME = "x-webhook-secret";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const supabase = createAdminClient();

  const secret = process.env.GOHIGHLEVEL_WEBHOOK_SECRET;
  const provided = request.headers.get(HEADER_NAME);
  if (!secret) {
    console.error("[gohighlevel webhook] GOHIGHLEVEL_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }
  if (!provided || !constantTimeEquals(provided, secret)) {
    console.warn("[gohighlevel webhook] rejected: missing or invalid X-Webhook-Secret header");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ghlWebhookSchema.safeParse(json);
  if (!parsed.success) {
    console.warn("[gohighlevel webhook] payload failed validation", parsed.error.flatten());
    return NextResponse.json({ error: "Payload does not match expected contract", details: parsed.error.flatten() }, { status: 400 });
  }
  const payload = parsed.data;

  const eventHash = createHash("sha256").update(rawBody).digest("hex");
  const { error: logError } = await supabase.from("webhook_events").insert({
    provider: "gohighlevel",
    external_event_id: eventHash,
    payload: json as Record<string, unknown>,
    status: "received",
  });
  const isDuplicateDelivery = logError?.code === "23505";
  if (logError && !isDuplicateDelivery) {
    console.error("[gohighlevel webhook] failed to log event", logError);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  console.log(`[gohighlevel webhook] ${payload.event_type} location=${payload.location_id} duplicate=${isDuplicateDelivery}`);

  try {
    const result = await processGhlWebhook(supabase, payload);

    await supabase
      .from("webhook_events")
      .update({ status: result.ok ? "processed" : "failed", processed_at: new Date().toISOString(), error: result.ok ? null : result.message })
      .eq("provider", "gohighlevel")
      .eq("external_event_id", eventHash);

    const integration = await findIntegrationByExternalAccount(supabase, "gohighlevel", payload.location_id);
    if (integration) {
      await supabase
        .from("integrations")
        .update({ last_received_at: new Date().toISOString(), last_error: result.ok ? null : result.message })
        .eq("id", integration.integrationId);
    }

    if (!result.ok) {
      console.warn(`[gohighlevel webhook] ${payload.event_type} not applied: ${result.message}`);
      // 200: the request was authentic and well-formed, it just couldn't be
      // fully applied (unmapped stage, unknown location) — an error status
      // would make GHL retry forever for a problem retries can't fix.
      return NextResponse.json({ status: "not_applied", message: result.message }, { status: 200 });
    }

    return NextResponse.json({ status: "processed", message: result.message }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[gohighlevel webhook] handler threw", err);
    await supabase
      .from("webhook_events")
      .update({ status: "failed", processed_at: new Date().toISOString(), error: message })
      .eq("provider", "gohighlevel")
      .eq("external_event_id", eventHash);
    return NextResponse.json({ error: "Internal error processing event" }, { status: 500 });
  }
}

function constantTimeEquals(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) return false;
  return timingSafeEqual(aBuf, bBuf);
}

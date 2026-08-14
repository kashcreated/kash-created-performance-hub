import { NextResponse, type NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * GoHighLevel webhook receiver — SECURE PLACEHOLDER, not yet wired to update
 * leads/appointments/sales. See TODOs below for exactly what's missing and
 * why it's deliberately not guessed at.
 *
 * Idempotency strategy: every inbound request is logged to `webhook_events`
 * keyed on (provider, external_event_id) — a unique constraint, so a
 * duplicate delivery (GoHighLevel, like most webhook senders, can retry and
 * redeliver the same event) is recorded once and only processed once.
 */

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  // ---------------------------------------------------------------------
  // 1. Signature verification
  // ---------------------------------------------------------------------
  // TODO: GoHighLevel's actual signature header name and algorithm need to
  // be confirmed from their current webhook docs / a real test delivery
  // before this can be enforced — the shape below (HMAC-SHA256 over the raw
  // body, hex-encoded, compared in constant time) is the standard pattern
  // and a safe default, but the header name is a placeholder.
  const signatureHeader = request.headers.get("x-ghl-signature");
  const secret = process.env.GOHIGHLEVEL_WEBHOOK_SECRET;

  if (!secret) {
    console.error("[gohighlevel webhook] GOHIGHLEVEL_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  if (!signatureHeader || !isValidSignature(rawBody, signatureHeader, secret)) {
    console.warn("[gohighlevel webhook] rejected request: invalid or missing signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // ---------------------------------------------------------------------
  // 2. Parse + validate payload shape
  // ---------------------------------------------------------------------
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // TODO: replace with a real zod schema once GoHighLevel's actual payload
  // shape for lead/appointment/sale events is confirmed. Guessing a schema
  // here would silently accept malformed data instead of rejecting it.
  const externalEventId = extractEventId(payload);
  if (!externalEventId) {
    return NextResponse.json({ error: "Missing event id" }, { status: 400 });
  }

  // ---------------------------------------------------------------------
  // 3. Idempotent logging (service-role client: this route has no user
  //    session to authenticate as, so it uses the admin client and is
  //    responsible for its own authorization — the signature check above).
  // ---------------------------------------------------------------------
  const supabase = createAdminClient();
  const { error: insertError } = await supabase
    .from("webhook_events")
    .insert({
      provider: "gohighlevel",
      external_event_id: externalEventId,
      payload: payload as Record<string, unknown>,
      status: "received",
    });

  if (insertError) {
    // Unique violation = we've already seen this event id. Treat as success
    // so the sender doesn't keep retrying a duplicate delivery.
    if (insertError.code === "23505") {
      return NextResponse.json({ status: "duplicate_ignored" }, { status: 200 });
    }
    console.error("[gohighlevel webhook] failed to log event", insertError);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  // ---------------------------------------------------------------------
  // 4. TODO: actually process the event.
  // ---------------------------------------------------------------------
  // Once the payload shape is known, this should:
  //   - map it via lib/integrations/gohighlevel/mapWebhookPayloadToLeadEvent
  //   - find or create the matching `leads` row for this client
  //   - update lead status / insert an `appointments` row / insert a `sales`
  //     row, depending on event type
  //   - mark the webhook_events row `processed` (or `failed` with `error` set)
  // For now the event is only logged, not applied.

  return NextResponse.json({ status: "received_not_processed" }, { status: 202 });
}

function isValidSignature(rawBody: string, signatureHeader: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(signatureHeader, "utf8");

  if (expectedBuffer.length !== receivedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, receivedBuffer);
}

function extractEventId(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) return null;
  const record = payload as Record<string, unknown>;
  const id = record.id ?? record.eventId ?? record.event_id;
  return typeof id === "string" ? id : null;
}

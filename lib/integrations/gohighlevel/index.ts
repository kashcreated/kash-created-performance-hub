import type { NormalizedCrmLeadEvent } from "@/lib/integrations/types";

/**
 * GoHighLevel integration — NOT implemented yet.
 *
 * Two directions of integration are expected here:
 *  1. Inbound webhooks (lead created / status changed / appointment booked /
 *     sale won) — see app/api/webhooks/gohighlevel/route.ts for the
 *     placeholder receiver. This file should export the payload -> Normalized
 *     mapping function once GoHighLevel's actual webhook payload shape is
 *     known (do not guess the shape; confirm it from a real payload first).
 *  2. Outbound API calls (e.g. backfilling historical contacts) — a GHL API
 *     client would go here, following the same pattern as MetaAdsClient.
 *
 * TODO: once a real GoHighLevel webhook payload sample is available,
 * implement `mapWebhookPayloadToLeadEvent` below.
 */
export function mapWebhookPayloadToLeadEvent(_payload: unknown): NormalizedCrmLeadEvent {
  throw new Error(
    "GoHighLevel payload mapping not implemented yet — see TODO in lib/integrations/gohighlevel/index.ts"
  );
}
